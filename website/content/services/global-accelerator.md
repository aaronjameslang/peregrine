# Global Accelerator

**AWS Service Page**: https://aws.amazon.com/global-accelerator/

## Overview

AWS Global Accelerator provides static anycast IP addresses that route traffic to optimal AWS endpoints via the AWS global network. Accelerators are internet-accessible by default.

## How It Is Accessed

| Access Method | Description |
|---------------|-------------|
| **Static IPs** | Two static anycast IPv4 addresses per accelerator |
| **DNS name** | `xxxxxxxx.awsglobalaccelerator.com` |
| **Custom domain** | CNAME to accelerator DNS name |

Traffic flow: User → Nearest AWS Edge → AWS Global Network → Endpoint (ALB, NLB, EC2, EIP)

### Endpoint Types

- Application Load Balancers
- Network Load Balancers
- EC2 instances
- Elastic IP addresses

## Access Restriction Methods

### Client Affinity

```bash
# Configure client affinity for stateful applications
aws globalaccelerator update-listener \
  --listener-arn arn:aws:globalaccelerator::account:accelerator/xxx/listener/xxx \
  --client-affinity SOURCE_IP
```

### Endpoint Groups

Control traffic distribution:

```bash
aws globalaccelerator update-endpoint-group \
  --endpoint-group-arn arn:aws:globalaccelerator::account:accelerator/xxx/listener/xxx/endpoint-group/xxx \
  --traffic-dial-percentage 50
```

### Security Groups on Endpoints

For ALB/EC2 endpoints, restrict security groups:

```bash
# Allow only Global Accelerator IPs
# Note: Global Accelerator preserves client IP by default
aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp \
  --port 443 \
  --cidr 0.0.0.0/0  # Must allow all if preserving client IP
```

### Custom Routing Accelerators

For deterministic routing to specific endpoints:

```bash
aws globalaccelerator create-custom-routing-accelerator \
  --name my-custom-routing \
  --ip-address-type IPV4
```

### Client IP Preservation

When disabled, endpoints see Global Accelerator IP (simplifies security groups but loses client IP):

```bash
aws globalaccelerator update-endpoint-group \
  --endpoint-group-arn arn:aws:globalaccelerator::... \
  --endpoint-configurations '[{
    "EndpointId": "arn:aws:elasticloadbalancing:...",
    "Weight": 100,
    "ClientIPPreservationEnabled": false
  }]'
```

## EDoS Mitigation

### Cost Vectors

| Vector | Cost | Risk |
|--------|------|------|
| **Fixed hourly** | $0.025/hour per accelerator | Low (predictable) |
| **Data transfer** | $0.015-$0.035/GB (varies by region) | High |
| **Data transfer premium** | Additional to standard | High |

**Note**: Global Accelerator adds cost on top of endpoint costs.

### Shield Integration

```bash
# Shield Advanced for Global Accelerator
aws shield create-protection \
  --name "my-accelerator-protection" \
  --resource-arn arn:aws:globalaccelerator::account:accelerator/xxx
```

Benefits:
- DDoS protection at AWS edge
- Cost protection during attacks
- Health-based detection

### Flow Logs

```bash
aws globalaccelerator update-accelerator \
  --accelerator-arn arn:aws:globalaccelerator::account:accelerator/xxx \
  --flow-logs-enabled \
  --flow-logs-s3-bucket my-flow-logs-bucket \
  --flow-logs-s3-prefix global-accelerator/
```

### Health Checks

Configure aggressive health checks to quickly remove unhealthy endpoints:

```bash
aws globalaccelerator update-endpoint-group \
  --endpoint-group-arn arn:aws:globalaccelerator::... \
  --health-check-protocol HTTPS \
  --health-check-path /health \
  --health-check-interval-seconds 10 \
  --threshold-count 2
```

### Monitoring

```bash
# Data transfer alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "GlobalAccelerator-HighDataTransfer" \
  --namespace AWS/GlobalAccelerator \
  --metric-name ProcessedBytesIn \
  --dimensions Name=Accelerator,Value=xxx \
  --statistic Sum \
  --period 3600 \
  --threshold 10737418240 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:us-east-1:account:alerts

# New flow count alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "GlobalAccelerator-HighFlowCount" \
  --namespace AWS/GlobalAccelerator \
  --metric-name NewFlowCount \
  --dimensions Name=Accelerator,Value=xxx \
  --statistic Sum \
  --period 300 \
  --threshold 10000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:us-east-1:account:alerts
```

### WAF at ALB Layer

Since Global Accelerator doesn't support WAF directly, apply WAF at the ALB endpoint:

```bash
aws wafv2 associate-web-acl \
  --web-acl-arn arn:aws:wafv2:region:account:regional/webacl/name/id \
  --resource-arn arn:aws:elasticloadbalancing:region:account:loadbalancer/app/name/id
```

## Detection

```bash
# List all accelerators
aws globalaccelerator list-accelerators \
  --query 'Accelerators[*].[Name,AcceleratorArn,Status,IpSets[0].IpAddresses]' \
  --output table

# Check accelerator details
aws globalaccelerator describe-accelerator \
  --accelerator-arn arn:aws:globalaccelerator::account:accelerator/xxx

# List listeners and endpoint groups
aws globalaccelerator list-listeners \
  --accelerator-arn arn:aws:globalaccelerator::account:accelerator/xxx
```

## Architecture Patterns

### Multi-Region Active-Active

```
Internet
    ↓
Global Accelerator (static IPs)
    ├── Endpoint Group: eu-west-1 (50%)
    │       └── ALB → EC2/ECS
    └── Endpoint Group: us-east-1 (50%)
            └── ALB → EC2/ECS
```

### Multi-Region Active-Passive

```
Internet
    ↓
Global Accelerator
    ├── Endpoint Group: eu-west-1 (100%) - primary
    │       └── ALB
    └── Endpoint Group: us-east-1 (0%) - failover
            └── ALB
```

### Gaming/Real-Time

```
Internet
    ↓
Global Accelerator (UDP support)
    ↓
NLB (UDP listeners)
    ↓
Game Servers (EC2)
```

## Security Checklist

- [ ] Shield Advanced enabled for DDoS protection
- [ ] Flow logs enabled for traffic analysis
- [ ] Health checks configured appropriately
- [ ] WAF applied at ALB endpoints
- [ ] Endpoint security groups configured
- [ ] CloudWatch alarms for data transfer and flow counts
- [ ] Regular review of endpoint group configurations

## Comparison with CloudFront

| Feature | Global Accelerator | CloudFront |
|---------|-------------------|------------|
| **Use case** | TCP/UDP acceleration | HTTP/HTTPS caching |
| **Static IPs** | Yes | No |
| **Caching** | No | Yes |
| **WAF support** | Via endpoints | Direct |
| **Protocol** | TCP, UDP | HTTP, HTTPS, WebSocket |
| **Shield** | Yes | Yes |

## Related Resources

- [Global Accelerator Developer Guide](https://docs.aws.amazon.com/global-accelerator/latest/dg/)
- [Shield Advanced Integration](https://docs.aws.amazon.com/waf/latest/developerguide/ddos-protection-global-accelerator.html)
- [Flow Logs](https://docs.aws.amazon.com/global-accelerator/latest/dg/monitoring-global-accelerator.flow-logs.html)
