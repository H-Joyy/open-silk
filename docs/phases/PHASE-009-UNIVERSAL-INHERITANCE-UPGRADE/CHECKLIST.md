# PHASE-009 — Checklist

<!-- [2026-12-15 11:14 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-00 — trạng thái từng việc; một dòng một lát, cập nhật trong PR của lát đó -->

☐ not started · ◐ in progress · ☑ done (merged, with evidence) · ⊘ blocked

| Item | Slice | Deliverable | Status | PR / evidence |
|---|---|---|---|---|
| UIU-00 | A | refreshed audit, claims, ADR-0019, Q009 recorded, phase opened | ☑ | #735 |
| UIU-01a | A | inheritance profile as an optional `inheritance` field of `bizcity_release_manifest@1` (readers proven tolerant, ADR-0019 D2 / Q009-11), operation allowlist, shape vectors, source verifier `tools/kiem-ke-thua.mjs`, `dong-goi` embeds it, plan compares the managed block with the pinned digest | ☑ <!-- [2026-12-16 09:16 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-01a --> | PR of branch `phase-009/uiu-01a`; evidence run `20261216T022718446Z-9250b73fe1f1c569` (`uiu-01a-profile`, acceptance, 25/25) |
| UIU-01b | A | publisher authenticity beyond tag ↔ commit (signature / attestation of the release); first release carrying the profile | ☐ | needs a release decision (no tag from this phase until §10 gates pass) |
| UIU-02a | B | `bizcity upgrade plan` — read-only inventory of every workspace, pin classes, mixed versions, managed block, Silk index, Lint, plan digest (UIU-AT-01, 03 partial, 05 report) | ☑ <!-- [2026-12-16 12:05 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-02a --> | #736; evidence run `20261215T162947773Z-219b156eca861fb0` (acceptance, 8/8) |
| UIU-02b | B | `upgrade plan --to` with a verified release folder (reuse `checkRelease`), target pin diff, incompatibility = BLOCKED (UIU-AT-02, 03, 04) | ☑ <!-- [2026-12-16 12:50 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-02b --> | PR of branch `phase-009/uiu-02b`; evidence `uiu-02b-release` (acceptance) |
| UIU-02c | B | `upgrade apply --plan` on a clean dev worktree, journal, idempotent re-apply, `upgrade rollback` of owned files (UIU-AT-05, 07, 17) | ☑ <!-- [2026-12-16 08:58 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-02c --> | PR of branch `phase-009/uiu-02c`; evidence run `20261216T020930017Z-8498979290f16baa` (`uiu-02c-apply`, acceptance, 15/15) |
| UIU-03a | B | Platform template names `dupes` (Native Intake, REUSE / EVOLVE / CREATE / NO-OP) and `reconcile` (REPIN / REVIEW); profile pin moved to that commit; open-silk's own block synced (UIU-AT-06, 07) | ☑ <!-- [2026-12-16 09:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-03a --> | bizcity-platform #265 (`07fa723b`); PR of branch `phase-009/uiu-03a`; evidence run `20261216T034630074Z-cb93ea5274a49d24` (25/25); `kiem-ke-thua` ĐẠT against real checkouts |
| UIU-03b | B | consumer adoption: open-ketoan, open-cake, open-kiot get the synced block — one PR per repo (Q009-13) | ☑ <!-- [2026-12-16 11:01 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-03b --> | open-ketoan #1916 (`63efdb5e`), open-cake #54 (`6b762e7e`), open-kiot #48 (`af8f9484`) |
| UIU-03c | B | the four kits adopt the managed block (no markers today ⇒ explicit adoption, ADR-0019 D6) | ☐ | not requested yet |
| UIU-04a | B | `bizcity tool list / run`: pinned tool locator (cache → checkout at the pin → `git archive` of the pin), allowlisted operations and flags, explicit OK / NOT_FOUND / INVALID / BUDGET_TOO_SMALL / INDEX_STALE / DUPLICATES / REVIEW / UNSUPPORTED / UNAVAILABLE (UIU-AT-08, 11, 13) | ☑ <!-- [2026-12-16 11:20 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-04a --> | PR of branch `phase-009/uiu-04a`; evidence `uiu-04a-tool` (acceptance) |
| UIU-04b | B | managed block points agents at `bizcity tool run …` instead of a floating `../bizcity-platform` checkout — after the first release whose CLI has `tool` | ☐ | waits for a release |
| UIU-05 | B | Silk Ledger + Native Intake default in the managed workflow (UIU-AT-09, 10, 12) | ☐ | |
| UIU-06 | B | Trust tooling sync, baseline vs candidate failures, one `bizcity_verification_run@1` receipt (UIU-AT-14) | ☐ | |
| UIU-07 | C | S005-UC-1 `release check`, S005-UC-2 migration rehearsal on sanitised copies, recovery boundaries (UIU-AT-15…18, 21, 22) | ☐ | |
| UIU-08 | C | pilots: open-ketoan, open-cake, open-kiot, Starter app — owner-reviewed consumer PRs (UIU-AT-19, 20) | ☐ | |
| UIU-09 | D | scoreboard generated from receipts, close-out, release decision | ☐ | |

## Acceptance cases

UIU-AT-01…22 are defined in [README §11](README.md#11-uiu-08--cross-repo-pilot-existing--new). Each row above names the cases its slice must prove. A case counts only with a test or receipt; SKIP and UNKNOWN never count as PASS.

| Case | Status | Evidence |
|---|---|---|
| UIU-AT-01 | ☑ PASS | `packages/cli/test/upgrade.test.mjs` (read-only incl. `.git`, full workspace inventory); evidence run `uiu-02a-upgrade-plan` |
| UIU-AT-03 | ☑ PASS | mixed / floating / non-immutable pins detected (02a); with `--release`, every new pin is an exact release file with its sha256 / integrity (02b) |
| UIU-AT-05 | ☑ PASS | `apply` refuses a dirty tree, another HEAD / branch / app, other inputs (`UIU_PLAN_STALE`), an edited plan file (`UIU_PLAN_TAMPERED`), unknown provenance (`UIU_APPLY_NOT_ALLOWED`); nothing written, untracked work kept (`upgrade.test.mjs`) |
| UIU-AT-07 | ◐ partial | second `apply` ⇒ ALREADY_APPLIED, 0 bytes; already at target ⇒ NOTHING_TO_APPLY (open-ketoan pilot); init / managed-block sync repeat belongs to UIU-03 |
| UIU-AT-17 | ◐ partial | interrupted `apply` finishes from its journal (RESUMED); edits after apply are never overwritten by apply or rollback; interrupted install / migration belong to UIU-07 |
| UIU-AT-02 | ☑ PASS | tampered tarball, empty folder, manifest version ≠ `--to` ⇒ BLOCKED before any write (`upgrade.test.mjs`); real v0.9.0 assets with one byte changed ⇒ BLOCKED |
| UIU-AT-04 | ◐ partial | package missing from the target release ⇒ BLOCKED with where it is pinned; contract / API-surface incompatibility check belongs to UIU-07 |
| UIU-AT-06 | ◐ partial | <!-- [2026-12-16 09:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-03a --> Platform `agents-block --write` on git copies of open-ketoan, open-cake, open-kiot (origin/main): only `AGENTS.md` changed, every byte outside the block identical, line endings kept, a second write changes nothing; plan then shows agent_runtime CONFIGURED and guidance names project / dupes / reconcile. Real PRs (UIU-03b): open-cake and open-kiot changed only the template lines; open-ketoan had its own LINT-14 sentence inside the block, which the sync would have dropped — moved just after the block, nothing lost; its pre-push selfcheck showed 0 new red. PR-template sections were already equal to the template (no change) |
| UIU-AT-08 | ☑ PASS | <!-- [2026-12-16 11:20 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-04a --> no checkout / wrong origin / missing commit ⇒ UNAVAILABLE with the reason, nothing runs (CLI exit 1); verified cache keeps working with no checkout and no network; a tool missing at the pin ⇒ UNSUPPORTED (`toolchain.test.mjs`). Library index missing for the pinned core ⇒ INDEX_STALE, seen live: the Library has no open-silk 0.8.1 / 0.9.0 index yet |
| UIU-AT-11 | ◐ partial | BUDGET_TOO_SMALL from `silk.project` reaches the caller unchanged (live on open-ketoan: budget 40 ⇒ BUDGET_TOO_SMALL, card at 400 ⇒ OK); inherited-invariant completeness stays with `silk.mjs` (MAT-16b), measured in UIU-05 |
| UIU-AT-13 | ◐ partial | shell-like input is one argv, never run; instruction-like tool output is returned as data with a note; ids with `../`, files outside the app, extra flags and unknown operations ⇒ usage error. Consent and publication checks: UIU-05 |
| UIU-AT-09, 10, 12, 14…16, 18…22 | ☐ | — |
