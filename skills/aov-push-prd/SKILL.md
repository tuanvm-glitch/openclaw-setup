---
name: aov-push-prd
description: Push PRD to Notion task page
trigger: "push prd"
---

# AOV Push PRD to Notion Skill

When the user says "push prd <file>" or "push prd all", use `claude_code_start`:

## Prompt Template

```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

Push PRD to Notion: {file_or_all}

Run this command:
npm run push-prd-task -- {file_or_all}

Where {file_or_all} is either:
- A specific file: docs/prd/3.8-progress-bar.md
- Or: all (to push all PRDs)

Monitor the output. If successful, report the Notion page URL.
If it fails, analyze the error and suggest a fix.
```

## Monitoring

1. Poll `claude_code_status` every 30 seconds
2. When complete, send success/failure + Notion URL to Telegram
