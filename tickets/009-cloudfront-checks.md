# Ticket 009: CloudFront Checks

## Summary

Implement EDoS vulnerability checks for CloudFront distributions.

## Tasks

- [ ] Discover all CloudFront distributions
- [ ] Implement `cloudfront-no-waf` check
- [ ] Implement `cloudfront-s3-no-oac` check
- [ ] Implement `cloudfront-no-geo-restriction` check
- [ ] Generate remediation commands for each finding

## Checks

| Check ID | Severity | Description |
|----------|----------|-------------|
| `cloudfront-no-waf` | high | Distribution without WAF WebACL attached |
| `cloudfront-s3-no-oac` | medium | S3 origin without Origin Access Control |
| `cloudfront-no-geo-restriction` | info | No geographic restrictions configured |

## AWS SDK Calls

- `CloudFrontClient.ListDistributions`
- `CloudFrontClient.GetDistribution`
- `CloudFrontClient.GetDistributionConfig`
- `WAFV2Client.GetWebACLForResource`

## Remediation Commands

```bash
# Associate WAF WebACL (requires existing WebACL)
aws wafv2 associate-web-acl \
  --web-acl-arn arn:aws:wafv2:us-east-1:{accountId}:global/webacl/{name}/{id} \
  --resource-arn arn:aws:cloudfront::{accountId}:distribution/{distributionId}

# Update to use OAC (complex - requires distribution update)
# See docs/cloudfront.md#origin-access-control-oac-for-s3
```

## Notes

- CloudFront is a global service (us-east-1 only)
- WAF for CloudFront must also be in us-east-1 (global scope)
- OAC remediation is complex (requires S3 bucket policy update too)

## Files to Create

- `src/checks/cloudfront.ts`

## Documentation Link

`docs/cloudfront.md#waf-integration`

## Estimate

**3 hours**

## Dependencies on Other Tickets

- **001-project-setup** - AWS SDK dependencies
- **002-core-types** - Finding interface
- **006-check-registry** - Check registration

## Acceptance Criteria

- All 3 checks implemented and returning findings
- Only scans us-east-1 (CloudFront is global)
- Correctly identifies S3 origins without OAC
- WAF check uses global WAF scope
