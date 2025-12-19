# CloudFront

**AWS Service Page**: https://aws.amazon.com/cloudfront/

## Overview

Amazon CloudFront is a content delivery network (CDN) that distributes content globally via edge locations. All CloudFront distributions are internet-accessible by default.

## How It Is Accessed

| Access Method | Description |
|---------------|-------------|
| **Distribution domain** | `d1234567890.cloudfront.net` |
| **Custom domain** | Via Route 53 alias or CNAME with ACM certificate |
| **Edge locations** | 400+ points of presence globally |

Traffic flow: User → Nearest Edge Location → (Cache Miss?) → Origin Shield (optional) → Origin

### Origin Types

- S3 buckets (with or without OAC/OAI)
- Application Load Balancers
- API Gateway
- MediaStore / MediaPackage
- Custom origins (any HTTP endpoint)
- Lambda@Edge / CloudFront Functions

## Access Restriction Methods

### Geographic Restrictions

```bash
aws cloudfront update-distribution \
  --id EXAMPLEID \
  --distribution-config '{
    "Restrictions": {
      "GeoRestriction": {
        "RestrictionType": "whitelist",
        "Quantity": 2,
        "Items": ["GB", "IE"]
      }
    }
  }'
```

### Signed URLs and Cookies

For private content:

```bash
# Create key group for signing
aws cloudfront create-public-key \
  --public-key-config '{
    "CallerReference": "my-key-2024",
    "Name": "my-signing-key",
    "EncodedKey": "-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----"
  }'

# Configure behaviour to require signed URLs
aws cloudfront update-distribution \
  --id EXAMPLEID \
  --distribution-config '{
    "DefaultCacheBehavior": {
      "TrustedKeyGroups": {
        "Enabled": true,
        "Quantity": 1,
        "Items": ["key-group-id"]
      }
    }
  }'
```

### Origin Access Control (OAC) for S3

Prevents direct S3 access, forcing all requests through CloudFront:

```bash
# Create OAC
aws cloudfront create-origin-access-control \
  --origin-access-control-config '{
    "Name": "my-oac",
    "SigningProtocol": "sigv4",
    "SigningBehavior": "always",
    "OriginAccessControlOriginType": "s3"
  }'

# Update S3 bucket policy
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "cloudfront.amazonaws.com"
      },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::my-bucket/*",
      "Condition": {
        "StringEquals": {
          "AWS:SourceArn": "arn:aws:cloudfront::account-id:distribution/distribution-id"
        }
      }
    }
  ]
}
```

### WAF Integration

```bash
aws wafv2 associate-web-acl \
  --web-acl-arn arn:aws:wafv2:us-east-1:account:global/webacl/name/id \
  --resource-arn arn:aws:cloudfront::account:distribution/EXAMPLEID
```

**Note**: CloudFront WAF must be in `us-east-1` (global scope).

### Field-Level Encryption

Encrypt sensitive data at the edge before it reaches your origin:

```bash
aws cloudfront create-field-level-encryption-config \
  --field-level-encryption-config '{
    "CallerReference": "fle-config-2024",
    "QueryArgProfileConfig": {
      "ForwardWhenQueryArgProfileIsUnknown": true,
      "QueryArgProfiles": { "Quantity": 0 }
    },
    "ContentTypeProfileConfig": {
      "ForwardWhenContentTypeIsUnknown": true,
      "ContentTypeProfiles": { "Quantity": 0 }
    }
  }'
```

## EDoS Mitigation

### Cost Vectors

| Vector | Cost | Risk Level |
|--------|------|------------|
| **Data transfer out** | $0.085/GB (first 10TB) | High |
| **HTTP requests** | $0.0075/10,000 | Medium |
| **HTTPS requests** | $0.01/10,000 | Medium |
| **Invalidation requests** | $0.005/path (after first 1000) | Low |
| **Real-time logs** | $0.01/million log lines | Medium |

**Critical**: Large file downloads can generate significant data transfer costs. 1TB of illegitimate downloads = ~$85.

### Shield Integration

```bash
# Shield Standard: Automatic, free
# Shield Advanced: Subscribe for enhanced protection
aws shield create-subscription

# Enable Shield Advanced for distribution
aws shield create-protection \
  --name "my-cloudfront-protection" \
  --resource-arn arn:aws:cloudfront::account:distribution/EXAMPLEID
```

Shield Advanced benefits:
- Cost protection for scaling during attacks
- 24/7 DDoS Response Team access
- Advanced metrics and reporting

### WAF Rate Limiting

```json
{
  "Name": "CloudFrontRateLimit",
  "Priority": 1,
  "Statement": {
    "RateBasedStatement": {
      "Limit": 2000,
      "AggregateKeyType": "IP"
    }
  },
  "Action": { "Block": {} },
  "VisibilityConfig": {
    "SampledRequestsEnabled": true,
    "CloudWatchMetricsEnabled": true,
    "MetricName": "RateLimitMetric"
  }
}
```

### Bot Control

```json
{
  "Name": "BotControl",
  "Priority": 2,
  "Statement": {
    "ManagedRuleGroupStatement": {
      "VendorName": "AWS",
      "Name": "AWSManagedRulesBotControlRuleSet"
    }
  },
  "OverrideAction": { "None": {} },
  "VisibilityConfig": {
    "SampledRequestsEnabled": true,
    "CloudWatchMetricsEnabled": true,
    "MetricName": "BotControlMetric"
  }
}
```

### Caching Optimisation

Maximise cache hit ratio to reduce origin load and costs:

```bash
# Cache policy for static content
aws cloudfront create-cache-policy \
  --cache-policy-config '{
    "Name": "StaticContent",
    "DefaultTTL": 86400,
    "MaxTTL": 31536000,
    "MinTTL": 1,
    "ParametersInCacheKeyAndForwardedToOrigin": {
      "EnableAcceptEncodingGzip": true,
      "EnableAcceptEncodingBrotli": true,
      "HeadersConfig": { "HeaderBehavior": "none" },
      "CookiesConfig": { "CookieBehavior": "none" },
      "QueryStringsConfig": { "QueryStringBehavior": "none" }
    }
  }'
```

### Monitoring

```bash
# Data transfer alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "CloudFront-HighDataTransfer" \
  --namespace AWS/CloudFront \
  --metric-name BytesDownloaded \
  --dimensions Name=DistributionId,Value=EXAMPLEID Name=Region,Value=Global \
  --statistic Sum \
  --period 3600 \
  --threshold 10737418240 \  # 10GB
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:us-east-1:account:alerts

# Request count alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "CloudFront-HighRequests" \
  --namespace AWS/CloudFront \
  --metric-name Requests \
  --dimensions Name=DistributionId,Value=EXAMPLEID Name=Region,Value=Global \
  --statistic Sum \
  --period 300 \
  --threshold 100000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:us-east-1:account:alerts
```

## Architecture Patterns

### Secure Static Website

```
Internet
    ↓
CloudFront (HTTPS only)
    ↓
WAF (rate limiting + bot control)
    ↓
OAC
    ↓
S3 (Block Public Access enabled)
```

### Secure API + Static

```
Internet
    ↓
CloudFront
    ├── /api/* → API Gateway origin
    └── /* → S3 origin (OAC)
```

## Detection

```bash
# List all distributions
aws cloudfront list-distributions \
  --query 'DistributionList.Items[*].[Id,DomainName,Origins.Items[0].DomainName,Enabled]' \
  --output table

# Check for distributions without WAF
aws cloudfront list-distributions \
  --query 'DistributionList.Items[?WebACLId==``].[Id,DomainName]' \
  --output table
```

## Related Resources

- [CloudFront Security](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/security.html)
- [Origin Access Control](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html)
- [Shield Advanced](https://docs.aws.amazon.com/waf/latest/developerguide/shield-chapter.html)
