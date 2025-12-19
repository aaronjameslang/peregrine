# AWS Amplify Hosting

**AWS Service Page**: https://aws.amazon.com/amplify/hosting/

## Overview

AWS Amplify Hosting provides fully managed static web hosting and continuous deployment. All Amplify apps are internet-accessible via CloudFront distribution.

## How It Is Accessed

| Access Method | URL Pattern |
|---------------|-------------|
| **Default domain** | `https://branch.appid.amplifyapp.com` |
| **Custom domain** | Via Route 53 or external DNS |
| **Preview URLs** | `https://pr-123.appid.amplifyapp.com` |

Amplify Hosting uses CloudFront internally, providing:
- Global edge distribution
- Automatic HTTPS
- HTTP/2 support

## Access Restriction Methods

### Branch Access Control

```bash
# Enable password protection for branch
aws amplify update-branch \
  --app-id xxxxx \
  --branch-name staging \
  --enable-basic-auth \
  --basic-auth-credentials "$(echo -n 'user:password' | base64)"
```

### Environment-Specific Protection

Protect non-production branches:

```yaml
# amplify.yml
frontend:
  phases:
    build:
      commands:
        - npm run build
  artifacts:
    baseDirectory: build
    files:
      - '**/*'

# Branch-specific settings via console or API
```

### IP Allowlisting (Limited)

Amplify doesn't natively support IP restriction. Workarounds:

1. **CloudFront + WAF** (for custom domains):
   - Create separate CloudFront distribution
   - Point to Amplify as origin
   - Attach WAF with IP restrictions

2. **Application-Level**:
   - Implement auth in your app
   - Use Amplify Auth (Cognito)

### Amplify Auth Integration

```javascript
// React example with Amplify Auth
import { Authenticator } from '@aws-amplify/ui-react';

function App() {
  return (
    <Authenticator>
      {({ signOut, user }) => (
        <main>
          <h1>Protected Content</h1>
          <button onClick={signOut}>Sign out</button>
        </main>
      )}
    </Authenticator>
  );
}
```

### Access Logs

```bash
# Enable access logs
aws amplify update-app \
  --app-id xxxxx \
  --enable-branch-auto-build
```

Logs available via CloudWatch.

## EDoS Mitigation

### Cost Vectors

| Vector | Cost | Risk |
|--------|------|------|
| **Build minutes** | $0.01/minute | Medium (CI/CD abuse) |
| **Data transfer** | Included (reasonable use) | Low |
| **Data storage** | $0.023/GB | Low |
| **Request handling** | Included | Low |
| **SSR/SSG** | Included | Low |

**Note**: Amplify has generous included data transfer. Main EDoS vector is build abuse.

### Build Limits

```bash
# Configure build timeout
aws amplify update-app \
  --app-id xxxxx \
  --build-spec "$(cat <<'EOF'
version: 1
frontend:
  phases:
    build:
      commands:
        - timeout 600 npm run build  # 10 minute limit
  artifacts:
    baseDirectory: build
    files:
      - '**/*'
EOF
)"
```

### Webhook Security

Secure deployment webhooks:

```bash
# Regenerate webhook if compromised
aws amplify create-webhook \
  --app-id xxxxx \
  --branch-name main

# Delete old webhook
aws amplify delete-webhook \
  --webhook-id xxxxx
```

### Preview URL Limits

```bash
# Disable automatic previews
aws amplify update-app \
  --app-id xxxxx \
  --enable-auto-branch-creation false
```

### Monitoring

```bash
# Build failure alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "Amplify-BuildFailures" \
  --namespace AWS/AmplifyHosting \
  --metric-name Builds \
  --dimensions Name=App,Value=xxxxx \
  --statistic Sum \
  --period 3600 \
  --threshold 10 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:region:account:alerts
```

## Detection

```bash
# List all apps
aws amplify list-apps \
  --query 'apps[*].[appId,name,defaultDomain]' \
  --output table

# Check branch configuration
aws amplify list-branches \
  --app-id xxxxx \
  --query 'branches[*].[branchName,enableBasicAuth,stage]' \
  --output table

# Check for unprotected branches
aws amplify list-branches \
  --app-id xxxxx \
  --query 'branches[?enableBasicAuth==`false`].[branchName,stage]'
```

## Architecture Patterns

### Protected Staging Environment

```
Developer
    ↓
Git Push (feature branch)
    ↓
Amplify Build
    ↓
Preview URL (basic auth protected)
    ↓
Review → Merge to main
    ↓
Production (public or auth-gated)
```

### Secure SaaS Application

```
User
    ↓
Amplify Hosting (React/Vue/etc)
    ↓
Amplify Auth (Cognito)
    ↓
API Gateway / AppSync
    ↓
Lambda / DynamoDB
```

## Security Checklist

- [ ] Password protection on non-production branches
- [ ] Webhooks secured and rotated
- [ ] Build timeout configured
- [ ] Auto-preview disabled (if not needed)
- [ ] Custom domain with SSL
- [ ] Access logs enabled
- [ ] Amplify Auth for protected content
- [ ] Environment variables use secrets
- [ ] Build notifications configured

## Related Resources

- [Amplify Hosting Security](https://docs.aws.amazon.com/amplify/latest/userguide/security.html)
- [Access Control](https://docs.aws.amazon.com/amplify/latest/userguide/access-control.html)
- [Amplify Auth](https://docs.amplify.aws/lib/auth/getting-started/)
