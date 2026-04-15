---
name: aov-gen-prd-images
description: Generate HTML mockups and convert to PNG for PRD images
trigger: "generate prd images"
---

# AOV Generate PRD Images Skill

When the user says "generate prd images <feature>" or similar, use `claude_code_start`:

## Prompt Template

```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

Generate all mockup images for the PRD: {feature_name}

Instructions:
1. Read the PRD file in docs/prd/ for this feature
2. Read .claude/skills/polaris-figma-tokens/SKILL.md for admin page design tokens
3. Read .claude/skills/checkout-figma-tokens/SKILL.md for checkout preview tokens
4. Look at existing HTML sources in docs/html-sources/ for reference patterns

Images to create:
a) flow-overview.html (1200x820) — Feature Overview with Merchant Setup + Buyer Experience
   - Light background (white/slate gradient), NOT dark
   - Mini-screen mockups (120px height), browser chrome (3 dots)
   - 2 sections: Merchant Setup (indigo, 1-2-3) + Buyer Experience (emerald, A-B-C)

b) entry-point.html (1200x700) — Entry Point showing parent page with feature cards
   - Show card in context of parent page (Extra Widgets grid / Checkout Rules list)
   - Highlight the target feature card

c) editor.html (1200x900+) — Admin Editor
   - 2:1 ratio: Settings (left, 2fr) + Preview (right, 1fr)
   - ALL config settings visible in left column
   - Preview only in right column

d) checkout-preview.html — Widget in checkout context
   - Show full checkout page with sections (Contact, Delivery, Shipping, Payment, Order Summary)
   - Widget placed in correct position

For each HTML file:
1. Create in docs/html-sources/
2. Use Tailwind CSS via CDN
3. Convert via: POST https://html2png.dev/api/convert
   Body: {html, width, height, format:"png", deviceScaleFactor:2, delay:2000}
4. Download PNG to docs/images/<feature>/
5. Verify each PNG exists and is valid

Output list of created files and their paths.
```

## Monitoring

1. Poll `claude_code_status` every 60 seconds
2. Send update after each image is generated
3. When complete, send file list to Telegram
