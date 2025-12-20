# NAT Gateway

**AWS Service Page**: https://aws.amazon.com/vpc/

## Overview

NAT Gateways enable outbound internet connectivity for resources in private subnets. While not directly internet-accessible (inbound), they are a significant EDoS vector due to data processing costs and can indicate compromised resources.

## How It Works

```
Private Subnet Resource
    ↓
Route Table (0.0.0.0/0 → NAT Gateway)
    ↓
NAT Gateway (in public subnet)
    ↓
Internet Gateway
    ↓
Internet
```

NAT Gateways:
- Translate private IPs to Elastic IP for outbound traffic
- Automatically scale to 45 Gbps
- Process all outbound internet traffic from private subnets

## Access Restriction Methods

### VPC Endpoints (Reduce NAT Usage)

Replace NAT Gateway traffic with private AWS service access:

```bash
# S3 Gateway Endpoint (free)
aws ec2 create-vpc-endpoint \
  --vpc-id vpc-xxxxx \
  --service-name com.amazonaws.region.s3 \
  --route-table-ids rtb-xxxxx

# DynamoDB Gateway Endpoint (free)
aws ec2 create-vpc-endpoint \
  --vpc-id vpc-xxxxx \
  --service-name com.amazonaws.region.dynamodb \
  --route-table-ids rtb-xxxxx

# Interface Endpoints (most AWS services)
aws ec2 create-vpc-endpoint \
  --vpc-id vpc-xxxxx \
  --service-name com.amazonaws.region.secretsmanager \
  --vpc-endpoint-type Interface \
  --subnet-ids subnet-xxxxx \
  --security-group-ids sg-xxxxx
```

### Egress-Only Internet Gateway (IPv6)

For IPv6 outbound without NAT costs:

```bash
aws ec2 create-egress-only-internet-gateway \
  --vpc-id vpc-xxxxx
```

### Network ACLs

Restrict outbound destinations:

```bash
# Deny outbound to known crypto mining pools
aws ec2 create-network-acl-entry \
  --network-acl-id acl-xxxxx \
  --rule-number 100 \
  --protocol -1 \
  --rule-action deny \
  --egress \
  --cidr-block 1.2.3.4/32  # Known bad IP
```

### Security Groups

Restrict outbound from instances:

```bash
# Allow only specific outbound
aws ec2 authorize-security-group-egress \
  --group-id sg-xxxxx \
  --protocol tcp \
  --port 443 \
  --cidr 0.0.0.0/0

# Remove default allow-all egress
aws ec2 revoke-security-group-egress \
  --group-id sg-xxxxx \
  --protocol -1 \
  --cidr 0.0.0.0/0
```

### AWS Network Firewall

For advanced traffic filtering:

```bash
aws network-firewall create-firewall \
  --firewall-name egress-firewall \
  --vpc-id vpc-xxxxx \
  --subnet-mappings SubnetId=subnet-xxxxx \
  --firewall-policy-arn arn:aws:network-firewall:region:account:firewall-policy/policy

# Route traffic through firewall
# Private subnet → Firewall subnet → NAT Gateway → Internet
```

## EDoS Mitigation

### Cost Vectors

| Vector | Cost | Risk |
|--------|------|------|
| **Data processing** | $0.045/GB | Very High |
| **Hourly charge** | $0.045/hour | Fixed |
| **Cross-AZ data** | $0.01/GB | Medium |

**Critical**: A compromised instance downloading or uploading large amounts of data can generate enormous costs. 10TB = $450 in processing alone.

### VPC Flow Logs Analysis

```bash
# Enable flow logs
aws ec2 create-flow-logs \
  --resource-type VPC \
  --resource-ids vpc-xxxxx \
  --traffic-type ALL \
  --log-destination-type cloud-watch-logs \
  --log-group-name vpc-flow-logs \
  --deliver-logs-permission-arn arn:aws:iam::account:role/flow-logs-role

# Query for high-volume sources
aws logs start-query \
  --log-group-name vpc-flow-logs \
  --start-time $(date -d '-1 hour' +%s) \
  --end-time $(date +%s) \
  --query-string 'fields @timestamp, srcAddr, dstAddr, bytes
    | filter dstAddr != "10.0.0.0/8"
    | stats sum(bytes) as totalBytes by srcAddr
    | sort totalBytes desc
    | limit 20'
```

### CloudWatch Alarms

```bash
# NAT Gateway bytes alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "NAT-HighBytesOut" \
  --namespace AWS/NATGateway \
  --metric-name BytesOutToDestination \
  --dimensions Name=NatGatewayId,Value=nat-xxxxx \
  --statistic Sum \
  --period 3600 \
  --threshold 10737418240 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:region:account:alerts

# NAT Gateway packet alarm (unusual patterns)
aws cloudwatch put-metric-alarm \
  --alarm-name "NAT-HighPackets" \
  --namespace AWS/NATGateway \
  --metric-name PacketsOutToDestination \
  --dimensions Name=NatGatewayId,Value=nat-xxxxx \
  --statistic Sum \
  --period 300 \
  --threshold 10000000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:region:account:alerts

# Connection count (potential port scanning)
aws cloudwatch put-metric-alarm \
  --alarm-name "NAT-HighConnections" \
  --namespace AWS/NATGateway \
  --metric-name ConnectionEstablishedCount \
  --dimensions Name=NatGatewayId,Value=nat-xxxxx \
  --statistic Sum \
  --period 60 \
  --threshold 10000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 3 \
  --alarm-actions arn:aws:sns:region:account:alerts
```

### Cost Anomaly Detection

```bash
aws ce create-anomaly-subscription \
  --subscription-name "NAT-Costs" \
  --threshold-expression '{
    "Dimensions": {
      "Key": "SERVICE",
      "Values": ["Amazon Virtual Private Cloud"]
    }
  }' \
  --frequency DAILY \
  --monitor-arn-list arn:aws:ce::account:anomalymonitor/xxxxx \
  --subscribers '[{"Type": "SNS", "Address": "arn:aws:sns:region:account:cost-alerts"}]'
```

### GuardDuty

Detects suspicious outbound activity:

```bash
aws guardduty create-detector \
  --enable \
  --finding-publishing-frequency FIFTEEN_MINUTES
```

GuardDuty findings related to NAT:
- `Trojan:EC2/DNSDataExfiltration`
- `CryptoCurrency:EC2/BitcoinTool.B!DNS`
- `UnauthorizedAccess:EC2/TorRelay`

## Detection

```bash
# List NAT Gateways
aws ec2 describe-nat-gateways \
  --query 'NatGateways[*].[NatGatewayId,VpcId,State,SubnetId]' \
  --output table

# Check NAT Gateway metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/NATGateway \
  --metric-name BytesOutToDestination \
  --dimensions Name=NatGatewayId,Value=nat-xxxxx \
  --start-time $(date -d '-1 day' -u +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --period 3600 \
  --statistics Sum

# Find routes using NAT Gateway
aws ec2 describe-route-tables \
  --query 'RouteTables[*].Routes[?NatGatewayId!=`null`].[NatGatewayId,DestinationCidrBlock]' \
  --output table
```

## Architecture Patterns

### Cost-Optimised Egress

```
Private Subnet
    │
    ├── AWS Services → VPC Endpoints (no NAT cost)
    │       ├── S3 Gateway
    │       ├── DynamoDB Gateway
    │       └── Interface Endpoints
    │
    └── Internet → NAT Gateway (only when necessary)
```

### Secure Egress with Inspection

```
Private Subnet
    ↓
Network Firewall (inspect/filter)
    ↓
NAT Gateway
    ↓
Internet
```

### Multi-AZ Cost Consideration

```
# Single NAT in one AZ (cheaper, less resilient)
Private Subnet AZ-A ──→ NAT Gateway AZ-A ──→ Internet
Private Subnet AZ-B ──→ NAT Gateway AZ-A ──→ Internet
                        (cross-AZ cost)

# NAT per AZ (more expensive, resilient)
Private Subnet AZ-A ──→ NAT Gateway AZ-A ──→ Internet
Private Subnet AZ-B ──→ NAT Gateway AZ-B ──→ Internet
```

## Alternatives

| Alternative | Cost | Use Case |
|-------------|------|----------|
| **NAT Instance** | Lower (EC2 pricing) | Small workloads, more management |
| **VPC Endpoints** | Variable (some free) | AWS service access |
| **Egress-Only IGW** | Free | IPv6 only |
| **AWS PrivateLink** | Per-endpoint | SaaS/partner services |

## Security Checklist

- [ ] VPC Endpoints for all used AWS services
- [ ] VPC Flow Logs enabled
- [ ] CloudWatch alarms on NAT Gateway metrics
- [ ] GuardDuty enabled for threat detection
- [ ] Security groups restrict outbound traffic
- [ ] Network ACLs block known bad destinations
- [ ] Cost anomaly detection configured
- [ ] Regular review of flow logs for unusual patterns
- [ ] Network Firewall for sensitive workloads
- [ ] Billing alerts for VPC costs

## Related Resources

- [NAT Gateway](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html)
- [VPC Endpoints](https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints.html)
- [VPC Flow Logs](https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs.html)
- [Network Firewall](https://docs.aws.amazon.com/network-firewall/latest/developerguide/)
