# Peregrine Implementation Tickets

## Overview

Implementation tickets for the Peregrine project:
- **Scanner**: EDoS vulnerability scanning CLI tool
- **Website**: Nextra documentation site

**Total Estimated Time**: 36 hours

## Ticket Summary

### Scanner (31h)

| # | Ticket | Estimate | Dependencies |
|---|--------|----------|--------------|
| 001 | [Project Setup](001-project-setup.md) | 2h | None |
| 002 | [Core Types](002-core-types.md) | 1h | 001 |
| 003 | [Scanner Orchestrator](003-scanner-orchestrator.md) | 3h | 001, 002 |
| 004 | [CLI Entry Point](004-cli-entry-point.md) | 2h | 001, 002, 003 |
| 005 | [API Gateway Checks](005-api-gateway-checks.md) | 4h | 001, 002, 006 |
| 006 | [Check Registry](006-check-registry.md) | 1h | 002 |
| 007 | [Lambda Checks](007-lambda-checks.md) | 3h | 001, 002, 006 |
| 008 | [S3 Checks](008-s3-checks.md) | 4h | 001, 002, 006 |
| 009 | [CloudFront Checks](009-cloudfront-checks.md) | 3h | 001, 002, 006 |
| 010 | [ALB Checks](010-alb-checks.md) | 3h | 001, 002, 006 |
| 011 | [JSON Report](011-json-report.md) | 1h | 002 |
| 012 | [Markdown Report](012-markdown-report.md) | 2h | 002 |
| 013 | [README](013-readme.md) | 2h | All scanner |

### Website (5h)

| # | Ticket | Estimate | Dependencies |
|---|--------|----------|--------------|
| 014 | [Website Setup](014-website-setup.md) | 2h | None |
| 015 | [Website Navigation](015-website-navigation.md) | 1h | 014 |
| 016 | [Website Theme](016-website-theme.md) | 1h | 014 |
| 017 | [Website Deployment](017-website-deployment.md) | 1h | 014, 015, 016 |

## Dependency Graph

### Scanner

```
001 Project Setup
 │
 ├──► 002 Core Types
 │     │
 │     ├──► 003 Scanner Orchestrator ──► 004 CLI Entry Point
 │     │
 │     ├──► 006 Check Registry
 │     │     │
 │     │     ├──► 005 API Gateway Checks
 │     │     ├──► 007 Lambda Checks
 │     │     ├──► 008 S3 Checks
 │     │     ├──► 009 CloudFront Checks
 │     │     └──► 010 ALB Checks
 │     │
 │     ├──► 011 JSON Report
 │     └──► 012 Markdown Report
 │
 └──────────────────────────────────────► 013 README (all scanner complete)
```

### Website

```
014 Website Setup
 │
 ├──► 015 Website Navigation
 ├──► 016 Website Theme
 │
 └──► 017 Website Deployment (all website complete)
```

## Suggested Implementation Order

### Phase 1: Scanner Foundation (6h)
1. 001 - Project Setup
2. 002 - Core Types
3. 006 - Check Registry
4. 003 - Scanner Orchestrator

### Phase 2: Scanner Checks (14h)
5. 005 - API Gateway Checks
6. 007 - Lambda Checks
7. 008 - S3 Checks
8. 009 - CloudFront Checks
9. 010 - ALB Checks

### Phase 3: Scanner Output & Polish (7h)
10. 011 - JSON Report
11. 012 - Markdown Report
12. 004 - CLI Entry Point
13. 013 - README

### Phase 4: Website (5h)
14. 014 - Website Setup
15. 015 - Website Navigation
16. 016 - Website Theme
17. 017 - Website Deployment

### Phase 5: Integration Testing (4h estimated, not ticketed)
- End-to-end testing against real AWS account
- Edge case handling
- Error message refinement
- Website verification on deployed environment

## Notes

- Scanner and Website can be developed in parallel by different developers
- Website only depends on `/docs` which already exists
- Scanner tickets 001-013 live in `/scanner` directory
- Website tickets 014-017 live in `/website` directory
