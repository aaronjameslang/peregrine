# Ticket 011: JSON Report Generator

## Summary

Implement JSON output formatter for scan results.

## Tasks

- [ ] Create JSON report module
- [ ] Format ScanResult as pretty-printed JSON
- [ ] Include all finding fields
- [ ] Include metadata (account, time, regions)
- [ ] Write to output file

## Output Format

```json
{
  "accountId": "123456789012",
  "scanTime": "2024-01-15T10:30:00Z",
  "regions": ["eu-west-1", "eu-west-2"],
  "summary": {
    "total": 15,
    "bySeverity": {
      "critical": 2,
      "high": 5,
      "medium": 4,
      "low": 2,
      "info": 2
    },
    "byService": {
      "api-gateway": 4,
      "lambda": 3,
      "s3": 4,
      "cloudfront": 2,
      "alb": 2
    }
  },
  "findings": [
    {
      "id": "lambda-url-no-auth",
      "service": "lambda",
      "resourceArn": "arn:aws:lambda:eu-west-1:123456789012:function:my-function",
      "resourceName": "my-function",
      "region": "eu-west-1",
      "severity": "critical",
      "title": "Lambda Function URL with no authentication",
      "description": "Function URL is configured with AuthType: NONE, allowing unauthenticated access",
      "costVector": "Invocation + compute costs",
      "estimatedRisk": "$200 per million invocations + compute time",
      "documentation": "docs/lambda-function-urls.md#authentication-types",
      "remediationCommands": [
        "aws lambda put-function-concurrency --function-name my-function --reserved-concurrent-executions 10"
      ]
    }
  ]
}
```

## Files to Create

- `src/report/json.ts`

## Estimate

**1 hour**

## Dependencies on Other Tickets

- **002-core-types** - ScanResult interface

## Acceptance Criteria

- JSON is valid and parseable
- All finding fields are included
- Output is pretty-printed (2-space indent)
- File is written to correct output path
