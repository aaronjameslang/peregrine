# API Gateway

**AWS Service Page**: https://aws.amazon.com/api-gateway/

## Overview

Amazon API Gateway is a fully managed service for creating, publishing, and managing APIs. All API types (REST, HTTP, WebSocket) are internet-accessible by default.

## API Types and Access Methods

| Type | Use Case | Endpoint Types | Pricing Model |
|------|----------|----------------|---------------|
| **REST API** | Full-featured REST APIs | Regional, Edge-optimised, Private | Per request + caching |
| **HTTP API** | Low-latency, cost-effective | Regional only | Per request (cheaper) |
| **WebSocket API** | Real-time bidirectional | Regional only | Per message + connection minutes |

Access patterns:
- `https://{api-id}.execute-api.{region}.amazonaws.com/{stage}`
- Custom domains via Route 53 and ACM certificates

## Access Restriction Methods

### Resource Policies

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Deny",
      "Principal": "*",
      "Action": "execute-api:Invoke",
      "Resource": "arn:aws:execute-api:region:account:api-id/*",
      "Condition": {
        "NotIpAddress": {
          "aws:SourceIp": ["203.0.113.0/24", "198.51.100.0/24"]
        }
      }
    },
    {
      "Effect": "Allow",
      "Principal": "*",
      "Action": "execute-api:Invoke",
      "Resource": "arn:aws:execute-api:region:account:api-id/*"
    }
  ]
}
```

### Private APIs

```bash
# Create private REST API (VPC access only)
aws apigateway create-rest-api \
  --name "private-api" \
  --endpoint-configuration types=PRIVATE \
  --policy '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":"*","Action":"execute-api:Invoke","Resource":"*","Condition":{"StringEquals":{"aws:sourceVpce":"vpce-xxxxx"}}}]}'
```

### Authentication Methods

| Method | API Type | Use Case |
|--------|----------|----------|
| **API Keys** | REST, HTTP | Basic identification (not security) |
| **IAM** | REST, HTTP | AWS service/user authentication |
| **Cognito** | REST, HTTP | User pool authentication |
| **Lambda Authorizer** | REST, HTTP | Custom auth logic |
| **JWT Authorizer** | HTTP only | OIDC/OAuth2 token validation |
| **mTLS** | REST, HTTP | Certificate-based client auth |

#### Lambda Authorizer Example

```javascript
exports.handler = async (event) => {
  const token = event.authorizationToken;

  // Validate token
  const isValid = await validateToken(token);

  if (!isValid) {
    return {
      isAuthorized: false
    };
  }

  return {
    isAuthorized: true,
    context: {
      userId: extractUserId(token)
    }
  };
};
```

### WAF Integration (REST API only)

```bash
aws wafv2 associate-web-acl \
  --web-acl-arn arn:aws:wafv2:region:account:regional/webacl/name/id \
  --resource-arn arn:aws:apigateway:region::/restapis/api-id/stages/stage-name
```

## EDoS Mitigation

### Cost Vectors

| Vector | REST API | HTTP API | WebSocket |
|--------|----------|----------|-----------|
| **Request cost** | $3.50/million | $1.00/million | $1.00/million messages |
| **Caching** | Additional cost | N/A | N/A |
| **Data transfer** | Standard rates | Standard rates | Standard rates |
| **Connection minutes** | N/A | N/A | $0.25/million |

**Critical**: An attacker making 1 billion requests could cost ~$3,500 (REST) or ~$1,000 (HTTP).

### Throttling (Essential)

```bash
# Account-level throttling
aws apigateway update-account \
  --patch-operations op=replace,path=/throttleRateLimit,value=1000

# Stage-level throttling
aws apigateway update-stage \
  --rest-api-id xxxxx \
  --stage-name prod \
  --patch-operations \
    op=replace,path=/throttling/rateLimit,value=100 \
    op=replace,path=/throttling/burstLimit,value=200
```

### Usage Plans (REST API)

```bash
# Create usage plan with quota
aws apigateway create-usage-plan \
  --name "basic" \
  --throttle burstLimit=10,rateLimit=5 \
  --quota limit=1000,period=DAY

# Associate API key with usage plan
aws apigateway create-usage-plan-key \
  --usage-plan-id xxxxx \
  --key-id xxxxx \
  --key-type API_KEY
```

### WAF Rate Limiting

```json
{
  "Name": "APIRateLimit",
  "Priority": 1,
  "Statement": {
    "RateBasedStatement": {
      "Limit": 1000,
      "AggregateKeyType": "IP",
      "ScopeDownStatement": {
        "ByteMatchStatement": {
          "FieldToMatch": { "UriPath": {} },
          "PositionalConstraint": "STARTS_WITH",
          "SearchString": "/api/",
          "TextTransformations": [{ "Priority": 0, "Type": "NONE" }]
        }
      }
    }
  },
  "Action": { "Block": {} },
  "VisibilityConfig": {
    "SampledRequestsEnabled": true,
    "CloudWatchMetricsEnabled": true,
    "MetricName": "APIRateLimit"
  }
}
```

### Caching (REST API)

Caching reduces backend calls and can absorb traffic spikes:

```bash
aws apigateway update-stage \
  --rest-api-id xxxxx \
  --stage-name prod \
  --patch-operations \
    op=replace,path=/cacheClusterEnabled,value=true \
    op=replace,path=/cacheClusterSize,value=0.5
```

**Note**: Caching has its own cost; evaluate trade-offs.

### Monitoring

```bash
# High request count alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "API-Gateway-HighCount" \
  --namespace AWS/ApiGateway \
  --metric-name Count \
  --dimensions Name=ApiName,Value=my-api \
  --statistic Sum \
  --period 300 \
  --threshold 50000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:region:account:alerts

# 4XX/5XX error rates
aws cloudwatch put-metric-alarm \
  --alarm-name "API-Gateway-High4XX" \
  --namespace AWS/ApiGateway \
  --metric-name 4XXError \
  --dimensions Name=ApiName,Value=my-api \
  --statistic Average \
  --period 300 \
  --threshold 0.1 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:region:account:alerts
```

### CloudFront Integration

Place CloudFront in front of API Gateway:
- Shield protection
- Geographic restrictions
- Additional caching layer
- Origin request signing

## Architecture Patterns

### Defence in Depth

```
Internet
    ↓
CloudFront (optional caching + Shield)
    ↓
WAF (rate limiting + bot control)
    ↓
API Gateway (throttling + auth)
    ↓
Lambda Authorizer (custom validation)
    ↓
Backend (Lambda/ECS/EC2)
```

### Private API Access Pattern

```
Corporate Network
    ↓
VPN / Direct Connect
    ↓
VPC
    ↓
VPC Endpoint (execute-api)
    ↓
Private API Gateway
```

## Detection

```bash
# List all REST APIs
aws apigateway get-rest-apis \
  --query 'items[*].[name,id,endpointConfiguration.types[0]]' \
  --output table

# Check for APIs without authentication
aws apigateway get-resources \
  --rest-api-id xxxxx \
  --query 'items[*].[path,resourceMethods]'
```

## Related Resources

- [API Gateway Throttling](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html)
- [API Gateway Resource Policies](https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-resource-policies.html)
- [WAF for API Gateway](https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-control-access-aws-waf.html)
