# DynamoDB

**AWS Service Page**: [aws.amazon.com/dynamodb](https://aws.amazon.com/dynamodb/)

## Overview

Amazon DynamoDB is a fully managed NoSQL database service. While DynamoDB itself is not directly internet-accessible (it requires AWS credentials), it is commonly exposed indirectly through API Gateway, Lambda, or AppSync - making it a significant EDoS target.

## How It Is Accessed

| Access Method | Internet Exposed | Authentication |
|--------------|------------------|----------------|
| AWS SDK/CLI | No (requires credentials) | IAM |
| Via API Gateway | Yes | API keys, IAM, Cognito |
| Via Lambda Function URLs | Yes | IAM, None |
| Via AppSync | Yes | API key, Cognito, IAM |
| VPC Endpoint | No | IAM |

## EDoS Cost Vectors

| Vector | Pricing Model | Risk Level |
|--------|--------------|------------|
| Read requests (on-demand) | $1.25 per million RRUs | High |
| Write requests (on-demand) | $6.25 per million WRUs | High |
| Storage | $0.283 per GB/month | Medium |
| Data transfer out | $0.09 per GB | Medium |
| Global Tables replication | Per replicated write | High |

### Cost Examples

| Attack Scenario | Estimated Cost |
|-----------------|----------------|
| 1 billion reads (on-demand) | $1,250 |
| 1 billion writes (on-demand) | $6,250 |
| 100 million 400KB writes | $250,000 |
| Fill 1TB storage | $283/month ongoing |

## Access Restriction Methods

### IAM Policies

Restrict access to specific tables, items, and attributes:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:GetItem",
        "dynamodb:Query"
      ],
      "Resource": "arn:aws:dynamodb:*:*:table/MyTable",
      "Condition": {
        "ForAllValues:StringEquals": {
          "dynamodb:LeadingKeys": ["${cognito-identity.amazonaws.com:sub}"]
        }
      }
    }
  ]
}
```

### VPC Endpoints

Keep DynamoDB traffic private:

```bash
aws ec2 create-vpc-endpoint \
  --vpc-id vpc-xxx \
  --service-name com.amazonaws.eu-west-1.dynamodb \
  --route-table-ids rtb-xxx
```

## EDoS Mitigation

### 1. Use Provisioned Capacity with Limits

Switch from on-demand to provisioned mode with auto-scaling ceiling:

```bash
# Set provisioned capacity
aws dynamodb update-table \
  --table-name MyTable \
  --billing-mode PROVISIONED \
  --provisioned-throughput ReadCapacityUnits=10,WriteCapacityUnits=10

# Configure auto-scaling with maximum limit
aws application-autoscaling register-scalable-target \
  --service-namespace dynamodb \
  --resource-id "table/MyTable" \
  --scalable-dimension "dynamodb:table:WriteCapacityUnits" \
  --min-capacity 1 \
  --max-capacity 100
```

**Trade-off:**

| Mode | Minimum Cost | Scale to Zero | Cost Ceiling |
|------|--------------|---------------|--------------|
| On-demand | $0 | Yes | None |
| Provisioned | ~$0.34/month (1 RCU + 1 WCU) | No | Yes |

### 2. Capacity Unit Calculations

Understanding capacity consumption helps set appropriate limits:

| Unit | Throughput |
|------|------------|
| 1 RCU | 1 strongly consistent read/sec (4KB) |
| 1 RCU | 2 eventually consistent reads/sec (4KB) |
| 1 WCU | 1 write/sec (1KB) |

**Item size affects consumption:**

| Item Size | Read Cost (strongly consistent) | Write Cost |
|-----------|--------------------------------|------------|
| 1KB | 1 RCU | 1 WCU |
| 5KB | 2 RCUs | 5 WCUs |
| 400KB (max) | 100 RCUs | 400 WCUs |

### 3. Burst Capacity Limits

DynamoDB provides burst capacity (300 seconds of unused capacity). With low provisioned capacity:

- 1 WCU = max 300 burst credits
- Cannot write items larger than ~300KB even with burst
- Large items require proportionally higher base capacity

### 4. Rate Limit at API Layer

Throttle requests before they reach DynamoDB:

**API Gateway:**
```yaml
x-amazon-apigateway-throttling:
  burstLimit: 100
  rateLimit: 50
```

**Lambda concurrency:**
```bash
aws lambda put-function-concurrency \
  --function-name MyFunction \
  --reserved-concurrent-executions 10
```

### 5. Validate Input Size

Prevent large item writes in application code:

```python
import json

MAX_ITEM_SIZE = 10 * 1024  # 10KB limit

def put_item(item):
    item_size = len(json.dumps(item).encode('utf-8'))
    if item_size > MAX_ITEM_SIZE:
        raise ValueError(f"Item size {item_size} exceeds limit")
    table.put_item(Item=item)
```

### 6. Disable Global Tables if Unused

Global Tables replicate writes across regions, multiplying costs:

```bash
# Check for global table configuration
aws dynamodb describe-table --table-name MyTable \
  --query 'Table.Replicas'
```

## Monitoring

### CloudWatch Alarms

```bash
# Consumed capacity alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "DynamoDB-HighWrites" \
  --metric-name ConsumedWriteCapacityUnits \
  --namespace AWS/DynamoDB \
  --dimensions Name=TableName,Value=MyTable \
  --statistic Sum \
  --period 300 \
  --threshold 1000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:eu-west-1:account:alerts

# Throttled requests alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "DynamoDB-Throttled" \
  --metric-name ThrottledRequests \
  --namespace AWS/DynamoDB \
  --dimensions Name=TableName,Value=MyTable \
  --statistic Sum \
  --period 60 \
  --threshold 10 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:eu-west-1:account:alerts
```

### Key Metrics

| Metric | Description | Alert Threshold |
|--------|-------------|-----------------|
| ConsumedReadCapacityUnits | RCUs consumed | Approaching limit |
| ConsumedWriteCapacityUnits | WCUs consumed | Approaching limit |
| ThrottledRequests | Requests rejected | Any (indicates attack or misconfiguration) |
| AccountProvisionedReadCapacityUtilization | Account-wide read usage | >80% |

## Detection

### Find All Tables

```bash
# List all tables
aws dynamodb list-tables

# Check billing mode for each table
aws dynamodb describe-table --table-name MyTable \
  --query '{Name: Table.TableName, BillingMode: Table.BillingModeSummary.BillingMode, RCU: Table.ProvisionedThroughput.ReadCapacityUnits, WCU: Table.ProvisionedThroughput.WriteCapacityUnits}'
```

### Identify On-Demand Tables (Higher Risk)

```bash
for table in $(aws dynamodb list-tables --query 'TableNames[]' --output text); do
  mode=$(aws dynamodb describe-table --table-name $table \
    --query 'Table.BillingModeSummary.BillingMode' --output text)
  if [ "$mode" = "PAY_PER_REQUEST" ]; then
    echo "ON-DEMAND: $table"
  fi
done
```

## Security Checklist

- [ ] No tables using on-demand billing without API-layer throttling
- [ ] Provisioned tables have auto-scaling with maximum limits
- [ ] API Gateway/Lambda in front of DynamoDB with rate limiting
- [ ] IAM policies restrict access to specific tables/items
- [ ] Input validation prevents oversized item writes
- [ ] CloudWatch alarms on consumed capacity and throttling
- [ ] VPC endpoints used where possible
- [ ] Global Tables disabled if not needed
- [ ] Cost anomaly detection enabled

## Architecture Patterns

### Recommended: Protected Access

```
Internet
    ↓
API Gateway (throttling + auth)
    ↓
Lambda (input validation + concurrency limit)
    ↓
DynamoDB (provisioned + auto-scaling ceiling)
```

### High Risk: Direct Access

```
Internet
    ↓
Lambda Function URL (no throttling)
    ↓
DynamoDB (on-demand)
```

## Related Resources

- [DynamoDB Pricing](https://aws.amazon.com/dynamodb/pricing/)
- [DynamoDB Auto Scaling](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/AutoScaling.html)
- [DynamoDB Capacity Modes](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadWriteCapacityMode.html)
- [API Gateway](api-gateway.md) - Recommended frontend for DynamoDB
- [Lambda Function URLs](lambda-function-urls.md) - Common but risky access pattern
