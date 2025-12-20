# Elastic Load Balancing (ALB, NLB, CLB)

**AWS Service Page**: https://aws.amazon.com/elasticloadbalancing/

## Overview

Elastic Load Balancers distribute incoming traffic across multiple targets. Internet-facing load balancers are assigned public IP addresses and DNS names accessible from the internet.

## Types and Access Methods

| Type | Layer | Protocol | Public Access |
|------|-------|----------|---------------|
| **Application Load Balancer (ALB)** | 7 | HTTP/HTTPS/gRPC | Via DNS name (dynamic IPs) |
| **Network Load Balancer (NLB)** | 4 | TCP/UDP/TLS | Static IPs per AZ or Elastic IPs |
| **Classic Load Balancer (CLB)** | 4/7 | HTTP/HTTPS/TCP/SSL | Via DNS name (legacy) |
| **Gateway Load Balancer (GWLB)** | 3 | IP | Typically internal only |

Traffic flow: Internet → Load Balancer DNS → Load Balancer nodes → Security Group (ALB/CLB) → Target Group → Targets

## Access Restriction Methods

### Security Groups (ALB and CLB only)

```bash
# Restrict ALB to CloudFront only using AWS-managed prefix list
aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp \
  --port 443 \
  --source-prefix-list-id pl-3b927c52  # CloudFront prefix list
```

**Note**: NLB does not use security groups; traffic passes directly to targets.

### WAF Integration (ALB only)

```bash
# Associate WAF WebACL with ALB
aws wafv2 associate-web-acl \
  --web-acl-arn arn:aws:wafv2:region:account:regional/webacl/name/id \
  --resource-arn arn:aws:elasticloadbalancing:region:account:loadbalancer/app/name/id
```

WAF capabilities:
- Rate limiting per IP
- Geo-blocking
- Bot control
- SQL injection / XSS protection
- Custom rules

### Listener Rules

```bash
# Block specific paths
aws elbv2 create-rule \
  --listener-arn arn:aws:elasticloadbalancing:... \
  --conditions '[{"Field":"path-pattern","Values":["/admin/*"]}]' \
  --actions '[{"Type":"fixed-response","FixedResponseConfig":{"StatusCode":"403"}}]' \
  --priority 10
```

### Authentication (ALB)

- OIDC authentication for corporate identity providers
- Amazon Cognito integration for user pools

```bash
# Add Cognito authentication action
aws elbv2 modify-listener \
  --listener-arn arn:aws:elasticloadbalancing:... \
  --default-actions '[{
    "Type": "authenticate-cognito",
    "AuthenticateCognitoConfig": {
      "UserPoolArn": "arn:aws:cognito-idp:...",
      "UserPoolClientId": "xxx",
      "UserPoolDomain": "xxx"
    },
    "Order": 1
  }, {
    "Type": "forward",
    "TargetGroupArn": "arn:aws:elasticloadbalancing:...",
    "Order": 2
  }]'
```

### Private Load Balancers

For internal traffic only:
- Create load balancer with `--scheme internal`
- Use VPC endpoints for AWS service access
- Access via VPN, Direct Connect, or peered VPCs

## EDoS Mitigation

### Cost Vectors

| Vector | ALB | NLB | Mitigation |
|--------|-----|-----|------------|
| **LCU hours** | Yes (capacity-based) | No | WAF rate limiting |
| **NLCU hours** | No | Yes (capacity-based) | Target group health |
| **Data processing** | Yes | Yes | Caching at CloudFront |
| **New connections** | Yes | Yes | Connection limits |

### Protective Measures

1. **WAF Rate Limiting (ALB)**
   ```json
   {
     "Name": "RateLimit",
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
       "MetricName": "RateLimitRule"
     }
   }
   ```

2. **CloudFront in Front of ALB**
   - Absorbs traffic at edge
   - Caching reduces origin requests
   - Shield protection at edge
   - Restrict ALB security group to CloudFront IPs only

3. **Target Group Health**
   - Configure appropriate health check thresholds
   - Use target group deregistration delay wisely

4. **NLB Client IP Preservation**
   - When disabled, targets see NLB IP (simpler security groups)
   - When enabled, targets must handle all source IPs

### Monitoring

```bash
# ALB request count alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "ALB-HighRequestCount" \
  --namespace AWS/ApplicationELB \
  --metric-name RequestCount \
  --dimensions Name=LoadBalancer,Value=app/my-alb/xxxxx \
  --statistic Sum \
  --period 300 \
  --threshold 100000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:region:account:alerts

# List internet-facing load balancers
aws elbv2 describe-load-balancers \
  --query 'LoadBalancers[?Scheme==`internet-facing`].[LoadBalancerName,DNSName,Type]' \
  --output table
```

## Architecture Patterns

### Defence in Depth

```
Internet
    ↓
CloudFront (Shield + Caching)
    ↓
WAF (Rate limiting + Rules)
    ↓
ALB (Listener rules + Auth)
    ↓
Target Group
    ↓
Targets (in private subnets)
```

### Zero Trust Access

- Use ALB authentication for all requests
- Combine with VPC Lattice for service-to-service auth
- mTLS for internal traffic

## Related Resources

- [ALB Access Logs](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-access-logs.html)
- [WAF Integration](https://docs.aws.amazon.com/waf/latest/developerguide/waf-chapter.html)
- [Shield Advanced for ELB](https://docs.aws.amazon.com/waf/latest/developerguide/ddos-protections.html)
