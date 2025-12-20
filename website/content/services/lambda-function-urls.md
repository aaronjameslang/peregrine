# Lambda Function URLs

**AWS Service Page**: https://aws.amazon.com/lambda/

## Overview

Lambda Function URLs provide dedicated HTTPS endpoints for Lambda functions without requiring API Gateway. They are internet-accessible by default when using `AuthType: NONE`.

## How It Is Accessed

| Access Method | URL Pattern |
|---------------|-------------|
| **Function URL** | `https://<url-id>.lambda-url.<region>.on.aws` |
| **Custom domain** | Via CloudFront distribution |

Function URLs support:
- HTTP/1.1 and HTTP/2
- Request/response streaming
- Up to 6MB request payload (20MB with streaming)

## Access Restriction Methods

### Authentication Types

| AuthType | Description | Use Case |
|----------|-------------|----------|
| **NONE** | Public access | Public APIs, webhooks |
| **AWS_IAM** | IAM-based authentication | Internal services, controlled access |

### IAM Authentication

```bash
# Create function URL with IAM auth
aws lambda create-function-url-config \
  --function-name my-function \
  --auth-type AWS_IAM

# Grant invoke permission to specific role
aws lambda add-permission \
  --function-name my-function \
  --statement-id AllowRole \
  --action lambda:InvokeFunctionUrl \
  --principal arn:aws:iam::123456789012:role/my-role \
  --function-url-auth-type AWS_IAM
```

Calling with IAM auth requires Signature Version 4:

```python
import boto3
from botocore.auth import SigV4Auth
from botocore.awsrequest import AWSRequest
import requests

session = boto3.Session()
credentials = session.get_credentials()

request = AWSRequest(method='POST', url=function_url, data=payload)
SigV4Auth(credentials, 'lambda', 'eu-west-1').add_auth(request)

response = requests.post(
    function_url,
    headers=dict(request.headers),
    data=payload
)
```

### Resource-Based Policy

```bash
# Restrict to specific source IP
aws lambda add-permission \
  --function-name my-function \
  --statement-id AllowSpecificIP \
  --action lambda:InvokeFunctionUrl \
  --principal "*" \
  --function-url-auth-type NONE \
  --source-account 123456789012 \
  --condition '{
    "IpAddress": {
      "aws:SourceIp": "203.0.113.0/24"
    }
  }'
```

**Note**: Source IP conditions only work with AuthType NONE.

### CORS Configuration

```bash
aws lambda update-function-url-config \
  --function-name my-function \
  --cors '{
    "AllowOrigins": ["https://example.com"],
    "AllowMethods": ["GET", "POST"],
    "AllowHeaders": ["Content-Type"],
    "MaxAge": 86400
  }'
```

### CloudFront Integration

Place CloudFront in front for additional protection:

```bash
# Benefits:
# - WAF integration
# - Geographic restrictions
# - Caching (for GET requests)
# - Shield protection
# - Custom domain with ACM cert
```

## EDoS Mitigation

### Cost Vectors

| Vector | Cost | Risk |
|--------|------|------|
| **Invocations** | $0.20/million | High |
| **Duration** | $0.0000166667/GB-second | High |
| **Data transfer** | $0.09/GB | Medium |

**Critical**: An attacker invoking a 1-second, 1GB function 10 million times = ~$2,000 invocations + ~$166 compute.

### Reserved Concurrency (Essential)

```bash
# Limit concurrent executions
aws lambda put-function-concurrency \
  --function-name my-function \
  --reserved-concurrent-executions 10
```

This is the **primary EDoS protection** for Lambda Function URLs.

### Provisioned Concurrency

For predictable scaling (has its own cost):

```bash
aws lambda put-provisioned-concurrency-config \
  --function-name my-function \
  --qualifier prod \
  --provisioned-concurrent-executions 5
```

### Function-Level Rate Limiting

Implement within the function:

```python
import time
from collections import defaultdict

# Simple in-memory rate limiter (use DynamoDB/ElastiCache for distributed)
request_counts = defaultdict(list)
RATE_LIMIT = 100  # requests per minute

def lambda_handler(event, context):
    source_ip = event['requestContext']['http']['sourceIp']
    current_time = time.time()

    # Clean old entries
    request_counts[source_ip] = [
        t for t in request_counts[source_ip]
        if current_time - t < 60
    ]

    if len(request_counts[source_ip]) >= RATE_LIMIT:
        return {
            'statusCode': 429,
            'body': 'Rate limit exceeded'
        }

    request_counts[source_ip].append(current_time)

    # Process request
    return {'statusCode': 200, 'body': 'OK'}
```

### CloudFront + WAF

```json
{
  "Name": "LambdaRateLimit",
  "Priority": 1,
  "Statement": {
    "RateBasedStatement": {
      "Limit": 1000,
      "AggregateKeyType": "IP"
    }
  },
  "Action": { "Block": {} },
  "VisibilityConfig": {
    "SampledRequestsEnabled": true,
    "CloudWatchMetricsEnabled": true,
    "MetricName": "LambdaRateLimit"
  }
}
```

### Monitoring

```bash
# Invocation alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "Lambda-HighInvocations" \
  --namespace AWS/Lambda \
  --metric-name Invocations \
  --dimensions Name=FunctionName,Value=my-function \
  --statistic Sum \
  --period 300 \
  --threshold 10000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:region:account:alerts

# Concurrent executions alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "Lambda-HighConcurrency" \
  --namespace AWS/Lambda \
  --metric-name ConcurrentExecutions \
  --dimensions Name=FunctionName,Value=my-function \
  --statistic Maximum \
  --period 60 \
  --threshold 8 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:region:account:alerts

# Throttle alarm (indicates limit being hit)
aws cloudwatch put-metric-alarm \
  --alarm-name "Lambda-Throttles" \
  --namespace AWS/Lambda \
  --metric-name Throttles \
  --dimensions Name=FunctionName,Value=my-function \
  --statistic Sum \
  --period 60 \
  --threshold 1 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:region:account:alerts
```

## Detection

```bash
# List functions with public URLs
aws lambda list-functions --query 'Functions[*].FunctionName' --output text | \
  xargs -n1 -I {} sh -c 'aws lambda get-function-url-config --function-name {} 2>/dev/null && echo "Function: {}"' | \
  grep -B1 '"AuthType": "NONE"'

# Get function URL configuration
aws lambda get-function-url-config --function-name my-function
```

## Architecture Patterns

### Simple Webhook

```
External Service
    ↓
Lambda Function URL (AuthType: NONE)
    ↓
Lambda (validates webhook signature)
```

### Protected API

```
Internet
    ↓
CloudFront
    ↓
WAF (rate limiting)
    ↓
Lambda Function URL
    ↓
Lambda (reserved concurrency: 10)
```

### Internal Service

```
VPC Resource
    ↓
Lambda Function URL (AuthType: AWS_IAM)
    ↓
Lambda (IAM role validation)
```

## Security Checklist

- [ ] Use AuthType: AWS_IAM unless public access required
- [ ] Set reserved concurrency limits
- [ ] Implement function-level input validation
- [ ] Use CloudFront + WAF for public endpoints
- [ ] Configure CORS restrictively
- [ ] Enable CloudWatch alarms for invocations and throttles
- [ ] Minimise function timeout
- [ ] Minimise memory allocation (affects cost per invocation)
- [ ] Use Powertools for Lambda for structured logging

## Related Resources

- [Lambda Function URLs](https://docs.aws.amazon.com/lambda/latest/dg/lambda-urls.html)
- [Lambda Security](https://docs.aws.amazon.com/lambda/latest/dg/lambda-security.html)
- [Lambda Concurrency](https://docs.aws.amazon.com/lambda/latest/dg/configuration-concurrency.html)
