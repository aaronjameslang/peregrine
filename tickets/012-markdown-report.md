# Ticket 012: Markdown Report Generator

## Summary

Implement Markdown report generator for human-readable output.

## Tasks

- [ ] Create Markdown report module
- [ ] Generate executive summary section
- [ ] Generate findings grouped by severity
- [ ] Generate findings grouped by service
- [ ] Include remediation commands in code blocks
- [ ] Include documentation links
- [ ] Write to output file

## Output Format

```markdown
# EDoS Vulnerability Scan Report

**Account**: 123456789012
**Scan Time**: 2024-01-15 10:30:00 UTC
**Regions Scanned**: eu-west-1, eu-west-2

## Executive Summary

| Severity | Count |
|----------|-------|
| Critical | 2 |
| High | 5 |
| Medium | 4 |
| Low | 2 |
| Info | 2 |
| **Total** | **15** |

## Critical Findings

### Lambda Function URL with no authentication

**Resource**: `my-function` (eu-west-1)
**ARN**: `arn:aws:lambda:eu-west-1:123456789012:function:my-function`

Function URL is configured with AuthType: NONE, allowing unauthenticated access.

**Cost Vector**: Invocation + compute costs
**Estimated Risk**: $200 per million invocations + compute time

**Documentation**: [Lambda Function URLs - Authentication Types](docs/lambda-function-urls.md#authentication-types)

**Remediation**:

\`\`\`bash
aws lambda put-function-concurrency \
  --function-name my-function \
  --reserved-concurrent-executions 10
\`\`\`

---

## High Findings

...

## Findings by Service

### API Gateway (4 findings)

...

### Lambda (3 findings)

...
```

## Files to Create

- `src/report/markdown.ts`

## Estimate

**2 hours**

## Dependencies on Other Tickets

- **002-core-types** - ScanResult interface

## Acceptance Criteria

- Markdown renders correctly in GitHub/VSCode
- Findings are sorted by severity (critical first)
- Code blocks use correct syntax highlighting
- Documentation links are relative paths
- Report is scannable (good use of headings)
