# Project Peregrine: AWS Perimeter Security

Documentation for understanding and hardening the internet-facing perimeter of AWS accounts, with a focus on small organisations vulnerable to Economic Denial of Service (EDoS) attacks.

## What is EDoS?

Economic Denial of Service attacks exploit the pay-per-use nature of cloud services to generate large bills rather than causing service outages. Unlike traditional DDoS which aims to overwhelm capacity, EDoS aims to overwhelm budgets.

**Example**: An attacker making 1 billion API Gateway requests could cost ~$3,500, while the service remains fully operational.

## Internet-Facing AWS Services

### Compute & Networking

| Service | AWS Page | Documentation | Primary EDoS Vector |
|---------|----------|---------------|---------------------|
| EC2 | [aws.amazon.com](https://aws.amazon.com/ec2/) | [ec2.md](ec2.md) | Data transfer, compromised instances |
| Elastic Load Balancing | [aws.amazon.com](https://aws.amazon.com/elasticloadbalancing/) | [elastic-load-balancing.md](elastic-load-balancing.md) | LCU hours, data processing |
| Global Accelerator | [aws.amazon.com](https://aws.amazon.com/global-accelerator/) | [global-accelerator.md](global-accelerator.md) | Data transfer |
| NAT Gateway | [aws.amazon.com](https://aws.amazon.com/vpc/) | [nat-gateway.md](nat-gateway.md) | Data processing (indirect) |

### Serverless & Application

| Service | AWS Page | Documentation | Primary EDoS Vector |
|---------|----------|---------------|---------------------|
| API Gateway | [aws.amazon.com](https://aws.amazon.com/api-gateway/) | [api-gateway.md](api-gateway.md) | Request costs |
| Lambda Function URLs | [aws.amazon.com](https://aws.amazon.com/lambda/) | [lambda-function-urls.md](lambda-function-urls.md) | Invocation + compute costs |
| AppSync | [aws.amazon.com](https://aws.amazon.com/appsync/) | [appsync.md](appsync.md) | Query costs |

### Content Delivery & Storage

| Service | AWS Page | Documentation | Primary EDoS Vector |
|---------|----------|---------------|---------------------|
| CloudFront | [aws.amazon.com](https://aws.amazon.com/cloudfront/) | [cloudfront.md](cloudfront.md) | Data transfer |
| S3 | [aws.amazon.com](https://aws.amazon.com/s3/) | [s3.md](s3.md) | Request + transfer costs |

### Managed Services

| Service | AWS Page | Documentation | Primary EDoS Vector |
|---------|----------|---------------|---------------------|
| RDS/Aurora | [aws.amazon.com](https://aws.amazon.com/rds/) | [rds-aurora.md](rds-aurora.md) | Connection exhaustion |
| OpenSearch | [aws.amazon.com](https://aws.amazon.com/opensearch-service/) | [opensearch.md](opensearch.md) | Compute (query abuse) |
| Cognito | [aws.amazon.com](https://aws.amazon.com/cognito/) | [cognito.md](cognito.md) | MAU costs |
| IoT Core | [aws.amazon.com](https://aws.amazon.com/iot-core/) | [iot-core.md](iot-core.md) | Message costs |
| Transfer Family | [aws.amazon.com](https://aws.amazon.com/aws-transfer-family/) | [transfer-family.md](transfer-family.md) | Data transfer |

### Hosting Platforms

| Service | AWS Page | Documentation | Primary EDoS Vector |
|---------|----------|---------------|---------------------|
| Amplify Hosting | [aws.amazon.com](https://aws.amazon.com/amplify/hosting/) | [amplify-hosting.md](amplify-hosting.md) | Build minutes |
| Elastic Beanstalk | [aws.amazon.com](https://aws.amazon.com/elasticbeanstalk/) | [elastic-beanstalk.md](elastic-beanstalk.md) | Auto-scaling |
| Lightsail | [aws.amazon.com](https://aws.amazon.com/lightsail/) | [lightsail.md](lightsail.md) | Data transfer overage |

## Common Protection Strategies

### 1. Cost Controls (First Line of Defence)

```bash
# AWS Budgets with actions
aws budgets create-budget \
  --account-id 123456789012 \
  --budget file://budget.json \
  --notifications-with-subscribers file://notifications.json

# Billing alarms
aws cloudwatch put-metric-alarm \
  --alarm-name "DailySpendAlarm" \
  --metric-name EstimatedCharges \
  --namespace AWS/Billing \
  --statistic Maximum \
  --period 86400 \
  --threshold 100 \
  --comparison-operator GreaterThanThreshold \
  --dimensions Name=Currency,Value=USD \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:us-east-1:account:billing-alerts
```

### 2. WAF Rate Limiting

```json
{
  "Name": "GlobalRateLimit",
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

### 3. Service Quotas and Limits

```bash
# View current quotas
aws service-quotas list-service-quotas --service-code lambda

# Request limit reduction for unused services
aws service-quotas request-service-quota-increase \
  --service-code ec2 \
  --quota-code L-xxxxx \
  --desired-value 5
```

### 4. Shield (DDoS Protection)

- **Shield Standard**: Free, automatic protection against common attacks
- **Shield Advanced**: Paid, includes cost protection guarantee

### 5. Monitoring and Alerting

Essential CloudWatch metrics per service:
- Request/invocation counts
- Data transfer (bytes in/out)
- Error rates (4xx, 5xx)
- Latency
- Connection counts

## Defence in Depth Architecture

```
Internet
    ↓
Shield Standard/Advanced
    ↓
CloudFront (edge caching)
    ↓
WAF (rate limiting + rules)
    ↓
API Gateway / ALB (throttling + auth)
    ↓
Private Subnets (Lambda / ECS / EC2)
    ↓
VPC Endpoints (AWS services)
```

## Quick Wins for Small Organisations

1. **Enable AWS Budgets** with alerts at 50%, 80%, 100% of expected spend
2. **Enable Cost Anomaly Detection** for automatic unusual spend alerts
3. **Review all internet-facing resources** using the detection commands in each doc
4. **Block public access to S3** at the account level
5. **Use CloudFront** in front of any public S3 or ALB
6. **Set Lambda concurrency limits** on all functions
7. **Enable VPC Flow Logs** for traffic visibility
8. **Enable GuardDuty** for threat detection

## Audit Commands

Find all internet-facing resources:

```bash
# EC2 with public IPs
aws ec2 describe-instances \
  --query 'Reservations[].Instances[?PublicIpAddress!=`null`].[InstanceId,PublicIpAddress]'

# Public S3 buckets (check Block Public Access)
aws s3control get-public-access-block --account-id $(aws sts get-caller-identity --query Account --output text)

# Internet-facing load balancers
aws elbv2 describe-load-balancers --query 'LoadBalancers[?Scheme==`internet-facing`].[LoadBalancerName,DNSName]'

# API Gateways
aws apigateway get-rest-apis --query 'items[*].[name,id]'

# Lambda Function URLs
aws lambda list-functions --query 'Functions[*].FunctionName' | xargs -I {} aws lambda get-function-url-config --function-name {} 2>/dev/null

# CloudFront distributions
aws cloudfront list-distributions --query 'DistributionList.Items[*].[Id,DomainName]'
```

## Further Reading

- [AWS Well-Architected Security Pillar](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/)
- [AWS Security Best Practices](https://docs.aws.amazon.com/security/)
- [AWS WAF Developer Guide](https://docs.aws.amazon.com/waf/latest/developerguide/)
- [AWS Shield Developer Guide](https://docs.aws.amazon.com/waf/latest/developerguide/shield-chapter.html)
