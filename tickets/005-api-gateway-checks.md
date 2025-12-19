# Ticket 005: API Gateway Checks

## Summary

Implement EDoS vulnerability checks for API Gateway (REST APIs and HTTP APIs).

## Tasks

- [ ] Create check module structure
- [ ] Implement REST API discovery
- [ ] Implement HTTP API discovery
- [ ] Implement `api-gateway-no-throttling` check
- [ ] Implement `api-gateway-no-usage-plan` check
- [ ] Implement `api-gateway-no-waf` check
- [ ] Implement `api-gateway-public-no-auth` check
- [ ] Implement `http-api-no-throttling` check
- [ ] Generate remediation commands for each finding

## Checks

| Check ID | Severity | Description |
|----------|----------|-------------|
| `api-gateway-no-throttling` | high | REST API stage without throttling configured |
| `api-gateway-no-usage-plan` | medium | REST API without any usage plans |
| `api-gateway-no-waf` | high | REST API stage without WAF WebACL |
| `api-gateway-public-no-auth` | critical | REST API with methods having no auth |
| `http-api-no-throttling` | high | HTTP API without route throttling |

## AWS SDK Calls

- `APIGatewayClient.GetRestApis`
- `APIGatewayClient.GetStages`
- `APIGatewayClient.GetResources`
- `APIGatewayClient.GetMethod`
- `APIGatewayClient.GetUsagePlans`
- `ApiGatewayV2Client.GetApis`
- `ApiGatewayV2Client.GetStages`
- `WAFV2Client.GetWebACLForResource`

## Remediation Commands

```bash
# Throttling
aws apigateway update-stage \
  --rest-api-id {apiId} \
  --stage-name {stageName} \
  --patch-operations \
    op=replace,path=/throttling/rateLimit,value=100 \
    op=replace,path=/throttling/burstLimit,value=200

# Usage plan
aws apigateway create-usage-plan \
  --name "default" \
  --throttle burstLimit=10,rateLimit=5 \
  --quota limit=1000,period=DAY \
  --api-stages apiId={apiId},stage={stageName}
```

## Files to Create

- `src/checks/api-gateway.ts`

## Documentation Link

`docs/api-gateway.md#throttling-essential`

## Estimate

**4 hours**

## Dependencies on Other Tickets

- **001-project-setup** - AWS SDK dependencies
- **002-core-types** - Finding interface
- **006-check-registry** - Check registration

## Acceptance Criteria

- All 5 checks implemented and returning findings
- Remediation commands are valid AWS CLI syntax
- Handles APIs with no stages gracefully
- Works for both REST and HTTP API types
