---
name: aov-performance
description: Audit Firestore reads, async patterns, function configs for performance
trigger: "check performance"
---

# AOV Performance Reviewer Skill

When the user says "check performance" or similar, use `claude_code_start`:

## Prompt Template

```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

Audit the recent changes for performance issues:

1. Firestore Read/Write Efficiency:
   - Collection reads without limit
   - Reads inside loops (should use getAll/batch)
   - Missing compound query indexes

2. Async Patterns:
   - Sequential awaits that could be parallelized (Promise.all)
   - Missing error handling in async operations

3. Firebase Functions Config:
   - Over-provisioned memory/timeout
   - Cold start optimization
   - Proper region configuration

4. Frontend (if applicable):
   - Unnecessary re-renders
   - Missing memoization
   - Large bundle imports

Report with severity levels (Critical/Warning/Info) and specific fixes.
```

## Monitoring

1. Poll `claude_code_status` every 60 seconds
2. When complete, send performance audit summary
