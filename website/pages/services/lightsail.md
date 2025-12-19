# Amazon Lightsail

**AWS Service Page**: https://aws.amazon.com/lightsail/

## Overview

Amazon Lightsail provides simplified VPS, containers, and managed services. Instances and containers receive public IPs by default, making them directly internet-accessible.

## How It Is Accessed

| Resource | Access Method |
|----------|---------------|
| **Instances** | Public IP / Static IP |
| **Containers** | `container.region.cs.amazonlightsail.com` |
| **Load Balancers** | Load balancer DNS name |
| **Distributions** | `xxxxx.cloudfront.net` (managed CloudFront) |
| **Databases** | Endpoint DNS (if public mode) |

```bash
# Get instance public IP
aws lightsail get-instance \
  --instance-name my-instance \
  --query 'instance.publicIpAddress'
```

## Access Restriction Methods

### Instance Firewall

Lightsail uses a simplified firewall (not VPC security groups):

```bash
# Configure instance firewall
aws lightsail put-instance-public-ports \
  --instance-name my-instance \
  --port-infos '[
    {
      "fromPort": 22,
      "toPort": 22,
      "protocol": "tcp",
      "cidrs": ["203.0.113.50/32"]
    },
    {
      "fromPort": 443,
      "toPort": 443,
      "protocol": "tcp",
      "cidrs": ["0.0.0.0/0"]
    }
  ]'
```

### Container Public Endpoint

```bash
# Disable public endpoint (requires load balancer for access)
aws lightsail update-container-service \
  --service-name my-containers \
  --is-disabled

# Or use private containers behind load balancer
```

### Load Balancer with HTTPS

```bash
# Create load balancer with certificate
aws lightsail create-load-balancer \
  --load-balancer-name my-lb \
  --instance-port 80 \
  --certificate-name my-cert \
  --certificate-domain-name example.com
```

### Database Access

```bash
# Disable public mode (recommended)
aws lightsail update-relational-database \
  --relational-database-name my-db \
  --no-publicly-accessible
```

### VPC Peering

Connect Lightsail to standard VPC for private access:

```bash
aws lightsail peer-vpc

# Then configure VPC security groups for access
```

### Distributions (Managed CDN)

```bash
# Create distribution with origin
aws lightsail create-distribution \
  --distribution-name my-dist \
  --origin '{
    "name": "my-instance",
    "regionName": "eu-west-1",
    "protocolPolicy": "https-only"
  }' \
  --default-cache-behavior '{
    "behavior": "cache"
  }'
```

## EDoS Mitigation

### Cost Vectors

| Vector | Pricing Model | Risk |
|--------|---------------|------|
| **Instance** | Fixed monthly | Low |
| **Data transfer overage** | $0.09/GB over limit | High |
| **Container capacity** | Fixed monthly | Low |
| **Database** | Fixed monthly | Low |
| **Load balancer** | Fixed monthly | Low |
| **Snapshots** | Per-GB | Low |

**Note**: Lightsail includes data transfer allowance. Exceeding it incurs overage charges.

### Data Transfer Limits

| Instance Size | Monthly Transfer |
|---------------|------------------|
| $3.50 | 1 TB |
| $5 | 2 TB |
| $10 | 3 TB |
| $20 | 4 TB |
| $40 | 5 TB |
| $80 | 6 TB |
| $160 | 7 TB |

### Distribution Caching

Use Lightsail distributions to reduce origin traffic:

```bash
aws lightsail update-distribution \
  --distribution-name my-dist \
  --cache-behavior-settings '{
    "defaultTTL": 86400,
    "minimumTTL": 0,
    "maximumTTL": 31536000,
    "allowedHTTPMethods": "GET_HEAD",
    "cachedHTTPMethods": "GET_HEAD",
    "forwardedCookies": {
      "option": "none"
    },
    "forwardedHeaders": {
      "option": "none"
    },
    "forwardedQueryStrings": {
      "option": false
    }
  }'
```

### Instance Monitoring

```bash
# Enable detailed monitoring
aws lightsail get-instance-metric-data \
  --instance-name my-instance \
  --metric-name NetworkOut \
  --period 3600 \
  --start-time $(date -d '-1 day' -u +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --unit Bytes \
  --statistics Sum
```

### Alarms

```bash
# Create data transfer alarm
aws lightsail put-alarm \
  --alarm-name "HighNetworkOut" \
  --metric-name NetworkOut \
  --monitored-resource-name my-instance \
  --comparison-operator GreaterThanThreshold \
  --threshold 1000000000000 \
  --evaluation-periods 1 \
  --datapoints-to-alarm 1 \
  --treat-missing-data notBreaching \
  --contact-protocols Email \
  --notification-triggers ALARM
```

### Container Auto-Scaling Limits

```bash
# Set scale limits
aws lightsail update-container-service \
  --service-name my-containers \
  --scale 3 \  # Fixed scale, no auto-scaling
  --power small
```

## Detection

```bash
# List all instances with public IPs
aws lightsail get-instances \
  --query 'instances[*].[name,publicIpAddress,state.name]' \
  --output table

# Find instances with overly permissive firewalls
aws lightsail get-instance-port-states \
  --instance-name my-instance

# List publicly accessible databases
aws lightsail get-relational-databases \
  --query 'relationalDatabases[?publiclyAccessible==`true`].[name,masterEndpoint.address]' \
  --output table

# List container services
aws lightsail get-container-services \
  --query 'containerServices[*].[containerServiceName,url,isDisabled]' \
  --output table
```

## Architecture Patterns

### Simple Web Application

```
Internet
    ↓
Lightsail Distribution (CDN)
    ↓
Lightsail Instance (web server)
    ↓
Lightsail Database (private mode)
```

### Containerised Application

```
Internet
    ↓
Lightsail Load Balancer
    ↓
Lightsail Containers (multiple nodes)
    ↓
Lightsail Database (private mode)
```

### Hybrid Architecture

```
Lightsail Instance
    ↓
VPC Peering
    ↓
AWS VPC
    ↓
RDS / ElastiCache / other AWS services
```

## Migration to VPC

For advanced security requirements, consider migrating to EC2:

```bash
# Export Lightsail instance to EC2
aws lightsail export-snapshot \
  --source-snapshot-name my-snapshot

# Creates AMI in EC2 that can be launched in VPC
```

## Security Checklist

- [ ] Firewall restricts SSH/RDP to known IPs
- [ ] HTTPS only (disable HTTP on load balancer)
- [ ] Databases set to private mode
- [ ] Static IPs for instances requiring fixed addresses
- [ ] Distributions cache static content
- [ ] Alarms configured for data transfer
- [ ] Automatic snapshots enabled
- [ ] Key pairs rotated regularly
- [ ] Container services use appropriate scale
- [ ] VPC peering for AWS service access

## Limitations vs. EC2/VPC

| Feature | Lightsail | EC2/VPC |
|---------|-----------|---------|
| Security Groups | Simplified firewall | Full SG + NACL |
| WAF | Via distribution only | Full integration |
| VPC | Isolated, peering only | Full VPC features |
| Auto Scaling | Manual/fixed | Auto Scaling groups |
| Shield | Standard only | Standard + Advanced |
| IAM | Limited | Full |

## Related Resources

- [Lightsail Security](https://docs.aws.amazon.com/lightsail/latest/userguide/security.html)
- [Instance Firewalls](https://docs.aws.amazon.com/lightsail/latest/userguide/understanding-firewall-and-port-mappings-in-amazon-lightsail.html)
- [VPC Peering](https://docs.aws.amazon.com/lightsail/latest/userguide/lightsail-how-to-set-up-vpc-peering-with-aws-resources.html)
