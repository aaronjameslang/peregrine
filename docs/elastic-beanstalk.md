# AWS Elastic Beanstalk

**AWS Service Page**: https://aws.amazon.com/elasticbeanstalk/

## Overview

Elastic Beanstalk is a PaaS that automatically provisions and manages infrastructure including EC2, load balancers, and auto-scaling. Environments are internet-accessible by default via load balancer endpoints.

## How It Is Accessed

| Environment Type | Access Method |
|-----------------|---------------|
| **Load-balanced** | `env-name.region.elasticbeanstalk.com` (ALB/NLB DNS) |
| **Single instance** | EC2 public IP or Elastic IP |
| **Worker** | No direct access (SQS-driven) |

The default `elasticbeanstalk.com` subdomain resolves to the environment's load balancer.

## Access Restriction Methods

### Security Groups

```bash
# Modify load balancer security group
aws elasticbeanstalk update-environment \
  --environment-name my-env \
  --option-settings '[
    {
      "Namespace": "aws:elb:loadbalancer",
      "OptionName": "SecurityGroups",
      "Value": "sg-xxxxx"
    }
  ]'
```

Create restrictive security group:

```bash
aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp \
  --port 443 \
  --cidr 203.0.113.0/24
```

### VPC Configuration

```bash
# Deploy in private subnets with ALB in public
aws elasticbeanstalk update-environment \
  --environment-name my-env \
  --option-settings '[
    {
      "Namespace": "aws:ec2:vpc",
      "OptionName": "VPCId",
      "Value": "vpc-xxxxx"
    },
    {
      "Namespace": "aws:ec2:vpc",
      "OptionName": "Subnets",
      "Value": "subnet-private-1,subnet-private-2"
    },
    {
      "Namespace": "aws:ec2:vpc",
      "OptionName": "ELBSubnets",
      "Value": "subnet-public-1,subnet-public-2"
    },
    {
      "Namespace": "aws:ec2:vpc",
      "OptionName": "AssociatePublicIpAddress",
      "Value": "false"
    }
  ]'
```

### Internal Load Balancer

For internal-only access:

```bash
aws elasticbeanstalk update-environment \
  --environment-name my-env \
  --option-settings '[
    {
      "Namespace": "aws:ec2:vpc",
      "OptionName": "ELBScheme",
      "Value": "internal"
    }
  ]'
```

### ALB with WAF

```bash
# Get ALB ARN
alb_arn=$(aws elasticbeanstalk describe-environment-resources \
  --environment-name my-env \
  --query 'EnvironmentResources.LoadBalancers[0].Name' \
  --output text)

# Associate WAF
aws wafv2 associate-web-acl \
  --web-acl-arn arn:aws:wafv2:region:account:regional/webacl/name/id \
  --resource-arn "$alb_arn"
```

### HTTPS Only

```bash
aws elasticbeanstalk update-environment \
  --environment-name my-env \
  --option-settings '[
    {
      "Namespace": "aws:elb:listener:443",
      "OptionName": "ListenerProtocol",
      "Value": "HTTPS"
    },
    {
      "Namespace": "aws:elb:listener:443",
      "OptionName": "SSLCertificateId",
      "Value": "arn:aws:acm:region:account:certificate/xxxxx"
    },
    {
      "Namespace": "aws:elb:listener:80",
      "OptionName": "ListenerEnabled",
      "Value": "false"
    }
  ]'
```

### Instance Metadata Service

```bash
# Require IMDSv2
aws elasticbeanstalk update-environment \
  --environment-name my-env \
  --option-settings '[
    {
      "Namespace": "aws:autoscaling:launchconfiguration",
      "OptionName": "DisableIMDSv1",
      "Value": "true"
    }
  ]'
```

## EDoS Mitigation

### Cost Vectors

| Vector | Component | Risk |
|--------|-----------|------|
| **EC2 instances** | Auto-scaling | High if uncapped |
| **Load balancer** | LCU hours | Medium |
| **Data transfer** | Outbound | High |
| **EBS storage** | Per instance | Medium |

### Auto Scaling Limits

```bash
aws elasticbeanstalk update-environment \
  --environment-name my-env \
  --option-settings '[
    {
      "Namespace": "aws:autoscaling:asg",
      "OptionName": "MinSize",
      "Value": "1"
    },
    {
      "Namespace": "aws:autoscaling:asg",
      "OptionName": "MaxSize",
      "Value": "4"
    },
    {
      "Namespace": "aws:autoscaling:trigger",
      "OptionName": "MeasureName",
      "Value": "CPUUtilization"
    },
    {
      "Namespace": "aws:autoscaling:trigger",
      "OptionName": "UpperThreshold",
      "Value": "70"
    },
    {
      "Namespace": "aws:autoscaling:trigger",
      "OptionName": "LowerThreshold",
      "Value": "30"
    }
  ]'
```

### Request Throttling

In application or via ALB:

```python
# Flask example with rate limiting
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

limiter = Limiter(
    app,
    key_func=get_remote_address,
    default_limits=["100 per minute"]
)

@app.route("/api/resource")
@limiter.limit("10 per second")
def resource():
    return "OK"
```

### Health Check Protection

Prevent health check abuse:

```bash
aws elasticbeanstalk update-environment \
  --environment-name my-env \
  --option-settings '[
    {
      "Namespace": "aws:elasticbeanstalk:application",
      "OptionName": "Application Healthcheck URL",
      "Value": "/health?token=secret"
    }
  ]'
```

### Enhanced Monitoring

```bash
aws elasticbeanstalk update-environment \
  --environment-name my-env \
  --option-settings '[
    {
      "Namespace": "aws:elasticbeanstalk:healthreporting:system",
      "OptionName": "SystemType",
      "Value": "enhanced"
    }
  ]'
```

### CloudWatch Alarms

```bash
# Request count alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "Beanstalk-HighRequests" \
  --namespace AWS/ELB \
  --metric-name RequestCount \
  --dimensions Name=LoadBalancerName,Value=awseb-xxxxx \
  --statistic Sum \
  --period 300 \
  --threshold 50000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:region:account:alerts

# Instance count alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "Beanstalk-InstanceCount" \
  --namespace AWS/AutoScaling \
  --metric-name GroupDesiredCapacity \
  --dimensions Name=AutoScalingGroupName,Value=awseb-xxxxx \
  --statistic Average \
  --period 60 \
  --threshold 3 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 3 \
  --alarm-actions arn:aws:sns:region:account:alerts
```

## Detection

```bash
# List environments
aws elasticbeanstalk describe-environments \
  --query 'Environments[*].[EnvironmentName,CNAME,Status,Tier.Name]' \
  --output table

# Check security group configuration
aws elasticbeanstalk describe-configuration-settings \
  --application-name my-app \
  --environment-name my-env \
  --query 'ConfigurationSettings[0].OptionSettings[?Namespace==`aws:elb:loadbalancer` && OptionName==`SecurityGroups`]'

# Find environments with public instances
aws elasticbeanstalk describe-configuration-settings \
  --application-name my-app \
  --environment-name my-env \
  --query 'ConfigurationSettings[0].OptionSettings[?OptionName==`AssociatePublicIpAddress`]'
```

## Architecture Patterns

### Web Application

```
Internet
    ↓
Route 53 (custom domain)
    ↓
WAF
    ↓
ALB (public subnets)
    ↓
EC2 instances (private subnets)
    ↓
RDS (private subnets)
```

### Internal Application

```
Corporate Network
    ↓
VPN / Direct Connect
    ↓
Internal ALB
    ↓
Elastic Beanstalk Environment
```

### Worker Processing

```
SQS Queue
    ↓
Worker Environment (no load balancer)
    ↓
Process messages
    ↓
Results to S3 / DynamoDB
```

## Security Checklist

- [ ] Instances in private subnets
- [ ] ALB in public subnets only
- [ ] WAF attached to ALB
- [ ] HTTPS only (HTTP disabled)
- [ ] Security groups restrict access
- [ ] Auto-scaling max size capped
- [ ] IMDSv2 required
- [ ] Enhanced health reporting enabled
- [ ] CloudWatch alarms configured
- [ ] Application-level rate limiting
- [ ] Environment variables use secrets

## Related Resources

- [Elastic Beanstalk Security](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/security.html)
- [VPC Configuration](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/vpc.html)
- [Load Balancer Configuration](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/using-features.managing.elb.html)
