# Ticket 006: Check Registry

## Summary

Create a central registry that manages all available checks and allows filtering by service.

## Tasks

- [ ] Create check registry module
- [ ] Implement check registration
- [ ] Implement filtering by service
- [ ] Implement filtering by check ID
- [ ] Export function to get checks for a service

## Implementation

```typescript
// src/checks/index.ts

import { Check, Service } from '../types';
import { apiGatewayChecks } from './api-gateway';
import { lambdaChecks } from './lambda';
import { s3Checks } from './s3';
import { cloudfrontChecks } from './cloudfront';
import { albChecks } from './alb';

const allChecks: Check[] = [
  ...apiGatewayChecks,
  ...lambdaChecks,
  ...s3Checks,
  ...cloudfrontChecks,
  ...albChecks,
];

function getChecksForServices(services?: Service[]): Check[] {
  if (!services || services.length === 0) {
    return allChecks;
  }
  return allChecks.filter(check => services.includes(check.service));
}

function getCheckById(id: string): Check | undefined {
  return allChecks.find(check => check.id === id);
}

export { allChecks, getChecksForServices, getCheckById };
```

## Files to Create

- `src/checks/index.ts`

## Estimate

**1 hour**

## Dependencies on Other Tickets

- **002-core-types** - Check interface

## Acceptance Criteria

- All checks from service modules are registered
- Filtering by service returns correct subset
- Empty filter returns all checks
