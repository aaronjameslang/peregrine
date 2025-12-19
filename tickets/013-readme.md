# Ticket 013: README Documentation

## Summary

Create comprehensive README with usage instructions, examples, and contribution guidelines.

## Tasks

- [ ] Write project overview and purpose
- [ ] Document installation instructions
- [ ] Document CLI usage with examples
- [ ] Document all available checks
- [ ] Document output formats
- [ ] Add AWS permissions required
- [ ] Add example output snippets
- [ ] Add contributing section

## Sections

1. **Overview** - What the tool does and why
2. **Installation** - npm install / npx usage
3. **Quick Start** - Basic usage example
4. **CLI Reference** - All options documented
5. **Checks** - Table of all checks with severity
6. **Output** - Sample JSON and Markdown output
7. **AWS Permissions** - Required IAM permissions
8. **Development** - Contributing guidelines

## AWS Permissions Section

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "apigateway:GET",
        "lambda:GetFunction*",
        "lambda:ListFunctions",
        "s3:GetBucket*",
        "s3:ListAllMyBuckets",
        "s3control:GetPublicAccessBlock",
        "cloudfront:GetDistribution*",
        "cloudfront:ListDistributions",
        "elasticloadbalancing:Describe*",
        "wafv2:GetWebACLForResource",
        "ec2:DescribeRegions",
        "ec2:DescribeSecurityGroups",
        "sts:GetCallerIdentity"
      ],
      "Resource": "*"
    }
  ]
}
```

## Files to Create

- `README.md`

## Estimate

**2 hours**

## Dependencies on Other Tickets

- All check tickets (005-010) - Need complete check list
- **004-cli-entry-point** - CLI options to document

## Acceptance Criteria

- README covers all functionality
- Examples are copy-pasteable
- IAM policy is minimal but complete
- Renders well on GitHub
