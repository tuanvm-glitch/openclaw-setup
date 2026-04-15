---
name: aov-tester
description: Run tests, lint, build and validate code quality
trigger: "test the changes"
---

# AOV Tester Skill

When the user says "test the changes" or similar, use `claude_code_start`:

## Prompt Template

```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell

Run the full test and validation suite:

1. Run linting: check for ESLint errors
2. Run tests: npm test (if available)
3. Run build: verify the project builds without errors
4. Check for TypeScript errors
5. Verify acceptance criteria from the PRD (if applicable)

Report:
- Total tests passed/failed
- Lint errors found
- Build status
- Any issues that need attention
```

## Monitoring

1. Poll `claude_code_status` every 30 seconds (tests run faster)
2. When complete, send test results summary with pass/fail counts
