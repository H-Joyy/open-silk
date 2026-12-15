# OpenSilk Lint

<!-- [2026-12-14 10:22 PM Johnny Chu - Chu Hoàng Anh] LINT-06 -->

OpenSilk Lint turns a mistake we already understand into a rule a machine can check, so nobody pays to find it again. It reads code and raises questions. Tests still prove behaviour.

The rules, schema and checker live in [bizcity-platform](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/standard/BIZCITY-LINT-v1.md) (standard `bizcity_lint@1`, in Vietnamese). This repo only keeps its policy, `bizcity.lint.json`, and its debt file, `tools/lint/no.json`.

## Quickstart

```bash
git clone https://github.com/hoanganh8389/bizcity-platform ../bizcity-platform
pnpm install
node tools/kiem-lint.mjs --changed origin/main   # before you open a pull request
node tools/kiem-lint.mjs                         # the whole repo
```

Set `BIZCITY_PLATFORM_DIR` if your copy of bizcity-platform is somewhere else.

<!-- [2026-12-15 01:40 PM Johnny Chu - Chu Hoàng Anh] LINT-13 -->

`pnpm test` runs Lint on the whole repo for you, and CI runs `pnpm test`. Warnings from the rules are printed and never fail the run. A run that fails, is blocked or could not measure does fail it. If bizcity-platform is not next to the repo, the step prints `SKIP — chưa đo Lint, KHÔNG phải đạt` and the rest of `pnpm test` goes on: that is not a pass, so clone bizcity-platform before you open a pull request. In CI (`CI=true`) a missing bizcity-platform fails the run.

| Result | Meaning |
|---|---|
| exit 0, no ⚠ | no new finding |
| exit 0 with ⚠ | a new finding from a warning-only rule: fix it, or say why not in the pull request |
| exit 1 | failed, blocked or not measured. None of these is a pass |
| exit 2 | bizcity-platform was not found |

## Rules

| Rule | Looks for |
|---|---|
| LINT-001 `no-self-proving-tests` | a test that compares a result with itself, or with a value the test made up |
| LINT-002 `no-duplicate-persisted-payload` | the same large payload stored in two places without a reason |
| LINT-003 `no-volatile-prompt-prefix` | a timestamp or random ID at the start of a prompt, which defeats prompt caching |
| LINT-004 `no-unscoped-resource-mutation` | an update or delete on tenant data with no visible tenant boundary |
| LINT-005 `no-redundant-api-copy` | an API description that only repeats the field name |

All five are in **shadow**: they warn and never block a merge. `node ../bizcity-platform/tools/lint.mjs rules LINT-004` shows what a rule detects, what it cannot see, and how to fix a finding.

LINT-004 trusts tables with `FORCE ROW LEVEL SECURITY` in the migrations. The proof that the database really refuses another tenant is in tests, `packages/platform/test/lint004-tenant-deny.test.mjs` and `packages/server/test/at16-isolation.test.mjs`, not in this checker.

## New apps

<!-- [2026-12-14 11:11 PM Johnny Chu - Chu Hoàng Anh] LINT-12 -->

Apps created from `templates/` or `examples/personal-assets` already have the policy and an empty debt file. Keep bizcity-platform and open-silk next to the app, run `pnpm install` in open-silk (the checker borrows its TypeScript), then run `node ../bizcity-platform/tools/lint.mjs check --repo . --changed origin/main`.

## When a rule is wrong

A false alarm becomes a "good" example in the rule's vectors, and a missed bug becomes a "bad" one, both by pull request to bizcity-platform. Do not edit `tools/lint/no.json` by hand.

## AI review

Off by default. No source code leaves your machine, and `bizcity.lint.json` here does not allow it.
