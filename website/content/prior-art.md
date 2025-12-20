# Prior Art: AWS Security Scanning Tools

Existing tools for scanning AWS accounts for security issues and recommending hardening steps.

## AWS Native Services

### AWS Security Hub

**URL**: https://aws.amazon.com/security-hub/

Centralised security findings aggregator that runs automated compliance checks.

| Feature | Description |
|---------|-------------|
| **Standards** | CIS AWS Foundations, AWS Foundational Security Best Practices, PCI DSS |
| **Integrations** | GuardDuty, Inspector, IAM Access Analyzer, Firewall Manager, Config |
| **Findings** | Aggregated, normalised findings with severity ratings |
| **Automation** | Custom actions, EventBridge integration |

**Limitations**: Focused on security misconfigurations, not cost/EDoS exposure.

---

### AWS Config

**URL**: https://aws.amazon.com/config/

Tracks resource configurations and evaluates against rules.

| Feature | Description |
|---------|-------------|
| **Managed Rules** | 300+ pre-built rules (e.g., `s3-bucket-public-read-prohibited`) |
| **Custom Rules** | Lambda-based custom evaluation logic |
| **Conformance Packs** | Rule bundles for compliance frameworks |
| **Remediation** | Automatic remediation via SSM Automation |

**Limitations**: Per-resource pricing can be expensive at scale. No EDoS-specific rules.

---

### AWS Trusted Advisor

**URL**: https://aws.amazon.com/premiumsupport/technology/trusted-advisor/

Checks for best practices across cost, performance, security, fault tolerance, and service limits.

| Feature | Description |
|---------|-------------|
| **Security Checks** | Open ports, public S3, IAM use, MFA on root |
| **Cost Checks** | Idle resources, underutilised instances |
| **Service Limits** | Approaching quota limits |

**Limitations**: Full checks require Business/Enterprise Support. Limited depth.

---

### AWS IAM Access Analyzer

**URL**: https://aws.amazon.com/iam/access-analyzer/

Identifies resources shared with external entities.

| Resource Types | Description |
|----------------|-------------|
| **S3 buckets** | Public or cross-account access |
| **IAM roles** | Cross-account trust policies |
| **KMS keys** | External access grants |
| **Lambda functions** | Resource-based policy exposure |
| **SQS queues** | Cross-account access |
| **Secrets Manager** | External access |

**Limitations**: Only analyses resource policies for external access, not EDoS vectors.

---

### Amazon Inspector

**URL**: https://aws.amazon.com/inspector/

Automated vulnerability scanning.

| Feature | Description |
|---------|-------------|
| **EC2 scanning** | CVE detection, network reachability |
| **ECR scanning** | Container image vulnerabilities |
| **Lambda scanning** | Function code vulnerabilities |
| **SBOM export** | Software bill of materials |

**Limitations**: Vulnerability-focused, not configuration or EDoS.

---

### Amazon GuardDuty

**URL**: https://aws.amazon.com/guardduty/

Threat detection service using ML and threat intelligence.

| Feature | Description |
|---------|-------------|
| **Threat types** | Reconnaissance, instance compromise, account compromise |
| **Data sources** | CloudTrail, VPC Flow Logs, DNS logs, S3 data events |
| **Malware scanning** | EBS volume scanning |
| **Runtime monitoring** | EKS, ECS, EC2 runtime behaviour |

**Limitations**: Reactive (detects threats), not proactive configuration scanning.

---

## Open Source Tools

### Prowler

**URL**: https://github.com/prowler-cloud/prowler

Comprehensive cloud security scanner supporting AWS, Azure, and GCP.

| Feature | Description |
|---------|-------------|
| **Checks** | 300+ security checks |
| **Frameworks** | CIS, NIST, GDPR, HIPAA, SOC2, PCI-DSS |
| **Output** | JSON, CSV, HTML, ASFF (Security Hub) |
| **Language** | Python |
| **Installation** | `pip install prowler` |

```bash
# Run all AWS checks
prowler aws

# Run specific checks
prowler aws --checks s3_bucket_public_access

# Output to Security Hub
prowler aws --security-hub
```

**Limitations**: Security-focused, limited EDoS-specific checks.

---

### ScoutSuite

**URL**: https://github.com/nccgroup/ScoutSuite

Multi-cloud security auditing tool by NCC Group.

| Feature | Description |
|---------|-------------|
| **Clouds** | AWS, Azure, GCP, Alibaba, Oracle |
| **Output** | Interactive HTML report |
| **Rules** | JSON-based rule definitions |
| **Language** | Python |

```bash
# Install
pip install scoutsuite

# Run AWS scan
scout aws

# View report
open scoutsuite-report/aws.html
```

**Limitations**: Security misconfigurations only, no EDoS analysis.

---

### Steampipe

**URL**: https://github.com/turbot/steampipe

SQL-based cloud infrastructure queries with compliance mods.

| Feature | Description |
|---------|-------------|
| **Query language** | PostgreSQL-compatible SQL |
| **Plugins** | AWS, Azure, GCP, Kubernetes, and 100+ others |
| **Mods** | CIS, NIST, HIPAA compliance dashboards |
| **Output** | Tables, JSON, CSV, dashboards |

```bash
# Install
brew install turbot/tap/steampipe

# Install AWS plugin
steampipe plugin install aws

# Query public S3 buckets
steampipe query "select name from aws_s3_bucket where bucket_policy_is_public"

# Run CIS benchmark
steampipe check aws_compliance.benchmark.cis_v150
```

**Limitations**: Requires SQL knowledge. No built-in EDoS checks.

---

### CloudSploit

**URL**: https://github.com/aquasecurity/cloudsploit

Open-source cloud security scanner by Aqua Security.

| Feature | Description |
|---------|-------------|
| **Clouds** | AWS, Azure, GCP, Oracle |
| **Plugins** | Modular plugin architecture |
| **Output** | JSON, JUnit, CSV, console |
| **Language** | Node.js |

```bash
# Clone and install
git clone https://github.com/aquasecurity/cloudsploit.git
cd cloudsploit && npm install

# Run scan
node index.js --config config.js
```

**Limitations**: Maintenance activity has slowed. Security-focused only.

---

### Cartography

**URL**: https://github.com/lyft/cartography

Infrastructure mapping and relationship analysis by Lyft.

| Feature | Description |
|---------|-------------|
| **Data model** | Neo4j graph database |
| **Relationships** | Maps connections between resources |
| **Query** | Cypher graph queries |
| **Integrations** | AWS, GCP, Azure, Okta, GitHub, and more |

```bash
# Install
pip install cartography

# Run sync
cartography --neo4j-uri bolt://localhost:7687

# Query: Find internet-exposed instances
MATCH (i:EC2Instance)-[:PART_OF_SUBNET]->(s:EC2Subnet)
WHERE s.map_public_ip_on_launch = true
RETURN i.id, i.publicipaddress
```

**Limitations**: Requires Neo4j. More for mapping than compliance checking.

---

### CloudMapper

**URL**: https://github.com/duo-labs/cloudmapper

AWS environment visualisation and security analysis by Duo Labs.

| Feature | Description |
|---------|-------------|
| **Visualisation** | Network diagrams of AWS environment |
| **Public exposure** | Identifies internet-facing resources |
| **Reports** | HTML reports with findings |
| **Language** | Python |

```bash
# Install
pip install -r requirements.txt

# Collect data
python cloudmapper.py collect --account my-account

# Generate report
python cloudmapper.py report --account my-account

# Find public resources
python cloudmapper.py public --account my-account
```

**Limitations**: AWS only. Limited maintenance. No EDoS analysis.

---

### aws-nuke

**URL**: https://github.com/rebuy-de/aws-nuke

Removes all resources from an AWS account (for cleanup/testing).

| Feature | Description |
|---------|-------------|
| **Purpose** | Account cleanup, not scanning |
| **Safety** | Requires explicit confirmation, alias protection |
| **Filters** | Exclude resources by various criteria |

**Relevance**: Useful for resetting test accounts after EDoS testing.

---

## Comparison Matrix

| Tool | Type | EDoS Checks | Rate Limits | Cost Alerts | WAF Checks | Concurrency Limits |
|------|------|-------------|-------------|-------------|------------|-------------------|
| Security Hub | AWS | No | No | No | Limited | No |
| Config | AWS | No | No | No | Limited | No |
| Trusted Advisor | AWS | Limited | No | Yes | No | No |
| IAM Access Analyzer | AWS | No | No | No | No | No |
| Prowler | OSS | No | No | No | Yes | No |
| ScoutSuite | OSS | No | No | No | Yes | No |
| Steampipe | OSS | No | No | No | Yes | No |
| CloudSploit | OSS | No | No | No | Limited | No |
| CloudMapper | OSS | No | No | No | No | No |

## Gap Analysis

Existing tools focus on:
- Security misconfigurations (public access, encryption, IAM)
- Compliance frameworks (CIS, NIST, PCI-DSS)
- Vulnerability management (CVEs, patches)
- Threat detection (anomalous behaviour)

**Missing EDoS-specific checks**:
- API Gateway throttling/usage plans configured
- Lambda reserved concurrency limits set
- Auto Scaling group maximum sizes capped
- WAF rate limiting rules attached
- CloudFront/S3 requester pays or OAC configured
- Cost anomaly detection enabled
- Billing alarms configured
- Service quotas reviewed and reduced where appropriate
- NAT Gateway data processing monitoring
- AppSync query complexity limits

## Conclusion

No existing tool comprehensively addresses EDoS vulnerability scanning. A purpose-built tool could fill this gap by:

1. Scanning for internet-exposed resources
2. Checking for missing rate limits and cost controls
3. Mapping findings to specific hardening recommendations
4. Estimating potential cost exposure per finding
5. Prioritising by risk (public + no limits = critical)
