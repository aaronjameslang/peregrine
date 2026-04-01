# CloudFront Flat-Rate Pricing Plans

**Announced**: November 2025

**AWS Documentation**: [CloudFront Flat-Rate Pricing Plans](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html)

## Overview

AWS introduced flat-rate pricing plans for CloudFront that bundle CDN, WAF, DDoS protection, DNS, and storage into a single monthly price with **no overage charges**. This fundamentally changes the EDoS risk profile for CloudFront-based architectures.

## Why This Matters for EDoS Protection

Previously, CloudFront used pure pay-per-use pricing where an attacker could generate unlimited costs by sending traffic to your distribution. With flat-rate plans:

- **Costs are capped** at your plan price regardless of traffic
- **Blocked requests don't count** against your allowance
- **WAF and DDoS protection included** in all plans
- **Predictable monthly bills** eliminate surprise charges

## Plan Comparison

| Plan | Monthly Cost | Requests | Data Transfer | S3 Storage | WAF Rules |
|------|-------------|----------|---------------|------------|-----------|
| Free | $0 | 1M | 100GB | 5GB | 5 |
| Pro | $15 | 10M | 50TB | 50GB | 25 |
| Business | $200 | 125M | 50TB | 1TB | 50 |
| Premium | $1,000 | 500M | 50TB | 5TB | 75 |

## What's Included

All plans include:

- **CloudFront CDN** - Global content delivery
- **AWS WAF** - Web application firewall with configurable rules
- **DDoS Protection** - AWS Shield Standard (Advanced on higher tiers)
- **Route 53 DNS** - DNS hosting
- **CloudWatch Logs** - Log ingestion
- **TLS Certificates** - Free SSL/TLS
- **Edge Compute** - CloudFront Functions / Lambda@Edge
- **S3 Storage Credits** - Monthly storage allowance

### Tier-Specific Features

| Feature | Free | Pro | Business | Premium |
|---------|------|-----|----------|---------|
| Distributions per account | 3 max | Unlimited | Unlimited | Unlimited |
| Bot management | - | - | Self-identifying | Advanced |
| Private origins (VPC) | - | - | Yes | Yes |
| Origin failover | - | - | - | Yes |
| High-speed private routing | - | - | - | Yes |

## EDoS Cost Comparison

### Scenario: 100 Million Requests Attack

**Traditional pay-per-use pricing:**
```
100M requests × $0.0075/10K = $75
+ Data transfer (assume 1KB avg) = 100GB × $0.085 = $8.50
Total: ~$83.50
```

**With Business flat-rate plan:**
```
Monthly cost: $200 (fixed)
Requests included: 125M
Result: Attack absorbed, no additional cost
```

### Scenario: 1 Billion Requests Attack

**Traditional pay-per-use:**
```
1B requests = $750
+ Data transfer = ~$850
Total: ~$1,600
```

**With Premium flat-rate plan:**
```
Monthly cost: $1,000 (fixed)
Requests included: 500M
Over allowance: Requests succeed but no extra charge
Result: $1,000 maximum cost
```

## Key Benefits for Small Organisations

1. **Cost predictability** - Know your maximum monthly bill
2. **No bill shock** - Attacks can't generate surprise charges
3. **Bundled security** - WAF rules included, no separate cost
4. **Lower barrier** - $15/month Pro plan includes substantial protection

## Limitations

- **Per distribution** - Each CloudFront distribution needs its own plan
- **No mid-cycle downgrades** - Must wait for billing period to end
- **Can't delete on plan** - Must cancel plan first
- **3 free plans max** - Per AWS account
- **100 plans max** - Per AWS account

## When to Use Flat-Rate vs Pay-Per-Use

| Scenario | Recommendation |
|----------|----------------|
| Low traffic site (<1M req/month) | Free plan |
| Predictable moderate traffic | Pro plan ($15) |
| Business critical, needs WAF | Business plan ($200) |
| High traffic, advanced security | Premium plan ($1,000) |
| Highly variable legitimate traffic | Pay-per-use may be cheaper |
| Development/staging environments | Free plan or pay-per-use |

## Migration Guide

### Check Current Usage

```bash
# Get request counts for last 30 days
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name Requests \
  --dimensions Name=DistributionId,Value=EXXXXX \
  --start-time $(date -d '30 days ago' -u +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --period 2592000 \
  --statistics Sum

# Get data transfer
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name BytesDownloaded \
  --dimensions Name=DistributionId,Value=EXXXXX \
  --start-time $(date -d '30 days ago' -u +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --period 2592000 \
  --statistics Sum
```

### Enable Flat-Rate Plan

Via AWS Console:
1. Navigate to CloudFront
2. Select your distribution
3. Go to "Pricing plan" tab
4. Choose desired plan tier

## Recommendations for EDoS Protection

1. **Start with Pro ($15)** for most small sites - provides 10M requests ceiling
2. **Use included WAF rules** to block obvious attacks before they consume allowance
3. **Monitor usage** via CloudWatch to right-size your plan
4. **Combine with other protections** - flat-rate doesn't replace good security practices

## Cost Ceiling Calculator

| Your Expected Traffic | Recommended Plan | Max Monthly Cost |
|----------------------|------------------|------------------|
| <1M requests | Free | $0 |
| 1-10M requests | Pro | $15 |
| 10-125M requests | Business | $200 |
| 125-500M requests | Premium | $1,000 |
| >500M requests | Premium + pay-per-use overage | $1,000+ |

## Related Resources

- [AWS Announcement](https://aws.amazon.com/about-aws/whats-new/2025/11/aws-flat-rate-pricing-plans/)
- [CloudFront Pricing Page](https://aws.amazon.com/cloudfront/pricing/)
- [CloudFront Documentation](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html)
- [CloudFront Service Guide](services/cloudfront.md)
