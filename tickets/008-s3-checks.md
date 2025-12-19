# Ticket 008: S3 Checks

## Summary

Implement EDoS vulnerability checks for S3 buckets.

## Tasks

- [ ] Discover all S3 buckets
- [ ] Check account-level Block Public Access
- [ ] Implement `s3-account-no-block-public` check
- [ ] Implement `s3-bucket-no-block-public` check
- [ ] Implement `s3-public-policy` check
- [ ] Implement `s3-public-acl` check
- [ ] Implement `s3-website-no-cloudfront` check
- [ ] Generate remediation commands for each finding

## Checks

| Check ID | Severity | Description |
|----------|----------|-------------|
| `s3-account-no-block-public` | high | Account-level Block Public Access not enabled |
| `s3-bucket-no-block-public` | high | Bucket without Block Public Access |
| `s3-public-policy` | critical | Bucket policy allows public access |
| `s3-public-acl` | critical | Bucket ACL grants public access |
| `s3-website-no-cloudfront` | medium | S3 website hosting without CloudFront |

## AWS SDK Calls

- `S3ControlClient.GetPublicAccessBlock` (account level)
- `S3Client.ListBuckets`
- `S3Client.GetPublicAccessBlock` (bucket level)
- `S3Client.GetBucketPolicy`
- `S3Client.GetBucketAcl`
- `S3Client.GetBucketWebsite`

## Remediation Commands

```bash
# Account-level Block Public Access
aws s3control put-public-access-block \
  --account-id {accountId} \
  --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

# Bucket-level Block Public Access
aws s3api put-public-access-block \
  --bucket {bucketName} \
  --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

## Files to Create

- `src/checks/s3.ts`

## Documentation Link

`docs/s3.md#block-public-access-account-level`

## Estimate

**4 hours**

## Dependencies on Other Tickets

- **001-project-setup** - AWS SDK dependencies
- **002-core-types** - Finding interface
- **006-check-registry** - Check registration

## Acceptance Criteria

- All 5 checks implemented and returning findings
- Handles buckets in different regions
- Policy parsing correctly identifies public access
- ACL parsing correctly identifies public grants
