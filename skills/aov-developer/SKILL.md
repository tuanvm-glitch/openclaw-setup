---
name: aov-developer
description: Implement features following the plan and Avada Coding Standards
trigger: "implement"
---

# AOV Developer Skill

When the user says "implement <name>" or similar, use `claude_code_start` to launch a Claude Code session:

## Prompt Template

```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

Implement the feature: {feature_name}

Follow these standards:
- Read CLAUDE.md for architecture and coding rules
- Handlers orchestrate only, Services contain business logic, Repositories handle ONE collection each
- Use early returns, small functions, JSDoc for public functions
- Response format: {success, data, error}
- Use Promise.all for parallel operations
- Always scope Firestore queries by shopId

If a plan file exists (from planner), follow it. Otherwise, find the PRD in docs/prd/ and implement accordingly.
```

## Monitoring

1. Poll `claude_code_status` every 60 seconds
2. Send progress updates showing current file being modified
3. When complete, send summary of changes made
