# RDS and Aurora

**AWS Service Pages**: https://aws.amazon.com/rds/ | https://aws.amazon.com/rds/aurora/

## Overview

RDS and Aurora database instances can be configured with public accessibility, exposing them directly to the internet. This is generally discouraged but sometimes necessary for specific use cases.

## How It Is Accessed

| Access Method | Description |
|---------------|-------------|
| **Endpoint DNS** | `instance.xxxxx.region.rds.amazonaws.com:port` |
| **Aurora cluster endpoint** | `cluster.cluster-xxxxx.region.rds.amazonaws.com` |
| **Aurora reader endpoint** | `cluster-ro.cluster-xxxxx.region.rds.amazonaws.com` |
| **Custom endpoints** | User-defined endpoints for specific instance groups |

Public access requires:
1. `PubliclyAccessible: true` on the instance
2. Instance in subnet with Internet Gateway route
3. Security group allowing inbound traffic
4. Network ACL allowing traffic

## Access Restriction Methods

### Disable Public Accessibility

```bash
# Make instance private (requires reboot)
aws rds modify-db-instance \
  --db-instance-identifier my-instance \
  --no-publicly-accessible \
  --apply-immediately
```

### Security Groups

```bash
# Restrict to specific IPs
aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp \
  --port 5432 \
  --cidr 203.0.113.50/32

# Restrict to application security group
aws ec2 authorize-security-group-ingress \
  --group-id sg-db-xxxxx \
  --protocol tcp \
  --port 5432 \
  --source-group sg-app-xxxxx
```

### VPC Configuration

Best practice: Private subnets only.

```bash
# Create DB subnet group in private subnets
aws rds create-db-subnet-group \
  --db-subnet-group-name private-db-subnets \
  --db-subnet-group-description "Private subnets for RDS" \
  --subnet-ids subnet-private-1 subnet-private-2
```

### IAM Database Authentication

```bash
# Enable IAM auth
aws rds modify-db-instance \
  --db-instance-identifier my-instance \
  --enable-iam-database-authentication \
  --apply-immediately
```

```sql
-- Create IAM user in PostgreSQL
CREATE USER iam_user WITH LOGIN;
GRANT rds_iam TO iam_user;
```

```python
import boto3

rds = boto3.client('rds')
token = rds.generate_db_auth_token(
    DBHostname='instance.xxxxx.region.rds.amazonaws.com',
    Port=5432,
    DBUsername='iam_user',
    Region='eu-west-1'
)
```

### SSL/TLS Enforcement

```bash
# Require SSL connections
aws rds modify-db-parameter-group \
  --db-parameter-group-name my-params \
  --parameters "ParameterName=rds.force_ssl,ParameterValue=1,ApplyMethod=pending-reboot"
```

### RDS Proxy

For controlled access with connection pooling:

```bash
aws rds create-db-proxy \
  --db-proxy-name my-proxy \
  --engine-family POSTGRESQL \
  --auth '[{"AuthScheme":"SECRETS","SecretArn":"arn:aws:secretsmanager:...","IAMAuth":"REQUIRED"}]' \
  --role-arn arn:aws:iam::account:role/rds-proxy-role \
  --vpc-subnet-ids subnet-1 subnet-2
```

## EDoS Mitigation

### Cost Vectors

| Vector | Cost Impact | Risk |
|--------|-------------|------|
| **Instance hours** | Fixed | Low (no scaling) |
| **Storage I/O** | Variable (Aurora) | Medium |
| **Data transfer out** | $0.09/GB | High if public |
| **Backup storage** | Variable | Low |
| **Read replicas** | Per-instance | Controlled |

### Connection Limits

Prevent connection exhaustion:

```sql
-- PostgreSQL: Check current connections
SELECT count(*) FROM pg_stat_activity;

-- Set connection limit per user
ALTER USER app_user CONNECTION LIMIT 50;
```

```bash
# Modify max connections parameter
aws rds modify-db-parameter-group \
  --db-parameter-group-name my-params \
  --parameters "ParameterName=max_connections,ParameterValue=100,ApplyMethod=pending-reboot"
```

### Aurora Serverless v2 Scaling Limits

```bash
# Set min/max ACUs to control costs
aws rds modify-db-cluster \
  --db-cluster-identifier my-cluster \
  --serverless-v2-scaling-configuration MinCapacity=0.5,MaxCapacity=4
```

### Performance Insights

Enable for query analysis:

```bash
aws rds modify-db-instance \
  --db-instance-identifier my-instance \
  --enable-performance-insights \
  --performance-insights-retention-period 7
```

### Monitoring

```bash
# Connection count alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "RDS-HighConnections" \
  --namespace AWS/RDS \
  --metric-name DatabaseConnections \
  --dimensions Name=DBInstanceIdentifier,Value=my-instance \
  --statistic Maximum \
  --period 60 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:region:account:alerts

# CPU alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "RDS-HighCPU" \
  --namespace AWS/RDS \
  --metric-name CPUUtilization \
  --dimensions Name=DBInstanceIdentifier,Value=my-instance \
  --statistic Average \
  --period 300 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 3 \
  --alarm-actions arn:aws:sns:region:account:alerts
```

### Event Subscriptions

```bash
aws rds create-event-subscription \
  --subscription-name security-events \
  --sns-topic-arn arn:aws:sns:region:account:rds-alerts \
  --source-type db-instance \
  --event-categories "security" "configuration change"
```

## Detection

```bash
# Find publicly accessible instances
aws rds describe-db-instances \
  --query 'DBInstances[?PubliclyAccessible==`true`].[DBInstanceIdentifier,Endpoint.Address,Engine]' \
  --output table

# Find publicly accessible clusters
aws rds describe-db-clusters \
  --query 'DBClusters[?PubliclyAccessible==`true`].[DBClusterIdentifier,Endpoint,Engine]' \
  --output table

# Check security group rules
aws rds describe-db-instances \
  --query 'DBInstances[*].[DBInstanceIdentifier,VpcSecurityGroups[*].VpcSecurityGroupId]' \
  --output table
```

## Architecture Patterns

### Secure Private Access

```
Application (Private Subnet)
    ↓
Security Group
    ↓
RDS (Private Subnet)
    ↑
Bastion / Session Manager (for admin access)
```

### Secure Public Access (When Required)

```
Internet
    ↓
WAF (via API Gateway/ALB)
    ↓
Application (validates + authorises)
    ↓
RDS Proxy (connection pooling + IAM)
    ↓
RDS (Private Subnet)
```

### Cross-Region with Read Replicas

```
Primary Region                 Secondary Region
    ↓                              ↓
RDS Primary ──────────────► RDS Read Replica
(Private)                      (Private)
```

## Security Checklist

- [ ] PubliclyAccessible set to false
- [ ] Instance in private subnet
- [ ] Security groups restrict to application SG only
- [ ] SSL/TLS required for connections
- [ ] IAM database authentication enabled
- [ ] Strong master user password in Secrets Manager
- [ ] Automated backups enabled
- [ ] Encryption at rest enabled
- [ ] Enhanced Monitoring enabled
- [ ] Performance Insights enabled
- [ ] CloudWatch alarms configured
- [ ] Event subscriptions for security events
- [ ] Deletion protection enabled

## Related Resources

- [RDS Security](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.html)
- [Aurora Security](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.AuroraMySQL.Security.html)
- [IAM Database Authentication](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html)
- [RDS Proxy](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html)
