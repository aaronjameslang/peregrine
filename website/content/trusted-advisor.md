# AWS Trusted Advisor

**AWS Service Page**: [aws.amazon.com/premiumsupport/technology/trusted-advisor](https://aws.amazon.com/premiumsupport/technology/trusted-advisor/)

## Overview

AWS Trusted Advisor is an automated service that inspects your AWS environment and provides recommendations across five categories: cost optimisation, performance, security, fault tolerance, and service limits. Many of its checks are directly relevant to EDoS protection and perimeter security.

## Relevance to EDoS Protection

Trusted Advisor identifies security misconfigurations and exposed resources that could be exploited in an EDoS attack. It can detect:

- **Open security groups** allowing unrestricted access
- **Public S3 buckets** that could serve attacker-controlled content
- **Exposed access keys** that could be used to generate costs
- **Missing MFA** on root accounts
- **Service limit warnings** before you hit capacity

## Access Tiers

| Feature | Basic/Developer | Business | Enterprise |
|---------|-----------------|----------|------------|
| Core security checks | Yes | Yes | Yes |
| All security checks | No | Yes | Yes |
| Service limit checks | No | Yes | Yes |
| API access | No | Yes | Yes |
| Programmatic refresh | No | Yes | Yes |

### Free Checks (All Accounts)

These checks are available on all AWS accounts:

| Check | EDoS Relevance |
|-------|----------------|
| S3 Bucket Permissions | High - public buckets can serve attack traffic |
| Security Groups - Unrestricted Access | High - open ports expose services |
| IAM Use | Medium - root account usage risks |
| MFA on Root Account | Medium - account compromise risk |
| EBS Public Snapshots | Medium - data exposure |
| RDS Public Snapshots | Medium - data exposure |

### Business/Enterprise Checks

Additional checks with paid support plans:

| Check | EDoS Relevance |
|-------|----------------|
| Exposed Access Keys | Critical - compromised keys enable attacks |
| CloudFront SSL Certificate | Medium - security posture |
| ELB Security Groups | High - load balancer exposure |
| IAM Access Key Rotation | Medium - credential hygiene |
| CloudTrail Logging | High - attack detection |
| VPC Security Group Rules | High - network exposure |

## Security Checks Detail

### S3 Bucket Permissions

Detects buckets with:
- Public read access (list or get)
- Public write access
- ACLs granting access to "Everyone"

**EDoS risk**: Public buckets can be used to serve content, generating egress charges.

### Security Groups - Specific Ports Unrestricted

Flags security groups allowing `0.0.0.0/0` access to:
- SSH (22)
- RDP (3389)
- FTP (20, 21)
- MySQL (3306)
- PostgreSQL (5432)
- And other sensitive ports

**EDoS risk**: Exposed services can be targeted directly.

### Exposed Access Keys

Scans public repositories for AWS access keys associated with your account.

**EDoS risk**: Critical - compromised keys allow attackers to provision resources directly.

## Using the API

### List Available Checks

```bash
aws support describe-trusted-advisor-checks \
  --language en \
  --query 'checks[?category==`security`].[id, name]' \
  --output table
```

### Get Check Results

```bash
# Get specific check result
aws support describe-trusted-advisor-check-result \
  --check-id "Pfx0RwqBli" \
  --query 'result.flaggedResources'
```

### Refresh a Check

```bash
aws support refresh-trusted-advisor-check \
  --check-id "Pfx0RwqBli"
```

### Common Security Check IDs

| Check ID | Name |
|----------|------|
| `Pfx0RwqBli` | Security Groups - Specific Ports Unrestricted |
| `HCP4007jGY` | Security Groups - Unrestricted Access |
| `1iG5NDGVre` | S3 Bucket Permissions |
| `12Fnkpl8Y5` | Exposed Access Keys |
| `7DAFEmoDos` | MFA on Root Account |
| `zXCkfM1nI3` | IAM Password Policy |
| `DqdJqYeRm5` | CloudTrail Logging |

## Integration with Peregrine

Peregrine will incorporate Trusted Advisor findings to provide a comprehensive view of your EDoS attack surface. The scanner will:

1. **Fetch Trusted Advisor results** via the AWS Support API
2. **Correlate findings** with service-specific EDoS risks
3. **Prioritise recommendations** based on cost exposure
4. **Track remediation** over time

### Relevant Checks for Peregrine

| Check | Integration Priority |
|-------|---------------------|
| S3 Bucket Permissions | High |
| Security Groups - Unrestricted | High |
| Exposed Access Keys | Critical |
| CloudTrail Logging | Medium |
| Service Limits | Medium |

### API Requirements

To access Trusted Advisor via API, you need:

- **Business or Enterprise Support plan** (or specific AWS accounts with API access)
- **IAM permissions** for `support:DescribeTrustedAdvisorChecks` and related actions

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "support:DescribeTrustedAdvisorChecks",
        "support:DescribeTrustedAdvisorCheckResult",
        "support:DescribeTrustedAdvisorCheckSummaries",
        "support:RefreshTrustedAdvisorCheck"
      ],
      "Resource": "*"
    }
  ]
}
```

## Limitations

- **Refresh rate limits**: Some checks can only be refreshed every few minutes
- **Regional**: Trusted Advisor runs from `us-east-1` only
- **Support plan required**: Full API access needs Business/Enterprise support
- **Point-in-time**: Results are snapshots, not real-time monitoring

## Alternatives for Basic Accounts

If you don't have Business/Enterprise support:

| Alternative | Coverage |
|-------------|----------|
| AWS Config Rules | Security group rules, S3 policies |
| IAM Access Analyzer | External access to resources |
| Security Hub | Aggregated security findings |
| S3 Access Analyzer | Public bucket detection |

## Related Resources

- [Trusted Advisor Best Practice Checks](https://docs.aws.amazon.com/awssupport/latest/user/trusted-advisor-check-reference.html)
- [Trusted Advisor API Reference](https://docs.aws.amazon.com/awssupport/latest/APIReference/API_Operations_AWS_Support.html)
- [Security Hub](https://aws.amazon.com/security-hub/) - Alternative for aggregated findings
