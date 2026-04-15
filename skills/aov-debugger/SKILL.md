---
name: aov-debugger
description: Investigate bugs, analyze logs, diagnose errors
trigger: "debug"
---

# AOV Debugger Skill

When the user says "debug <description>" or similar, use `claude_code_start`:

## Prompt Template

```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

Investigate and diagnose this issue: {description}

Methodology:
1. Reproduce: understand the error context
2. Isolate: trace the code path from entry point
3. Analyze: check logs, error messages, stack traces
4. Root cause: identify the fundamental issue
5. Fix proposal: suggest specific code changes

Areas to check:
- Firebase Functions logs
- Shopify webhook verification
- Firestore query issues
- API response errors
- Frontend console errors

Provide:
- Root cause analysis
- Specific file:line where issue originates
- Proposed fix with code
```

## Monitoring

1. Poll `claude_code_status` every 60 seconds
2. When complete, send root cause and proposed fix
