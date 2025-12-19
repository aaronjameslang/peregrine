# Ticket 003: Scanner Orchestrator

## Summary

Implement the main scanner that coordinates check execution across regions and aggregates results.

## Tasks

- [ ] Create scanner class/module
- [ ] Implement region discovery (get enabled regions or use provided list)
- [ ] Implement parallel check execution per region
- [ ] Aggregate findings from all checks
- [ ] Calculate summary statistics
- [ ] Handle AWS credential errors gracefully
- [ ] Implement progress reporting (optional)

## Functionality

```typescript
interface ScanOptions {
  regions?: string[];        // Specific regions or discover all
  services?: Service[];      // Filter to specific services
}

async function scan(options: ScanOptions): Promise<ScanResult> {
  // 1. Get account ID from STS
  // 2. Determine regions to scan
  // 3. For each region, run all applicable checks
  // 4. Aggregate findings
  // 5. Calculate summary
  // 6. Return ScanResult
}
```

## Implementation Notes

- Use `@aws-sdk/client-ec2` `DescribeRegions` to find enabled regions
- Run checks in parallel within a region
- Run regions in parallel (with concurrency limit)
- Catch and report errors per-check without failing entire scan

## Files to Create

- `src/scanner.ts`

## Estimate

**3 hours**

## Dependencies on Other Tickets

- **001-project-setup** - AWS SDK dependencies
- **002-core-types** - Types for ScanResult, Finding, etc.

## Acceptance Criteria

- Scanner discovers enabled regions when none specified
- Scanner runs checks for specified services only
- Findings are aggregated with correct summary counts
- Errors in individual checks don't crash the scan
