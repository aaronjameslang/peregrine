# OpenSearch Service (formerly Elasticsearch Service)

**AWS Service Page**: https://aws.amazon.com/opensearch-service/

## Overview

Amazon OpenSearch Service domains can be configured with public endpoints, making them accessible from the internet. This exposes both data and compute resources to potential abuse.

## How It Is Accessed

| Access Method | Description |
|---------------|-------------|
| **Public endpoint** | `https://domain-name.region.es.amazonaws.com` |
| **VPC endpoint** | `https://vpc-domain-name.region.es.amazonaws.com` (private) |
| **Kibana/Dashboards** | `https://domain-name.region.es.amazonaws.com/_dashboards` |
| **Custom endpoint** | Custom domain with ACM certificate |

## Access Restriction Methods

### VPC Access (Recommended)

```bash
# Create domain in VPC (cannot be changed after creation)
aws opensearch create-domain \
  --domain-name my-domain \
  --engine-version OpenSearch_2.11 \
  --vpc-options SubnetIds=subnet-xxxxx,SecurityGroupIds=sg-xxxxx
```

For existing public domains, migration to VPC requires creating a new domain and reindexing.

### Access Policies (Public Domains)

#### IP-Based Restriction

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "AWS": "*"
      },
      "Action": "es:*",
      "Resource": "arn:aws:es:region:account:domain/my-domain/*",
      "Condition": {
        "IpAddress": {
          "aws:SourceIp": ["203.0.113.0/24", "198.51.100.0/24"]
        }
      }
    }
  ]
}
```

#### IAM-Based Access

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::account:role/my-role"
      },
      "Action": "es:*",
      "Resource": "arn:aws:es:region:account:domain/my-domain/*"
    }
  ]
}
```

### Fine-Grained Access Control

```bash
aws opensearch update-domain-config \
  --domain-name my-domain \
  --advanced-security-options '{
    "Enabled": true,
    "InternalUserDatabaseEnabled": true,
    "MasterUserOptions": {
      "MasterUserName": "admin",
      "MasterUserPassword": "SecureP@ssw0rd!"
    }
  }'
```

Role mappings in OpenSearch:

```json
PUT _plugins/_security/api/rolesmapping/readall_and_monitor
{
  "backend_roles": ["arn:aws:iam::account:role/read-only-role"],
  "users": ["read-user"]
}
```

### SAML Authentication

```bash
aws opensearch update-domain-config \
  --domain-name my-domain \
  --advanced-security-options '{
    "SAMLOptions": {
      "Enabled": true,
      "Idp": {
        "MetadataContent": "<xml>...</xml>",
        "EntityId": "https://idp.example.com"
      },
      "MasterBackendRole": "admin-role",
      "RolesKey": "roles"
    }
  }'
```

### Encryption

```bash
# Enable encryption at rest and node-to-node encryption
aws opensearch update-domain-config \
  --domain-name my-domain \
  --encryption-at-rest-options Enabled=true \
  --node-to-node-encryption-options Enabled=true \
  --domain-endpoint-options EnforceHTTPS=true,TLSSecurityPolicy=Policy-Min-TLS-1-2-2019-07
```

## EDoS Mitigation

### Cost Vectors

| Vector | Cost | Risk |
|--------|------|------|
| **Instance hours** | Per-node pricing | High if scaled |
| **Storage** | Per-GB | Medium |
| **Data transfer** | Standard rates | High if public |
| **UltraWarm storage** | Lower per-GB | Low |

**Critical**: Expensive compute (e.g., r6g.2xlarge) can cost thousands per month per node.

### Instance Limits

```bash
# Restrict instance count via Service Quotas
aws service-quotas request-service-quota-increase \
  --service-code es \
  --quota-code L-XXXXXX \
  --desired-value 3
```

### Query Throttling

OpenSearch Dashboards → Advanced Settings:

```yaml
# Limit concurrent queries
thread_pool.search.queue_size: 1000
thread_pool.search.size: 13

# Circuit breakers
indices.breaker.total.limit: 70%
indices.breaker.fielddata.limit: 40%
indices.breaker.request.limit: 60%
```

### Slow Query Logging

```json
PUT /my-index/_settings
{
  "index.search.slowlog.threshold.query.warn": "10s",
  "index.search.slowlog.threshold.query.info": "5s",
  "index.search.slowlog.threshold.fetch.warn": "1s"
}
```

### Monitoring

```bash
# Cluster health alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "OpenSearch-ClusterRed" \
  --namespace AWS/ES \
  --metric-name ClusterStatus.red \
  --dimensions Name=DomainName,Value=my-domain Name=ClientId,Value=account-id \
  --statistic Maximum \
  --period 60 \
  --threshold 1 \
  --comparison-operator GreaterThanOrEqualToThreshold \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:region:account:alerts

# High CPU alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "OpenSearch-HighCPU" \
  --namespace AWS/ES \
  --metric-name CPUUtilization \
  --dimensions Name=DomainName,Value=my-domain Name=ClientId,Value=account-id \
  --statistic Average \
  --period 300 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 3 \
  --alarm-actions arn:aws:sns:region:account:alerts

# Search latency alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "OpenSearch-HighLatency" \
  --namespace AWS/ES \
  --metric-name SearchLatency \
  --dimensions Name=DomainName,Value=my-domain Name=ClientId,Value=account-id \
  --statistic Average \
  --period 60 \
  --threshold 1000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 5 \
  --alarm-actions arn:aws:sns:region:account:alerts
```

### Audit Logging

```bash
aws opensearch update-domain-config \
  --domain-name my-domain \
  --log-publishing-options '{
    "AUDIT_LOGS": {
      "CloudWatchLogsLogGroupArn": "arn:aws:logs:region:account:log-group:/aws/opensearch/domains/my-domain/audit-logs",
      "Enabled": true
    }
  }'
```

## Detection

```bash
# Find public domains
aws opensearch list-domain-names --query 'DomainNames[*].DomainName' --output text | \
  xargs -n1 -I {} sh -c 'aws opensearch describe-domain --domain-name {} --query "DomainStatus.Endpoints" --output text && echo "Domain: {}"'

# Check for domains without VPC
aws opensearch list-domain-names --query 'DomainNames[*].DomainName' --output text | \
  xargs -n1 aws opensearch describe-domain --domain-name | \
  jq -r 'select(.DomainStatus.VPCOptions == null) | .DomainStatus.DomainName'

# Check access policies
aws opensearch describe-domain --domain-name my-domain \
  --query 'DomainStatus.AccessPolicies'
```

## Architecture Patterns

### Secure Private Cluster

```
Application (Private Subnet)
    ↓
Security Group
    ↓
OpenSearch (VPC Endpoint)
    ↑
Bastion / Proxy (for Dashboards access)
```

### Public Access via Proxy

```
Internet
    ↓
CloudFront
    ↓
WAF
    ↓
API Gateway / ALB
    ↓
Lambda / Application (authorization)
    ↓
OpenSearch (VPC)
```

### Centralised Logging

```
Multiple Accounts/Regions
    ↓
Kinesis Data Firehose
    ↓
OpenSearch (VPC, UltraWarm for older data)
```

## Security Checklist

- [ ] Domain deployed in VPC (not public)
- [ ] Fine-grained access control enabled
- [ ] Encryption at rest enabled
- [ ] Node-to-node encryption enabled
- [ ] HTTPS enforced (TLS 1.2+)
- [ ] Access policy restricts to required principals
- [ ] Audit logging enabled
- [ ] Slow query logging enabled
- [ ] CloudWatch alarms configured
- [ ] Dedicated master nodes for production
- [ ] Snapshot repository configured

## Related Resources

- [OpenSearch Security](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/security.html)
- [Fine-Grained Access Control](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/fgac.html)
- [VPC Support](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/vpc.html)
