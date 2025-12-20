# Amazon Cognito

**AWS Service Page**: https://aws.amazon.com/cognito/

## Overview

Amazon Cognito provides authentication, authorisation, and user management. The Hosted UI and public API endpoints are internet-accessible, making them potential targets for abuse.

## How It Is Accessed

| Component | Access Method |
|-----------|---------------|
| **Hosted UI** | `https://domain.auth.region.amazoncognito.com` |
| **User Pool API** | `https://cognito-idp.region.amazonaws.com` |
| **Identity Pool API** | `https://cognito-identity.region.amazonaws.com` |
| **Custom domain** | `https://auth.example.com` (via CloudFront) |

### Public Operations

These operations can be called without authentication:
- `SignUp`
- `ConfirmSignUp`
- `InitiateAuth`
- `ForgotPassword`
- `ConfirmForgotPassword`
- `ResendConfirmationCode`

## Access Restriction Methods

### App Client Configuration

```bash
# Disable self-registration
aws cognito-idp update-user-pool \
  --user-pool-id eu-west-1_xxxxx \
  --admin-create-user-config AllowAdminCreateUserOnly=true
```

### OAuth/OIDC Settings

```bash
# Configure app client with restrictive settings
aws cognito-idp update-user-pool-client \
  --user-pool-id eu-west-1_xxxxx \
  --client-id xxxxx \
  --allowed-o-auth-flows code \
  --allowed-o-auth-scopes openid email profile \
  --callback-urls '["https://app.example.com/callback"]' \
  --logout-urls '["https://app.example.com/logout"]' \
  --supported-identity-providers COGNITO \
  --allowed-o-auth-flows-user-pool-client
```

### Prevent Token Leakage

- Use `code` flow, not `implicit` flow
- Enable PKCE for public clients
- Short token expiration times

```bash
aws cognito-idp update-user-pool-client \
  --user-pool-id eu-west-1_xxxxx \
  --client-id xxxxx \
  --token-validity-units '{
    "AccessToken": "hours",
    "IdToken": "hours",
    "RefreshToken": "days"
  }' \
  --access-token-validity 1 \
  --id-token-validity 1 \
  --refresh-token-validity 7
```

### MFA Enforcement

```bash
aws cognito-idp set-user-pool-mfa-config \
  --user-pool-id eu-west-1_xxxxx \
  --mfa-configuration ON \
  --software-token-mfa-configuration Enabled=true
```

### Advanced Security Features

```bash
aws cognito-idp update-user-pool \
  --user-pool-id eu-west-1_xxxxx \
  --user-pool-add-ons AdvancedSecurityMode=ENFORCED
```

Features:
- Risk-based adaptive authentication
- Compromised credentials detection
- Account takeover protection

### Lambda Triggers for Validation

```python
# Pre Sign-up Lambda to validate/restrict registration
def lambda_handler(event, context):
    email = event['request']['userAttributes'].get('email', '')

    # Only allow specific domains
    allowed_domains = ['company.com', 'partner.com']
    domain = email.split('@')[-1]

    if domain not in allowed_domains:
        raise Exception("Registration not allowed for this email domain")

    event['response']['autoConfirmUser'] = False
    return event
```

```bash
aws cognito-idp update-user-pool \
  --user-pool-id eu-west-1_xxxxx \
  --lambda-config PreSignUp=arn:aws:lambda:region:account:function:validate-signup
```

### WAF for Hosted UI

When using a custom domain (backed by CloudFront):

```bash
aws wafv2 associate-web-acl \
  --web-acl-arn arn:aws:wafv2:us-east-1:account:global/webacl/cognito-waf/id \
  --resource-arn arn:aws:cloudfront::account:distribution/EXAMPLEID
```

## EDoS Mitigation

### Cost Vectors

| Vector | Cost | Risk |
|--------|------|------|
| **Monthly Active Users** | $0.0055/MAU (50K+) | Medium |
| **Advanced Security** | $0.050/MAU | High if enabled |
| **SMS MFA** | Per-message SNS cost | High |
| **Email delivery** | Free (SES required for custom) | Low |
| **SAML/OIDC federation** | $0.015/MAU | Low |

**Critical**: Advanced Security at $0.05/MAU means 1 million fake signups = $50,000.

### Rate Limiting

Cognito has built-in quotas:

| Operation | Default Quota |
|-----------|---------------|
| UserAuthentication | 120/second |
| UserCreation | 50/second |
| UserPoolClientAuthentication | 120/second |

Request increases carefully:

```bash
aws service-quotas request-service-quota-increase \
  --service-code cognito-idp \
  --quota-code L-XXXXXX \
  --desired-value 100
```

### Prevent Fake Signups

```python
# Pre Sign-up Lambda with CAPTCHA verification
def lambda_handler(event, context):
    captcha_token = event['request']['clientMetadata'].get('captchaToken')

    # Verify with reCAPTCHA/hCaptcha
    if not verify_captcha(captcha_token):
        raise Exception("CAPTCHA verification failed")

    return event
```

### Email/Phone Verification

```bash
# Require email verification
aws cognito-idp update-user-pool \
  --user-pool-id eu-west-1_xxxxx \
  --auto-verified-attributes email \
  --verification-message-template '{
    "DefaultEmailOption": "CONFIRM_WITH_CODE"
  }'
```

### Monitoring

```bash
# Sign-in failures alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "Cognito-HighSignInFailures" \
  --namespace AWS/Cognito \
  --metric-name SignInSuccesses \
  --dimensions Name=UserPool,Value=eu-west-1_xxxxx Name=UserPoolClient,Value=xxxxx \
  --statistic Sum \
  --period 300 \
  --threshold 100 \
  --comparison-operator LessThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:region:account:alerts

# Token refresh rate
aws cloudwatch put-metric-alarm \
  --alarm-name "Cognito-HighTokenRefresh" \
  --namespace AWS/Cognito \
  --metric-name TokenRefreshSuccesses \
  --dimensions Name=UserPool,Value=eu-west-1_xxxxx \
  --statistic Sum \
  --period 300 \
  --threshold 10000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:region:account:alerts
```

### CloudTrail for Audit

```bash
# Cognito API calls are logged in CloudTrail
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventSource,AttributeValue=cognito-idp.amazonaws.com \
  --max-results 20
```

## Detection

```bash
# List user pools
aws cognito-idp list-user-pools --max-results 60 \
  --query 'UserPools[*].[Id,Name]' \
  --output table

# Check user pool configuration
aws cognito-idp describe-user-pool \
  --user-pool-id eu-west-1_xxxxx

# Check for open registration
aws cognito-idp describe-user-pool \
  --user-pool-id eu-west-1_xxxxx \
  --query 'UserPool.AdminCreateUserConfig.AllowAdminCreateUserOnly'

# List app clients
aws cognito-idp list-user-pool-clients \
  --user-pool-id eu-west-1_xxxxx
```

## Architecture Patterns

### Secure Public Application

```
User
    ↓
Hosted UI (custom domain)
    ↓
WAF (rate limiting)
    ↓
Cognito User Pool
    ↓
Pre Sign-up Lambda (CAPTCHA, domain validation)
    ↓
Post Confirmation Lambda (onboarding)
```

### Enterprise SSO

```
User
    ↓
Corporate IdP (Okta, Azure AD)
    ↓
Cognito (SAML/OIDC federation)
    ↓
Application
```

### Machine-to-Machine

```
Service A
    ↓
Client Credentials Grant
    ↓
Cognito (Resource Server)
    ↓
Service B (validates JWT)
```

## Security Checklist

- [ ] Self-registration disabled (or validated via Lambda)
- [ ] MFA enforced for sensitive applications
- [ ] Advanced Security Features enabled
- [ ] Strong password policy configured
- [ ] Token expiration times minimised
- [ ] OAuth flows restricted to `code` with PKCE
- [ ] Callback URLs limited to known domains
- [ ] Pre Sign-up Lambda for additional validation
- [ ] WAF on custom domain
- [ ] CloudWatch alarms for authentication patterns
- [ ] Regular review of app client configurations

## Related Resources

- [Cognito Security](https://docs.aws.amazon.com/cognito/latest/developerguide/security.html)
- [Advanced Security Features](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pool-settings-advanced-security.html)
- [Lambda Triggers](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-identity-pools-working-with-aws-lambda-triggers.html)
