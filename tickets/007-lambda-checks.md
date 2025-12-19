# Ticket 007: Lambda Function URL Checks

## Summary

Implement EDoS vulnerability checks for Lambda Function URLs.

## Tasks

- [ ] Discover all Lambda functions with Function URLs
- [ ] Implement `lambda-url-no-auth` check
- [ ] Implement `lambda-no-concurrency-limit` check
- [ ] Implement `lambda-high-memory` check (cost multiplier)
- [ ] Generate remediation commands for each finding

## Checks

| Check ID | Severity | Description |
|----------|----------|-------------|
| `lambda-url-no-auth` | critical | Function URL with AuthType: NONE |
| `lambda-no-concurrency-limit` | high | Function without reserved concurrency |
| `lambda-url-high-timeout` | medium | Function URL with timeout > 30s (cost exposure) |

## AWS SDK Calls

- `LambdaClient.ListFunctions`
- `LambdaClient.GetFunctionUrlConfig`
- `LambdaClient.GetFunctionConcurrency`
- `LambdaClient.GetFunctionConfiguration`

## Remediation Commands

```bash
# Set concurrency limit
aws lambda put-function-concurrency \
  --function-name {functionName} \
  --reserved-concurrent-executions 10

# Change auth type (requires recreating URL)
aws lambda delete-function-url-config --function-name {functionName}
aws lambda create-function-url-config \
  --function-name {functionName} \
  --auth-type AWS_IAM
```

## Files to Create

- `src/checks/lambda.ts`

## Documentation Link

`docs/lambda-function-urls.md#reserved-concurrency-essential`

## Estimate

**3 hours**

## Dependencies on Other Tickets

- **001-project-setup** - AWS SDK dependencies
- **002-core-types** - Finding interface
- **006-check-registry** - Check registration

## Acceptance Criteria

- All 3 checks implemented and returning findings
- Only functions with URLs are checked (not all Lambda functions)
- Remediation commands are valid AWS CLI syntax
