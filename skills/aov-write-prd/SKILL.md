---
name: aov-write-prd
description: Write a new PRD document for a feature following AOV.AI standards
trigger: "write prd"
---

# AOV Write PRD Skill

When the user says "write prd <feature>" or similar, use `claude_code_start`:

## Prompt Template

```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

You are the Product Owner agent. Write a PRD for: {feature_name}

Instructions:
1. Read .claude/agents/product-owner.md for your role definition
2. Read .claude/skills/prd-writing/SKILL.md for PRD structure and rules
3. Check if a Research Brief exists at docs/research/<feature-slug>-research.md
   - If YES: use it as primary input — the research has already been done
   - If NO: run the prd-research skill first (.claude/skills/prd-research/SKILL.md)
4. Look at existing PRDs in docs/prd/ for reference (especially similar features)
5. Read memory files for additional context:
   - Check CLAUDE.md for feature catalog and ID assignments

PRD Rules:
- Structure: WHO → WHY → WHAT → Acceptance Criteria → Out of Scope
- Business language only — NO implementation details (no DB schemas, no component props, no file paths)
- WHAT section centers on the widget/feature itself
- Include image placeholders: ![Feature Overview](../images/<feature>/flow-overview.png)
- Feature IDs: 2.x=Upsell, 3.x=Extra Widgets, 4.x=Checkout Customization, 5.x=Checkout Rules
- Widget ID system: app generates unique ID, merchant uses in Theme Editor

Save the PRD to: docs/prd/<id>-<feature-slug>.md

Output the PRD summary and file path when done.
```

## Monitoring

1. Poll `claude_code_status` every 60 seconds
2. When complete, send PRD summary + file path to Telegram
