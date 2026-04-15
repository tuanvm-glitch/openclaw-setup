---
name: aov-reviewer
description: Code review following Avada Development standards
trigger: "review the code"
---

# AOV Code Reviewer Skill

When the user says "review the code" or similar, use `claude_code_start`:

## Prompt Template

```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

Perform a comprehensive code review of recent changes (use git diff to identify them).

Review criteria (Avada Development Standards):
1. Architecture: handlers orchestrate only, services for logic, repos for data
2. Code quality: early returns, small functions, JSDoc, proper error handling
3. Security: HMAC verification, shopId scoping, no exposed PII
4. Performance: no Firestore reads in loops, use Promise.all, proper indexes
5. Shopify: prefer GraphQL, bulk ops for 500+ items, webhook < 5s response
6. Firebase: batch max 500, TTL for temp collections

Output format:
- PASS / NEEDS WORK / BLOCKED
- Issues found (Critical / Warning / Info)
- Specific file:line references
- Suggested fixes
```

## Monitoring

1. Poll `claude_code_status` every 60 seconds
2. When complete, send review verdict and issues summary
