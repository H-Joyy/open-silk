# PHASE-008 · 20 — Baseline (SUC-00)

<!-- [2026-12-15 02:50 PM Johnny Chu - Chu Hoàng Anh] PHASE-008 SUC-00 — measured baseline at fixed commits, with the commands that rerun it -->

All numbers were measured on 2026-12-15 on a developer machine. They are `LOCAL_ONLY`: GitHub Actions did not run (§5). The commits are open-ketoan `e950e3cb6`, open-silk `d51f6d29`, bizcity-platform `6b23649` and open-cake `81a3d95`. Where a number is a proxy, this file says so. Nothing in it is a compliance percentage.

## 1. Framework adoption (open-ketoan → `@bizcity/web-shell`)

These are imports of a Silk subpath compared with imports of the app's own copy of the same capability. The command is `grep` over `apps/`, `modules/` and `packages/` (`.ts` / `.tsx`); the "Measured by" column says when a number came from a narrower search.

| Capability | Silk subpath imports (files) | App-copy imports (files) | Measured by |
|---|---|---|---|
| i18n | `i18n` 76 | — | grep |
| GRID | `data-grid` **0** | `@/components/DataGrid` 122 (+ `BangNho` 89) | grep |
| LIST | `list-actions` **0** | `ThanhDanhSach` 93, `useChonDong` 68, `useNutBang` 91 | audit (JSX / call count) |
| FILTER / SCOPE | `filter-kit` **0**, `scope-selector` 2 (one wrapper + its test path) | `FilterLayout` 52, `BranchSelect` 33, `useBoLoc` 62 | audit |
| DIALOG | `dialog-host` 4 | `Modal` 153, `NganTruot` 5 | audit |
| LOCALE | `form-kit` / `format` / `date-model` **0** | `@/lib/format` 143, `NgayInput` 83, `NumInput` 31 | audit |
| DOCUMENT | `document-kit` **0**, `line-grid` 2 | `KhungPhieu` / `DocSheet` 4, `BangDong` 9 | audit |
| SHELL | `nav-kit` / `dock-kit` / `slots` **0**; `ui-kit` 2 | `layout/*` (all app) | audit |
| Other | `notify-bell` 2, `inspector-bar` 2, `screen-css` 1 | — | grep |

**Reuse coverage (definition in [README](README.md)) is not computed yet.** Its denominator, "use sites where an equivalent **released** capability exists", needs the per-behaviour decisions in [10](10-CAPABILITY-MAP.md) to be approved first. What can honestly be said today: for GRID, LIST, LOCALE and DOCUMENT, released Silk covers most behaviour, and the app uses 0 % of it.

## 2. Duplication proxy (open-ketoan tool, not a framework-adoption score)

Command: `node scripts/view-framework/do-view-framework.mjs` (PHASE-047's tool; indicator only).

| Measure | Value |
|---|---|
| Files / screens scanned | 732 / 430 |
| Screens with no hand-built dialog, no raw `<table>`, no internal import ("manSach") | 358 / 430 = 83.3 % |
| Files with raw `<table>` / count | 86 / 177 |
| Files with a hand-built modal / count | 9 / 13 |
| `DataGrid` uses / `@ketoan/ui-kit` uses | 180 / 95 |
| Hard-coded hex colours / inline `style` | 583 / 4 653 |

This proxy improved fast under PHASE-047: it was 49.9 % on `9b20a897` on 2026-12-14. But "manSach" counts screens that route through the **app's** frame. That frame is itself a copy of Silk ([10 §0](10-CAPABILITY-MAP.md)). A screen can be "manSach" and still be served 100 % by duplicated generic code. PHASE-008 therefore needs its own adoption measure (§6).

## 3. i18n debt

Command: `node ../bizcity-platform/tools/i18n-check.mjs check --repo <repo>`.

| Repo | Debt counted | Ledger | New | Moved | Retired | Verdict |
|---|---|---|---|---|---|---|
| open-silk | 676 | 676 | 0 | 0 | 0 | PASS |
| open-ketoan | 23 400 | 22 575 | **1 447** | 97 | 622 | **FAIL** |

**open-ketoan `main` fails its own SC-UI-5 gate.**
- The 1 447 new findings are not a tool-version effect: the bizcity-platform tool as of `6adb31fe` (before the ledger was written on 2026-12-15 00:56) gives the same numbers.
- 114 merges landed after the ledger was last written.
- By area: `modules/nhan-su` 822, `features/catalog` 199, `phan-he/mua-hang` 122, `features/vouchers` 122, `modules/pos` 52, `phan-he/kho` 52, and the rest under 15 each.
- The gate is a local pre-push and conformance check. With CI down (§5), nothing enforces it at merge.
- This phase does not change the app's ledger; see README Q008-5.

## 4. OpenSilk Lint

Command: `node ../bizcity-platform/tools/lint.mjs check --repo <repo>`.

| Repo | Files | Findings | New | Note |
|---|---|---|---|---|
| open-ketoan | 2 350 | 0 | 0 | 1 write on an unknown table (inconclusive); semantic layer not run |
| open-silk | 822 | 0 | 0 | 2 writes on unknown tables (inconclusive); semantic layer not run |

The five current rules (LINT-001…005) say nothing about UI duplication. The adoption rule proposed in §6 would be new.

## 5. CI

`gh run list -R hoanganh8389/open-silk`: the three most recent `ci` runs on 2026-12-15 concluded `failure`. The `test` job has **0 steps**, which means the job never started; it is not a test failure. Until that changes:
- every result in this phase is `LOCAL_ONLY`;
- a release needs an owner-approved local equivalent (README §5).

## 6. What SUC-08 will measure (proposal; schema reuse, no second store)

| Metric | Definition | Baseline |
|---|---|---|
| Reuse coverage | eligible use sites served by released Silk or a thin adapter, divided by use sites where an equivalent released capability exists | NOT MEASURED (needs approved decisions) |
| Generic duplication | distinct unapproved generic implementations in the consumer that overlap a Silk capability (not JSX element counts) | 8 capability groups have an independent app copy ([10](10-CAPABILITY-MAP.md)); per-symbol inventory in SUC-08 |
| Copy drift | lines changed since 2026-12-08 in app files that Silk copied (`DataGrid.tsx`, `ui.tsx` `Modal` / `Field` / `NumInput`, `NgayInput.tsx`, `lib/format.ts`, `filters.tsx`, `layout/*`) | NOT MEASURED; first number in SUC-08 |
| Adapter weight | lines and responsibilities per facade file | NOT MEASURED |
| i18n debt | §3 | ketoan 23 400 (FAIL, +1 447); silk 676 |

**How it gets enforced.** It goes in **bizcity-platform** as a candidate rule (R-LINT-9: a universal rule lives there). The rule flags an import of a registered app copy where the Silk capability is released. It starts in shadow (warning only) with vectors: ≥ 2 bad cases, ≥ 3 good cases, including "looks like a copy but is a domain renderer". Rows land in the existing Evidence Ledger (`bizcity_verification_run@1`). There is no new store and no blocking before the rule reaches "verified" (R-LINT-5).

## 7. Rerun

```bash
# open-ketoan (clean checkout of origin/main)
node scripts/view-framework/do-view-framework.mjs
grep -rhE "from +['\"][^'\"]*web-shell[^'\"]*['\"]" apps modules packages --include=*.ts --include=*.tsx | grep -oE "['\"][^'\"]*web-shell[^'\"]*['\"]" | sort | uniq -c
grep -rlE "from ['\"]@/components/DataGrid['\"]" apps modules packages | wc -l
node ../bizcity-platform/tools/i18n-check.mjs check --repo .
node ../bizcity-platform/tools/lint.mjs check --repo .
# open-silk
node ../bizcity-platform/tools/i18n-check.mjs check --repo .
gh run list -R hoanganh8389/open-silk --limit 3
```
