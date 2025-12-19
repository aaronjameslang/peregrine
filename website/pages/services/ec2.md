# EC2 (Elastic Compute Cloud)

**AWS Service Page**: https://aws.amazon.com/ec2/

## Overview

EC2 instances become internet-accessible when assigned a public IPv4 address or Elastic IP within a public subnet (one with an Internet Gateway route).

## How It Is Accessed

| Access Method | Description |
|---------------|-------------|
| **Public IPv4** | Automatically assigned (if subnet configured) or via Elastic IP |
| **Public IPv6** | If VPC and subnet have IPv6 CIDR blocks |
| **Elastic IP** | Static public IPv4 address attached to instance or ENI |

Traffic flows: Internet → Internet Gateway → Route Table → Subnet → Security Group → NACL → Instance

## Access Restriction Methods

### Security Groups (Stateful)

```
# Restrict SSH to specific IP
aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp \
  --port 22 \
  --cidr 203.0.113.50/32
```

Best practices:
- Never use `0.0.0.0/0` for management ports (22, 3389)
- Use prefix lists for known IP ranges
- Reference other security groups rather than CIDR blocks where possible

### Network ACLs (Stateless)

- Subnet-level filtering
- Explicit allow/deny rules with priority ordering
- Useful for blocking known malicious IP ranges

### Remove Public Access Entirely

- Use Systems Manager Session Manager for shell access (no inbound ports required)
- Place instances in private subnets behind a load balancer
- Use VPN or AWS Client VPN for administrative access

### Instance Metadata Service (IMDS)

```bash
# Require IMDSv2 (token-based) to prevent SSRF attacks
aws ec2 modify-instance-metadata-options \
  --instance-id i-xxxxx \
  --http-tokens required \
  --http-endpoint enabled
```

## EDoS Mitigation

### Cost Vectors

| Vector | Risk | Mitigation |
|--------|------|------------|
| **Data transfer out** | High volume responses | CloudFront caching, transfer limits |
| **Compromised instance** | Crypto mining, spam | GuardDuty, instance monitoring |
| **Bandwidth saturation** | Legitimate traffic blocked | Auto Scaling with caps |

### Protective Measures

1. **Instance Limits**
   - Set appropriate service quotas for instance types
   - Use Savings Plans/Reserved Instances for predictable baseline

2. **Auto Scaling Boundaries**
   ```
   MinSize: 1
   MaxSize: 5  # Cap to prevent runaway scaling
   ```

3. **Network Monitoring**
   - Enable VPC Flow Logs
   - Set CloudWatch alarms on NetworkIn/NetworkOut metrics
   - Use Traffic Mirroring for deep packet inspection

4. **AWS Shield**
   - Shield Standard: Automatic protection against common DDoS
   - Shield Advanced: Enhanced protection with cost protection guarantee

### Billing Alerts

```bash
# Create billing alarm for EC2 data transfer
aws cloudwatch put-metric-alarm \
  --alarm-name "EC2-DataTransfer-High" \
  --metric-name EstimatedCharges \
  --namespace AWS/Billing \
  --statistic Maximum \
  --period 21600 \
  --threshold 100 \
  --comparison-operator GreaterThanThreshold \
  --dimensions Name=ServiceName,Value=AmazonEC2 \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:us-east-1:xxx:billing-alerts
```

## Detection

### Indicators of Compromise

- Unusual outbound traffic patterns
- High CPU utilisation without corresponding application load
- Connections to known malicious IPs
- Unexpected security group modifications

### Monitoring Commands

```bash
# List instances with public IPs
aws ec2 describe-instances \
  --query 'Reservations[].Instances[?PublicIpAddress!=`null`].[InstanceId,PublicIpAddress,State.Name]' \
  --output table

# Find overly permissive security groups
aws ec2 describe-security-groups \
  --query 'SecurityGroups[?IpPermissions[?IpRanges[?CidrIp==`0.0.0.0/0`]]].[GroupId,GroupName]' \
  --output table
```

## Related Resources

- [VPC Security Groups](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html)
- [Systems Manager Session Manager](https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager.html)
- [AWS Shield](https://docs.aws.amazon.com/waf/latest/developerguide/shield-chapter.html)
