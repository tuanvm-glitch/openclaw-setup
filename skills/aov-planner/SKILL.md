---
name: aov-planner
description: Research codebase + PRD and create implementation plans for AOV.AI features
trigger: "plan feature"
---

# AOV Planner Skill

When the user says "plan feature <name>" or similar, use the `claude_code_start` tool to launch a Claude Code session with this prompt:

## Prompt Template

```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

You are the planner agent. Research the codebase and create a comprehensive implementation plan for: {feature_name}

Steps:
1. Find the relevant PRD in docs/prd/ matching the feature name
2. Read the PRD thoroughly
3. Explore existing code patterns in packages/functions/src/ and packages/assets/src/
4. Read CLAUDE.md for coding standards
5. Create a detailed plan with:
   - Architecture decisions
   - Files to create/modify
   - Implementation checklist
   - Dependencies and risks

Output the plan in markdown format.
```

## Monitoring

1. After starting the job, poll `claude_code_status` every 60 seconds
2. Send brief progress updates to the user
3. When complete, fetch output with `claude_code_output` and send the plan summary
