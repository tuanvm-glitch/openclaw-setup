---
name: aov-security
description: Security audit for auth, payment, IDOR, webhooks
trigger: "audit security"
---

# AOV Security Auditor Skill

When the user says "audit security" or similar, use `claude_code_start`:

## Prompt Template

```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

Perform a comprehensive security audit:

1. Authentication & Authorization:
   - Session token validation
   - Shopify HMAC verification on all endpoints
   - Missing auth on public routes

2. IDOR Prevention:
   - shopId scoping on ALL Firestore queries
   - User can't access other shop's data

3. Data Protection:
   - PII exposure in logs or responses
   - Customer email/phone/address protection

4. Webhook Security:
   - HMAC verification on all webhook handlers
   - Response within 5 seconds
   - Idempotency handling

5. Shopify App Requirements:
   - No hardcoded API keys
   - Proper OAuth flow
   - CSP headers

Report vulnerabilities with severity (Critical/High/Medium/Low) and specific fixes.
```

## Monitoring

1. Poll `claude_code_status` every 60 seconds
2. When complete, send security audit report
