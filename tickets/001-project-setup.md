# Ticket 001: Project Setup

## Summary

Initialise the TypeScript/Node.js project with all required dependencies and configuration.

## Tasks

- [ ] Create `package.json` with project metadata and scripts
- [ ] Add AWS SDK v3 dependencies (modular packages)
- [ ] Add CLI dependencies (commander, chalk)
- [ ] Add dev dependencies (typescript, @types/node, tsx)
- [ ] Create `tsconfig.json` for ES modules targeting Node.js 18+
- [ ] Create `.gitignore` for node_modules, dist, etc.
- [ ] Set up npm scripts: `build`, `start`, `dev`

## Dependencies

**AWS SDK v3 packages:**
- `@aws-sdk/client-api-gateway`
- `@aws-sdk/client-apigatewayv2`
- `@aws-sdk/client-lambda`
- `@aws-sdk/client-s3`
- `@aws-sdk/client-s3-control`
- `@aws-sdk/client-cloudfront`
- `@aws-sdk/client-elastic-load-balancing-v2`
- `@aws-sdk/client-wafv2`
- `@aws-sdk/client-sts`
- `@aws-sdk/client-ec2` (for region discovery)

**CLI packages:**
- `commander` (CLI framework)
- `chalk` (coloured output)

**Dev dependencies:**
- `typescript`
- `@types/node`
- `tsx` (TypeScript execution)

## Files to Create

- `package.json`
- `tsconfig.json`
- `.gitignore`

## Estimate

**2 hours**

## Dependencies on Other Tickets

None - this is the foundation ticket.

## Acceptance Criteria

- Running `npm install` succeeds
- Running `npm run build` compiles TypeScript without errors
- Project structure is ready for implementation
