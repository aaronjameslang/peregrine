# Ticket 010: ALB Checks

## Summary

Implement EDoS vulnerability checks for Application Load Balancers.

## Tasks

- [ ] Discover all internet-facing ALBs
- [ ] Implement `alb-no-waf` check
- [ ] Implement `alb-open-security-group` check
- [ ] Implement `alb-no-deletion-protection` check
- [ ] Generate remediation commands for each finding

## Checks

| Check ID | Severity | Description |
|----------|----------|-------------|
| `alb-no-waf` | high | Internet-facing ALB without WAF WebACL |
| `alb-open-security-group` | medium | ALB security group allows 0.0.0.0/0 on all ports |
| `alb-no-deletion-protection` | low | ALB without deletion protection enabled |

## AWS SDK Calls

- `ElasticLoadBalancingV2Client.DescribeLoadBalancers`
- `ElasticLoadBalancingV2Client.DescribeLoadBalancerAttributes`
- `WAFV2Client.GetWebACLForResource`
- `EC2Client.DescribeSecurityGroups` (for SG rule analysis)

## Remediation Commands

```bash
# Associate WAF WebACL
aws wafv2 associate-web-acl \
  --web-acl-arn arn:aws:wafv2:{region}:{accountId}:regional/webacl/{name}/{id} \
  --resource-arn {albArn}

# Enable deletion protection
aws elbv2 modify-load-balancer-attributes \
  --load-balancer-arn {albArn} \
  --attributes Key=deletion_protection.enabled,Value=true
```

## Notes

- Only check internet-facing ALBs (Scheme: internet-facing)
- Skip internal ALBs as they're not directly exposed
- Security group check should identify overly permissive rules

## Files to Create

- `src/checks/alb.ts`

## Documentation Link

`docs/elastic-load-balancing.md#waf-integration-alb-only`

## Estimate

**3 hours**

## Dependencies on Other Tickets

- **001-project-setup** - AWS SDK dependencies
- **002-core-types** - Finding interface
- **006-check-registry** - Check registration

## Acceptance Criteria

- All 3 checks implemented and returning findings
- Only internet-facing ALBs are checked
- Security group analysis identifies 0.0.0.0/0 rules
- Correctly skips NLBs and CLBs (different check module if needed)
