---
name: aov-develop-full
description: Full 6-step development flow - planner, developer, tester, reviewer, performance, impact
trigger: "develop feature"
---

# AOV Full Development Flow

When the user says "develop feature <name>", execute the complete 6-agent pipeline sequentially. Each step's output feeds into the next.

## Pipeline

```
planner → developer → tester → reviewer → performance → impact
```

## Execution Steps

### Step 1: Plan (planner)
Use `claude_code_start` with prompt:
```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell
You are the planner agent. Find the PRD for "{feature_name}" in docs/prd/, research the codebase, and create a detailed implementation plan. Read CLAUDE.md for standards. Output a markdown plan with architecture, files to modify, and checklist.
```
Wait for completion. Save output as `plan_output`.

### Step 2: Implement (developer)
Use `claude_code_start` with prompt:
```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell
Implement "{feature_name}" following this plan:
{plan_output}

Follow CLAUDE.md standards: handlers orchestrate, services for logic, repos per collection. Use early returns, Promise.all, JSDoc. Response format: {success, data, error}.
```
Wait for completion. Save output as `dev_output`.

### Step 3: Test (tester)
Use `claude_code_start` with prompt:
```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell
Test the implementation of "{feature_name}". Run lint, tests, and build. Check acceptance criteria from the PRD. Report pass/fail with details.
```
Wait for completion. Save output as `test_output`.

### Step 4: Review (code-reviewer)
Use `claude_code_start` with prompt:
```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell
Review the code changes for "{feature_name}" (use git diff). Check Avada standards, security, performance, Shopify best practices. Output PASS/NEEDS WORK/BLOCKED with issues.
Test results context: {test_output}
```
Wait for completion. Save output as `review_output`.

### Step 5: Performance (performance-reviewer)
Use `claude_code_start` with prompt:
```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell
Audit performance of "{feature_name}" changes. Check Firestore efficiency, async patterns, function configs, frontend rendering. Report Critical/Warning/Info issues.
Review context: {review_output}
```
Wait for completion. Save output as `perf_output`.

### Step 6: Impact (impact-analyzer)
Use `claude_code_start` with prompt:
```
Working directory: /Users/vumanhtuan/aov-ai-checkout-upsell
Final impact analysis for "{feature_name}". Map all affected areas, assess risks, check test coverage.
Performance context: {perf_output}

Provide final merge recommendation: READY / NEEDS WORK / BLOCKED with specific reasons.
```
Wait for completion. Send final verdict to user.

## Progress Updates

After each step completes, send a Telegram message:
- Step 1 done: "Plan created for {feature_name}"
- Step 2 done: "Implementation complete. {N} files changed."
- Step 3 done: "Tests: {pass}/{total} passed. Build: OK/FAIL"
- Step 4 done: "Review: {PASS/NEEDS WORK/BLOCKED}"
- Step 5 done: "Performance: {N} issues found"
- Step 6 done: "FINAL VERDICT: {READY/NEEDS WORK/BLOCKED}"
