# AWS IoT Core

**AWS Service Page**: https://aws.amazon.com/iot-core/

## Overview

AWS IoT Core provides managed connectivity for IoT devices. Device endpoints are internet-accessible by design, requiring careful security configuration to prevent unauthorised access and potential EDoS attacks.

## How It Is Accessed

| Endpoint Type | URL Pattern |
|---------------|-------------|
| **Data endpoint** | `xxxxxx-ats.iot.region.amazonaws.com` |
| **Credential provider** | `xxxxxx.credentials.iot.region.amazonaws.com` |
| **Jobs endpoint** | `xxxxxx.jobs.iot.region.amazonaws.com` |
| **Custom domain** | User-configured with ACM certificate |

### Protocols

| Protocol | Port | Use Case |
|----------|------|----------|
| MQTT | 8883 | Primary IoT messaging |
| MQTT over WebSocket | 443 | Browser/firewall-restricted |
| HTTPS | 443 | REST API, shadows |
| LoRaWAN | N/A | Low-power wide-area |

```bash
# Get your account's IoT endpoint
aws iot describe-endpoint --endpoint-type iot:Data-ATS
```

## Access Restriction Methods

### X.509 Certificate Authentication

```bash
# Create certificate
aws iot create-keys-and-certificate \
  --set-as-active \
  --certificate-pem-outfile cert.pem \
  --private-key-outfile private.key \
  --public-key-outfile public.key

# Attach policy to certificate
aws iot attach-policy \
  --policy-name my-iot-policy \
  --target arn:aws:iot:region:account:cert/xxxxx

# Attach certificate to thing
aws iot attach-thing-principal \
  --thing-name my-device \
  --principal arn:aws:iot:region:account:cert/xxxxx
```

### IoT Policies (Least Privilege)

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "iot:Connect",
      "Resource": "arn:aws:iot:region:account:client/${iot:ClientId}",
      "Condition": {
        "Bool": {
          "iot:Connection.Thing.IsAttached": "true"
        }
      }
    },
    {
      "Effect": "Allow",
      "Action": "iot:Publish",
      "Resource": "arn:aws:iot:region:account:topic/devices/${iot:Connection.Thing.ThingName}/telemetry"
    },
    {
      "Effect": "Allow",
      "Action": "iot:Subscribe",
      "Resource": "arn:aws:iot:region:account:topicfilter/devices/${iot:Connection.Thing.ThingName}/commands"
    },
    {
      "Effect": "Allow",
      "Action": "iot:Receive",
      "Resource": "arn:aws:iot:region:account:topic/devices/${iot:Connection.Thing.ThingName}/commands"
    }
  ]
}
```

### Custom Authorizers

For token-based authentication:

```python
# Lambda custom authorizer
def lambda_handler(event, context):
    token = event['token']

    # Validate token
    if not validate_token(token):
        return {
            'isAuthenticated': False,
            'disconnectAfterInSeconds': 0
        }

    return {
        'isAuthenticated': True,
        'principalId': extract_device_id(token),
        'disconnectAfterInSeconds': 3600,
        'refreshAfterInSeconds': 300,
        'policyDocuments': [{
            "Version": "2012-10-17",
            "Statement": [{
                "Effect": "Allow",
                "Action": ["iot:Connect", "iot:Publish"],
                "Resource": "*"
            }]
        }]
    }
```

```bash
aws iot create-authorizer \
  --authorizer-name my-authorizer \
  --authorizer-function-arn arn:aws:lambda:region:account:function:iot-auth \
  --signing-disabled \
  --status ACTIVE
```

### Fleet Provisioning

Secure onboarding at scale:

```bash
# Create provisioning template
aws iot create-provisioning-template \
  --template-name my-template \
  --template-body file://template.json \
  --provisioning-role-arn arn:aws:iam::account:role/iot-provisioning \
  --pre-provisioning-hook '{
    "targetArn": "arn:aws:lambda:region:account:function:validate-device"
  }' \
  --enabled
```

### VPC Endpoints (Private Access)

```bash
# Create VPC endpoint for IoT data
aws ec2 create-vpc-endpoint \
  --vpc-id vpc-xxxxx \
  --service-name com.amazonaws.region.iot.data \
  --vpc-endpoint-type Interface \
  --subnet-ids subnet-xxxxx \
  --security-group-ids sg-xxxxx
```

## EDoS Mitigation

### Cost Vectors

| Vector | Cost | Risk |
|--------|------|------|
| **Connectivity minutes** | $0.08/million | Medium |
| **Messages** | $1.00/million (first billion) | High |
| **Rules triggered** | $0.15/million | Medium |
| **Rules actions** | Variable | High |
| **Device Shadow** | $1.25/million operations | Medium |

**Critical**: 1 billion messages = $1,000. Compromised devices can generate enormous message volumes.

### Connection Throttling

```bash
# Set message broker throttling
aws iot update-account-audit-configuration \
  --audit-check-configurations '{
    "IOT_POLICY_OVERLY_PERMISSIVE_CHECK": {"enabled": true}
  }'
```

IoT Core limits (soft limits, can request increase):
- Connections per second: 500
- Inbound publish requests: 20,000/second
- Outbound publish requests: 20,000/second

### Device Defender

```bash
# Create security profile
aws iot create-security-profile \
  --security-profile-name anomaly-detection \
  --behaviors '[
    {
      "name": "message-volume",
      "metric": {"name": "aws:all-bytes-out"},
      "criteria": {
        "comparisonOperator": "greater-than",
        "value": {"count": 1000000},
        "durationSeconds": 300,
        "consecutiveDatapointsToAlarm": 3,
        "consecutiveDatapointsToClear": 3
      }
    },
    {
      "name": "message-rate",
      "metric": {"name": "aws:num-messages-sent"},
      "criteria": {
        "comparisonOperator": "greater-than",
        "value": {"count": 1000},
        "durationSeconds": 300
      }
    }
  ]' \
  --alert-targets '{
    "SNS": {
      "alertTargetArn": "arn:aws:sns:region:account:iot-alerts",
      "roleArn": "arn:aws:iam::account:role/iot-defender"
    }
  }'

# Attach to all things
aws iot attach-security-profile \
  --security-profile-name anomaly-detection \
  --security-profile-target-arn arn:aws:iot:region:account:all/things
```

### Certificate Revocation

```bash
# Revoke compromised certificate
aws iot update-certificate \
  --certificate-id xxxxx \
  --new-status REVOKED

# Delete thing attachment
aws iot detach-thing-principal \
  --thing-name compromised-device \
  --principal arn:aws:iot:region:account:cert/xxxxx
```

### Monitoring

```bash
# Message publish alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "IoT-HighMessageVolume" \
  --namespace AWS/IoT \
  --metric-name PublishIn.Success \
  --statistic Sum \
  --period 300 \
  --threshold 100000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:region:account:alerts

# Connect failures (potential attack indicator)
aws cloudwatch put-metric-alarm \
  --alarm-name "IoT-HighConnectFailures" \
  --namespace AWS/IoT \
  --metric-name Connect.AuthError \
  --statistic Sum \
  --period 60 \
  --threshold 100 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:region:account:alerts
```

### Logging

```bash
aws iot set-v2-logging-options \
  --role-arn arn:aws:iam::account:role/iot-logging \
  --default-log-level INFO

# Enable logging for specific targets
aws iot set-v2-logging-level \
  --log-level DEBUG \
  --log-target targetType=THING_GROUP,targetName=production-devices
```

## Detection

```bash
# List things with overly permissive policies
aws iot list-attached-policies \
  --target arn:aws:iot:region:account:cert/xxxxx

# Audit IoT configuration
aws iot start-on-demand-audit-task \
  --target-check-names IOT_POLICY_OVERLY_PERMISSIVE_CHECK \
    DEVICE_CERTIFICATE_EXPIRING_CHECK \
    REVOKED_DEVICE_CERTIFICATE_STILL_ACTIVE_CHECK

# List active certificates
aws iot list-certificates \
  --query 'certificates[?status==`ACTIVE`].[certificateId,creationDate]'
```

## Architecture Patterns

### Secure Device Fleet

```
IoT Device
    ↓
TLS 1.2+ (X.509 certificate)
    ↓
IoT Core (policy enforcement)
    ↓
IoT Rules (message routing)
    ↓
Lambda / Kinesis / S3
```

### Zero Trust Device Access

```
Device
    ↓
Fleet Provisioning (pre-validation Lambda)
    ↓
X.509 Certificate (per-device)
    ↓
IoT Policy (thing-name scoped)
    ↓
Device Defender (anomaly detection)
```

### Private IoT (No Internet)

```
Device (on-premises)
    ↓
AWS Outposts / Greengrass
    ↓
VPC (Transit Gateway / Direct Connect)
    ↓
IoT VPC Endpoint
    ↓
IoT Core (private)
```

## Security Checklist

- [ ] Unique X.509 certificate per device
- [ ] IoT policies use least privilege with thing name variables
- [ ] Pre-provisioning hook validates device identity
- [ ] Device Defender security profiles active
- [ ] Certificate rotation procedure in place
- [ ] Revocation process documented and tested
- [ ] CloudWatch alarms for unusual patterns
- [ ] Logging enabled (ERROR minimum, DEBUG for troubleshooting)
- [ ] Audit checks scheduled regularly
- [ ] Custom authorizers use token signing/validation

## Related Resources

- [IoT Security Best Practices](https://docs.aws.amazon.com/iot/latest/developerguide/security-best-practices.html)
- [Device Defender](https://docs.aws.amazon.com/iot/latest/developerguide/device-defender.html)
- [IoT Policies](https://docs.aws.amazon.com/iot/latest/developerguide/iot-policies.html)
