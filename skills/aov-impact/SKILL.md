---
name: aov-impact
description: Analyze change impact and provide merge recommendation
trigger: "analyze impact"
---

# AOV Impact Analysis Skill

When the user says "analyze impact" or similar, use `claude_code_start`:

## Prompt Template

```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

Analyze the impact of current changes for merge readiness:

1. Identify all changed files (git diff)
2. Map affected areas:
   - Backend services and repositories
   - Frontend components and pages
   - Shopify extensions
   - Database operations
   - API endpoints

3. Risk assessment:
   - Breaking changes
   - Data migration needs
   - Backward compatibility
   - Affected user flows

4. Testing coverage:
   - Which areas have test coverage
   - Which areas need manual testing

Final recommendation: READY / NEEDS WORK / BLOCKED
With specific reasons and action items.
```

## Monitoring

1. Poll `claude_code_status` every 60 seconds
2. When complete, send merge recommendation with verdict
