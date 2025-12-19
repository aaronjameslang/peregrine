# AWS AppSync

**AWS Service Page**: https://aws.amazon.com/appsync/

## Overview

AWS AppSync is a managed GraphQL service that provides real-time data synchronisation and offline capabilities. GraphQL endpoints are internet-accessible by default, exposing them to query abuse and EDoS attacks.

## How It Is Accessed

| Access Method | URL Pattern |
|---------------|-------------|
| **GraphQL endpoint** | `https://xxxxx.appsync-api.region.amazonaws.com/graphql` |
| **Real-time endpoint** | `wss://xxxxx.appsync-realtime-api.region.amazonaws.com/graphql` |
| **Custom domain** | Via Route 53 and ACM certificate |

Protocols:
- HTTPS for queries and mutations
- WebSocket for subscriptions

```bash
# Get API endpoint
aws appsync get-graphql-api \
  --api-id xxxxx \
  --query 'graphqlApi.uris'
```

## Access Restriction Methods

### Authentication Modes

| Mode | Use Case | Configuration |
|------|----------|---------------|
| **API_KEY** | Public/simple access | Time-limited keys |
| **AWS_IAM** | AWS service/user auth | IAM policies |
| **AMAZON_COGNITO_USER_POOLS** | User authentication | Cognito integration |
| **OPENID_CONNECT** | External IdP | OIDC configuration |
| **AWS_LAMBDA** | Custom auth logic | Lambda authoriser |

```bash
# Configure multiple auth modes
aws appsync update-graphql-api \
  --api-id xxxxx \
  --name my-api \
  --authentication-type AMAZON_COGNITO_USER_POOLS \
  --user-pool-config '{
    "userPoolId": "eu-west-1_xxxxx",
    "awsRegion": "eu-west-1",
    "defaultAction": "ALLOW"
  }' \
  --additional-authentication-providers '[
    {
      "authenticationType": "AWS_IAM"
    },
    {
      "authenticationType": "API_KEY"
    }
  ]'
```

### API Keys (Limited Use)

```bash
# Create API key with expiration
aws appsync create-api-key \
  --api-id xxxxx \
  --description "Partner access" \
  --expires $(date -d '+30 days' +%s)

# List and rotate keys
aws appsync list-api-keys --api-id xxxxx
```

**Note**: API keys provide no user-level authorisation. Use for public read-only data only.

### Lambda Authoriser

```python
def lambda_handler(event, context):
    token = event['authorizationToken']

    # Validate token
    user_info = validate_token(token)

    if not user_info:
        return {
            'isAuthorized': False
        }

    return {
        'isAuthorized': True,
        'resolverContext': {
            'userId': user_info['id'],
            'role': user_info['role']
        },
        'ttlOverride': 300  # Cache for 5 minutes
    }
```

```bash
aws appsync update-graphql-api \
  --api-id xxxxx \
  --authentication-type AWS_LAMBDA \
  --lambda-authorizer-config '{
    "authorizerUri": "arn:aws:lambda:region:account:function:appsync-auth",
    "authorizerResultTtlInSeconds": 300
  }'
```

### Field-Level Authorisation

In GraphQL schema:

```graphql
type Query {
  # Public
  publicData: [Item] @aws_api_key

  # Authenticated users only
  userData: [UserItem] @aws_cognito_user_pools

  # Admin only (custom directive)
  adminData: [AdminItem] @aws_auth(cognito_groups: ["Admins"])
}

type Mutation {
  # IAM only (service-to-service)
  processData(input: DataInput!): Result @aws_iam
}

type Subscription {
  # Cognito authenticated
  onDataChange: Item @aws_cognito_user_pools
}
```

### WAF Integration

```bash
aws wafv2 associate-web-acl \
  --web-acl-arn arn:aws:wafv2:region:account:regional/webacl/appsync-waf/id \
  --resource-arn arn:aws:appsync:region:account:apis/xxxxx
```

### Private APIs

```bash
# Create private API (no public endpoint)
aws appsync create-graphql-api \
  --name my-private-api \
  --authentication-type AWS_IAM \
  --visibility PRIVATE
```

Access via VPC endpoint only.

## EDoS Mitigation

### Cost Vectors

| Vector | Cost | Risk |
|--------|------|------|
| **Query/Mutation operations** | $4.00/million | High |
| **Real-time updates** | $2.00/million | High |
| **Connected minutes** | $0.08/million | Medium |
| **Caching** | Instance-based | Fixed |
| **Data transfer** | Standard rates | Medium |

**Critical**: Complex GraphQL queries can be expensive to resolve. A single query might trigger multiple resolver invocations.

### Query Depth Limiting

No built-in support; implement in Lambda resolver or custom directive:

```javascript
// Velocity template or Lambda resolver
const MAX_DEPTH = 5;

function calculateDepth(selectionSet, depth = 0) {
  if (!selectionSet || depth > MAX_DEPTH) return depth;
  return Math.max(...selectionSet.selections.map(
    s => calculateDepth(s.selectionSet, depth + 1)
  ));
}

if (calculateDepth(context.info.selectionSetList) > MAX_DEPTH) {
  throw new Error('Query too deep');
}
```

### Query Complexity Analysis

```javascript
// Lambda resolver complexity check
const COMPLEXITY_LIMIT = 100;

function calculateComplexity(info) {
  let complexity = 0;

  function traverse(selections) {
    for (const selection of selections) {
      complexity += 1;

      // Lists multiply complexity
      if (selection.returnType?.includes('[')) {
        complexity += 10;
      }

      if (selection.selectionSet) {
        traverse(selection.selectionSet);
      }
    }
  }

  traverse(info.selectionSetList);
  return complexity;
}

if (calculateComplexity(context.info) > COMPLEXITY_LIMIT) {
  throw new Error('Query too complex');
}
```

### Rate Limiting via WAF

```json
{
  "Name": "AppSyncRateLimit",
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
    "MetricName": "AppSyncRateLimit"
  }
}
```

### Caching

Reduce resolver invocations:

```bash
aws appsync update-api-cache \
  --api-id xxxxx \
  --type SMALL \
  --ttl 3600 \
  --api-caching-behavior FULL_REQUEST_CACHING \
  --transit-encryption-enabled
```

Per-resolver caching:

```yaml
# Resolver configuration
Type: AWS::AppSync::Resolver
Properties:
  CachingConfig:
    Ttl: 300
    CachingKeys:
      - "$context.identity.sub"
      - "$context.arguments.id"
```

### Subscription Limits

In resolver:

```javascript
// Limit subscriptions per user
const MAX_SUBSCRIPTIONS = 10;
const userSubscriptions = await getSubscriptionCount(userId);

if (userSubscriptions >= MAX_SUBSCRIPTIONS) {
  throw new Error('Subscription limit reached');
}
```

### Monitoring

```bash
# Request count alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "AppSync-HighRequests" \
  --namespace AWS/AppSync \
  --metric-name 4XXError \
  --dimensions Name=GraphQLAPIId,Value=xxxxx \
  --statistic Sum \
  --period 300 \
  --threshold 100 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:region:account:alerts

# Latency alarm (indicates expensive queries)
aws cloudwatch put-metric-alarm \
  --alarm-name "AppSync-HighLatency" \
  --namespace AWS/AppSync \
  --metric-name Latency \
  --dimensions Name=GraphQLAPIId,Value=xxxxx \
  --statistic p99 \
  --period 60 \
  --threshold 5000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 3 \
  --alarm-actions arn:aws:sns:region:account:alerts
```

### Logging

```bash
aws appsync update-graphql-api \
  --api-id xxxxx \
  --log-config '{
    "cloudWatchLogsRoleArn": "arn:aws:iam::account:role/appsync-logs",
    "fieldLogLevel": "ERROR",
    "excludeVerboseContent": false
  }'
```

## Detection

```bash
# List all APIs
aws appsync list-graphql-apis \
  --query 'graphqlApis[*].[name,apiId,authenticationType,visibility]' \
  --output table

# Check authentication configuration
aws appsync get-graphql-api \
  --api-id xxxxx \
  --query 'graphqlApi.[authenticationType,additionalAuthenticationProviders]'

# Check for APIs without WAF
aws appsync list-graphql-apis \
  --query 'graphqlApis[?wafWebAclArn==`null`].[name,apiId]' \
  --output table
```

## Architecture Patterns

### Secure Public API

```
Client
    ↓
CloudFront (optional caching)
    ↓
WAF (rate limiting)
    ↓
AppSync
    ├── API Key (public queries)
    └── Cognito (mutations)
    ↓
Resolvers (complexity limits)
    ↓
DynamoDB / Lambda / HTTP
```

### Private Enterprise API

```
Internal Application
    ↓
VPC Endpoint
    ↓
AppSync (PRIVATE visibility)
    ↓
IAM Authentication
    ↓
Data Sources
```

### Multi-Tenant SaaS

```
Tenant Users
    ↓
Cognito (tenant claims)
    ↓
AppSync
    ↓
Lambda Resolver (tenant isolation)
    ↓
DynamoDB (tenant partition key)
```

## Security Checklist

- [ ] Appropriate authentication mode selected
- [ ] API keys rotated regularly (if used)
- [ ] Field-level authorisation implemented
- [ ] Query depth/complexity limits enforced
- [ ] WAF attached with rate limiting
- [ ] Caching enabled for expensive resolvers
- [ ] Logging enabled (ERROR level minimum)
- [ ] CloudWatch alarms configured
- [ ] Private visibility for internal APIs
- [ ] Resolvers validate user context
- [ ] Introspection disabled in production (if sensitive)

## Related Resources

- [AppSync Security](https://docs.aws.amazon.com/appsync/latest/devguide/security.html)
- [Authorization Modes](https://docs.aws.amazon.com/appsync/latest/devguide/security-authz.html)
- [WAF Integration](https://docs.aws.amazon.com/appsync/latest/devguide/WAF-Integration.html)
