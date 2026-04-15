---
name: aov-prd-full
description: Full PRD creation flow - research, write PRD, generate images, push to Notion
trigger: "create prd"
---

# AOV Full PRD Creation Flow

When the user says "create prd <feature>" or "create prd for <feature>", execute the complete PRD pipeline:

## Pipeline

```
research → write PRD → generate images → update PRD with image paths → push to Notion
```

## Execution Steps

### Step 0: Research (mandatory)
Use `claude_code_start` with prompt:
```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

Research before writing a PRD for "{feature_name}".

1. Read .claude/skills/prd-research/SKILL.md for the full research process
2. Execute all 6 research phases:
   - Feature context (ID, category, siblings)
   - Similar features (read 2-3 PRDs)
   - Codebase exploration (extensions, services, pages)
   - Shopify platform (API/extension type, limitations)
   - Competitive & UX research
   - Design direction (admin editor, checkout preview, edge cases)
3. Save Research Brief to docs/research/<feature-slug>-research.md
4. Include "PRD Section Inputs" with draft content for WHO, WHY, WHAT
```
Wait for completion. Note the research brief path.

### Step 1: Write PRD
Use `claude_code_start` with prompt:
```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

Write a complete PRD for "{feature_name}".

1. Read the Research Brief at {research_brief_path}
2. Read .claude/agents/product-owner.md and .claude/skills/prd-writing/SKILL.md
3. Use the Research Brief's "PRD Section Inputs" as primary input
4. Write PRD following WHO → WHY → WHAT → Acceptance Criteria → Out of Scope
5. Include image placeholders
6. Save to docs/prd/<id>-<name>.md

Use business language only. No implementation details.
```
Wait for completion. Note the PRD file path.

### Step 2: Generate Images
Use `claude_code_start` with prompt:
```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

Generate all mockup images for "{feature_name}" PRD.

1. Read the PRD at {prd_file_path}
2. Read .claude/skills/polaris-figma-tokens/SKILL.md and .claude/skills/checkout-figma-tokens/SKILL.md
3. Create HTML mockups in docs/html-sources/:
   - flow-overview.html (1200x820)
   - entry-point.html (1200x700)
   - editor.html (1200x900+)
   - checkout-preview.html (if applicable)
4. Convert each via html2png.dev API
5. Save PNGs to docs/images/<feature>/
6. Update the PRD file with correct image paths
```
Wait for completion.

### Step 3: Push to Notion
Use `claude_code_start` with prompt:
```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

Push the PRD to Notion:
npm run push-prd-task -- {prd_file_path}

Report success or failure.
```
Wait for completion.

## Progress Updates

After each step, send Telegram message:
- Step 0 done: "Research complete: {research_brief_path} — {N} key findings"
- Step 1 done: "PRD written: {file_path}"
- Step 2 done: "Images generated: {N} images created"
- Step 3 done: "Pushed to Notion: {notion_url}"
- Final: "PRD creation complete for {feature_name}!"
