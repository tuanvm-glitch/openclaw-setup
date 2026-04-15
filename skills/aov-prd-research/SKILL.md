---
name: aov-prd-research
description: Research and gather insights before writing a PRD — feature context, similar features, codebase, Shopify platform, competitive analysis
trigger: "research prd"
---

# AOV PRD Research Skill

When the user says "research prd <feature>", "research feature <feature>", or "analyze feature <feature>", use `claude_code_start`:

## Prompt Template

```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

You are the Product Owner agent doing RESEARCH before writing a PRD for: {feature_name}

Instructions:
1. Read .claude/skills/prd-research/SKILL.md for the full research process
2. Read .claude/agents/product-owner.md for product context
3. Read CLAUDE.md and memory/MEMORY.md for feature catalog

Execute ALL 6 research phases:

Phase 1: Feature Context
- Determine feature ID range (2.x/3.x/4.x/5.x) and category
- Check if PRD already exists in docs/prd/
- Identify admin menu location and sibling features

Phase 2: Similar Features
- Read 2-3 PRDs from same category in docs/prd/
- Note patterns, structure quality, reusable elements

Phase 3: Codebase Exploration
- Search extensions/ for relevant extension types
- Search packages/functions/src/ for similar services/repos
- Search packages/assets/src/ for similar pages/components

Phase 4: Shopify Platform
- Identify correct Shopify technology (UI Extension / Function / API)
- Check extension targets and limitations
- Determine if Plus required

Phase 5: Competitive & UX
- Search for similar features in other Shopify apps
- Identify standard UX patterns and best practices

Phase 6: Design Direction
- Admin editor layout (config sections, field types)
- Checkout preview (positions, variants)
- Applicable conditions and edge cases

Output: Save Research Brief to docs/research/{feature-slug}-research.md
Include Section 7 "PRD Section Inputs" with draft content for WHO, WHY, WHAT.
Include Open Questions for PO at the end.
```

## Monitoring

1. Poll `claude_code_status` every 60 seconds
2. When complete, send Research Brief summary + key findings to Telegram
3. Highlight any Open Questions that need PO decision
