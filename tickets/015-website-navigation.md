# Ticket 015: Website Navigation

## Summary

Configure navigation structure with `_meta.json` files for sidebar and page ordering.

## Tasks

- [ ] Create root `pages/_meta.json` for top-level navigation
- [ ] Create `pages/services/_meta.json` for service documentation
- [ ] Configure service groupings (Compute, Serverless, Storage, etc.)
- [ ] Set page titles and ordering
- [ ] Configure sidebar collapse behaviour
- [ ] Add navigation icons (optional)

## Navigation Structure

**Root (`pages/_meta.json`)**:
```json
{
  "index": {
    "title": "Introduction",
    "theme": {
      "breadcrumb": false
    }
  },
  "services": {
    "title": "AWS Services",
    "type": "folder"
  },
  "prior-art": "Existing Tools",
  "---": {
    "type": "separator"
  },
  "scanner": {
    "title": "Scanner Tool",
    "href": "https://github.com/user/peregrine/tree/main/scanner",
    "newWindow": true
  }
}
```

**Services (`pages/services/_meta.json`)**:
```json
{
  "index": "Overview",
  "-- Compute": {
    "type": "separator",
    "title": "Compute & Networking"
  },
  "ec2": "EC2",
  "elastic-load-balancing": "Elastic Load Balancing",
  "global-accelerator": "Global Accelerator",
  "nat-gateway": "NAT Gateway",
  "-- Serverless": {
    "type": "separator",
    "title": "Serverless & Application"
  },
  "api-gateway": "API Gateway",
  "lambda-function-urls": "Lambda Function URLs",
  "appsync": "AppSync",
  "-- Storage": {
    "type": "separator",
    "title": "Content Delivery & Storage"
  },
  "cloudfront": "CloudFront",
  "s3": "S3",
  "-- Managed": {
    "type": "separator",
    "title": "Managed Services"
  },
  "rds-aurora": "RDS & Aurora",
  "opensearch": "OpenSearch",
  "cognito": "Cognito",
  "iot-core": "IoT Core",
  "transfer-family": "Transfer Family",
  "-- Hosting": {
    "type": "separator",
    "title": "Hosting Platforms"
  },
  "amplify-hosting": "Amplify Hosting",
  "elastic-beanstalk": "Elastic Beanstalk",
  "lightsail": "Lightsail"
}
```

## Files to Create/Modify

- `website/pages/_meta.json`
- `website/pages/services/_meta.json`

## Estimate

**1 hour**

## Dependencies on Other Tickets

- **014-website-setup** - Nextra must be initialised

## Acceptance Criteria

- Sidebar shows correct hierarchy
- Services grouped by category with separators
- Page titles display correctly
- Collapse/expand works on service groups
- External links open in new window
