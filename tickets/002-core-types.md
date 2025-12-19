# Ticket 002: Core Types and Interfaces

## Summary

Define TypeScript interfaces for findings, scan results, and check configuration.

## Tasks

- [ ] Define `Finding` interface with all required fields
- [ ] Define `ScanResult` interface for output
- [ ] Define `Check` interface for check modules
- [ ] Define `CheckContext` interface for AWS clients
- [ ] Define severity enum/type
- [ ] Define service enum/type
- [ ] Export all types from `src/types.ts`

## Interfaces

```typescript
type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

type Service = 'api-gateway' | 'lambda' | 's3' | 'cloudfront' | 'alb';

interface Finding {
  id: string;                      // Unique finding ID (e.g., "lambda-url-no-auth")
  service: Service;
  resourceArn: string;
  resourceName: string;
  region: string;
  severity: Severity;
  title: string;
  description: string;
  costVector: string;              // e.g., "Request costs"
  estimatedRisk: string;           // e.g., "$3,500 per 1B requests"
  documentation: string;           // Relative path to docs section
  remediationCommands: string[];   // AWS CLI commands
}

interface ScanResult {
  accountId: string;
  scanTime: string;
  regions: string[];
  findings: Finding[];
  summary: {
    total: number;
    bySeverity: Record<Severity, number>;
    byService: Record<Service, number>;
  };
}

interface Check {
  id: string;
  service: Service;
  title: string;
  severity: Severity;
  run: (context: CheckContext) => Promise<Finding[]>;
}

interface CheckContext {
  region: string;
  accountId: string;
  // AWS SDK clients added per-check module
}
```

## Files to Create

- `src/types.ts`

## Estimate

**1 hour**

## Dependencies on Other Tickets

- **001-project-setup** - TypeScript must be configured

## Acceptance Criteria

- All interfaces compile without errors
- Types are exported and importable
- Interfaces cover all required finding fields
