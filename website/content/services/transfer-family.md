# AWS Transfer Family

**AWS Service Page**: https://aws.amazon.com/aws-transfer-family/

## Overview

AWS Transfer Family provides fully managed file transfer services supporting SFTP, FTPS, FTP, and AS2 protocols. Server endpoints are internet-accessible by default, exposing them to brute-force and EDoS attacks.

## How It Is Accessed

| Protocol | Port | Encryption | Use Case |
|----------|------|------------|----------|
| **SFTP** | 22 | SSH | Secure file transfer |
| **FTPS** | 21 (control), passive range | TLS | Legacy systems requiring FTP/TLS |
| **FTP** | 21 (control), passive range | None | Legacy only (not recommended) |
| **AS2** | 5080 | S/MIME | B2B EDI |

Endpoint types:
- **Public**: `s-xxxxx.server.transfer.region.amazonaws.com`
- **VPC**: Internal access via VPC endpoint
- **VPC_ENDPOINT**: Hybrid (internet + VPC)

```bash
# Get server endpoint
aws transfer describe-server \
  --server-id s-xxxxx \
  --query 'Server.Endpoint'
```

## Access Restriction Methods

### VPC-Only Endpoint

```bash
# Create VPC endpoint for Transfer
aws transfer create-server \
  --endpoint-type VPC \
  --endpoint-details '{
    "VpcId": "vpc-xxxxx",
    "SubnetIds": ["subnet-xxxxx", "subnet-yyyyy"],
    "SecurityGroupIds": ["sg-xxxxx"]
  }' \
  --protocols SFTP \
  --identity-provider-type SERVICE_MANAGED
```

### Security Groups (VPC Endpoints)

```bash
# Restrict to known partner IPs
aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp \
  --port 22 \
  --cidr 203.0.113.0/24
```

### IP Allow Lists (Public Endpoints)

Using Network Load Balancer with Transfer Family:

```bash
# Create custom hostname with NLB
aws transfer update-server \
  --server-id s-xxxxx \
  --endpoint-details '{
    "AddressAllocationIds": ["eipalloc-xxxxx"]
  }'
```

### Custom Identity Providers

```python
# Lambda-based authentication with IP validation
def lambda_handler(event, context):
    username = event['username']
    password = event['password']
    source_ip = event['sourceIp']

    # Validate IP
    allowed_ips = ['203.0.113.0/24']
    if not ip_in_range(source_ip, allowed_ips):
        return {}  # Empty response = authentication failure

    # Validate credentials
    if not validate_user(username, password):
        return {}

    return {
        'Role': 'arn:aws:iam::account:role/transfer-user',
        'HomeDirectoryType': 'LOGICAL',
        'HomeDirectoryDetails': json.dumps([
            {'Entry': '/', 'Target': f'/bucket/{username}'}
        ])
    }
```

```bash
aws transfer create-server \
  --endpoint-type PUBLIC \
  --protocols SFTP \
  --identity-provider-type AWS_LAMBDA \
  --identity-provider-details '{
    "Function": "arn:aws:lambda:region:account:function:transfer-auth"
  }'
```

### SSH Key Authentication

```bash
# Add SSH key for user
aws transfer import-ssh-public-key \
  --server-id s-xxxxx \
  --user-name myuser \
  --ssh-public-key-body "ssh-rsa AAAAB3..."
```

### Posix Profile (Logical Directories)

Restrict users to specific S3 paths:

```bash
aws transfer create-user \
  --server-id s-xxxxx \
  --user-name partner1 \
  --role arn:aws:iam::account:role/transfer-role \
  --home-directory-type LOGICAL \
  --home-directory-mappings '[
    {"Entry": "/", "Target": "/mybucket/partners/partner1"},
    {"Entry": "/shared", "Target": "/mybucket/shared", "Type": "FILE"}
  ]'
```

## EDoS Mitigation

### Cost Vectors

| Vector | Cost | Risk |
|--------|------|------|
| **Endpoint hours** | $0.30/hour (SFTP) | Medium (fixed) |
| **Data uploaded** | $0.04/GB | High |
| **Data downloaded** | $0.04/GB | High |
| **Protocol conversions** | Included | Low |

**Note**: Unlike many services, Transfer Family has a significant hourly cost regardless of usage (~$219/month per endpoint).

### Authentication Throttling

In custom identity provider:

```python
from collections import defaultdict
import time

# Simple rate limiter
login_attempts = defaultdict(list)
MAX_ATTEMPTS = 5
WINDOW_SECONDS = 300

def lambda_handler(event, context):
    username = event['username']
    source_ip = event['sourceIp']
    current_time = time.time()

    key = f"{username}:{source_ip}"

    # Clean old attempts
    login_attempts[key] = [
        t for t in login_attempts[key]
        if current_time - t < WINDOW_SECONDS
    ]

    if len(login_attempts[key]) >= MAX_ATTEMPTS:
        # Log suspicious activity
        print(f"Rate limit exceeded: {key}")
        return {}

    login_attempts[key].append(current_time)

    # Continue with authentication...
```

### File Size Limits

Use S3 bucket policies or Lambda-based workflow:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::transfer-bucket/*",
      "Condition": {
        "NumericGreaterThan": {
          "s3:content-length": 104857600
        }
      }
    }
  ]
}
```

### Managed Workflows

Post-upload processing and validation:

```bash
aws transfer create-workflow \
  --description "Validate uploads" \
  --steps '[
    {
      "Type": "CUSTOM",
      "CustomStepDetails": {
        "Name": "ValidateFile",
        "Target": "arn:aws:lambda:region:account:function:validate-upload",
        "TimeoutSeconds": 60
      }
    },
    {
      "Type": "TAG",
      "TagStepDetails": {
        "Name": "TagProcessed",
        "Tags": [{"Key": "validated", "Value": "true"}]
      }
    }
  ]' \
  --on-exception-steps '[
    {
      "Type": "DELETE",
      "DeleteStepDetails": {
        "Name": "DeleteInvalid"
      }
    }
  ]'
```

### Monitoring

```bash
# High data transfer alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "Transfer-HighDataTransfer" \
  --namespace AWS/Transfer \
  --metric-name BytesIn \
  --dimensions Name=ServerId,Value=s-xxxxx \
  --statistic Sum \
  --period 3600 \
  --threshold 10737418240 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:region:account:alerts

# Failed authentication alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "Transfer-AuthFailures" \
  --namespace AWS/Transfer \
  --metric-name FilesIn \
  --dimensions Name=ServerId,Value=s-xxxxx \
  --statistic Sum \
  --period 300 \
  --threshold 0 \
  --comparison-operator LessThanOrEqualToThreshold \
  --treat-missing-data notBreaching \
  --evaluation-periods 6 \
  --alarm-actions arn:aws:sns:region:account:alerts
```

### CloudWatch Logs

```bash
aws transfer update-server \
  --server-id s-xxxxx \
  --structured-log-destinations \
    arn:aws:logs:region:account:log-group:/aws/transfer/s-xxxxx
```

## Detection

```bash
# List servers
aws transfer list-servers \
  --query 'Servers[*].[ServerId,EndpointType,Protocols,State]' \
  --output table

# Find public servers
aws transfer list-servers \
  --query 'Servers[?EndpointType==`PUBLIC`].[ServerId,Protocols]' \
  --output table

# List users for a server
aws transfer list-users \
  --server-id s-xxxxx \
  --query 'Users[*].[UserName,HomeDirectoryType]' \
  --output table
```

## Architecture Patterns

### Secure Partner Exchange

```
Partner
    ↓
Fixed IP (Elastic IP)
    ↓
Security Group (partner IP allowlist)
    ↓
Transfer Family (VPC endpoint)
    ↓
Managed Workflow (validation)
    ↓
S3 (partner-specific prefix)
```

### Internal File Transfer

```
On-Premises
    ↓
Direct Connect / VPN
    ↓
VPC
    ↓
Transfer Family (VPC endpoint)
    ↓
S3 / EFS
```

### B2B EDI

```
Trading Partner
    ↓
AS2 Endpoint
    ↓
Transfer Family
    ↓
S3 (EDI messages)
    ↓
EventBridge → Lambda (EDI processing)
```

## Security Checklist

- [ ] VPC endpoint used (not public) where possible
- [ ] Security groups restrict to known partner IPs
- [ ] SSH key authentication (not password) for SFTP
- [ ] Custom identity provider with rate limiting
- [ ] Logical home directories isolate users
- [ ] Managed workflows validate uploads
- [ ] Structured logging enabled
- [ ] CloudWatch alarms for transfers and failures
- [ ] IAM roles use least privilege
- [ ] FTP protocol disabled (use SFTP or FTPS)
- [ ] S3 bucket versioning enabled
- [ ] Lifecycle policies for transferred files

## Related Resources

- [Transfer Family Security](https://docs.aws.amazon.com/transfer/latest/userguide/security.html)
- [Custom Identity Providers](https://docs.aws.amazon.com/transfer/latest/userguide/custom-identity-provider-users.html)
- [Managed Workflows](https://docs.aws.amazon.com/transfer/latest/userguide/transfer-workflows.html)
