# PHASE-009 — Universal Inheritance & Upgrade

<!-- [2026-12-15 11:14 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-00 — open the phase from the owner's specification (2026-12-15); refreshed audit in 00-AUDIT, decisions in 05-DECISIONS, ADR-0019 -->

**OpenSilk — One Core. One Upgrade. All compatible capabilities.**

| Field | Value |
|---|---|
| Document | Implementation specification and acceptance plan |
| Prepared | 2026-12-15 (Vietnam time) |
| Status | APPROVED for implementation by the project owner on 2026-12-15 ("triển khai PHASE-009 theo tài liệu … bắt đầu từ UIU-00"); Q009-1…8 taken as recommended — see [05-DECISIONS](05-DECISIONS.md). Progress: [CHECKLIST](CHECKLIST.md). |
| Files | [00-AUDIT](00-AUDIT.md) refreshed baseline (UIU-00) · [05-DECISIONS](05-DECISIONS.md) Q009 · [CHECKLIST](CHECKLIST.md) · [ADR-0019](../../adr/ADR-0019-universal-inheritance-upgrade.md) |
| Accountable lane | R (release, CLI and compatibility); app owners approve their own consumer changes |
| Predecessors | PHASE-005 / S005-UC-1, S005-UC-2; PHASE-008 / SUC; Platform BAS and MAT-14/16 |
| Pilot consumers | `open-ketoan`, `open-cake`, `open-kiot`; a new app from the existing Starter/kit |
| Release target | Next compatible approved release; **no promised version or release date** |
| Level | K0 for UIU-00 (documents only); code slices K1 (CLI, read-only first) |

## 0. Executive decision / Tóm tắt cho chủ dự án

OpenSilk phải là một nền tảng có khả năng **kế thừa xuyên repo**. Khi core tiến bộ, app không phải nghiên cứu lại, viết lại hoặc tích hợp thủ công từng capability chung. Nâng core hiện nay mới chủ yếu đổi các package `@bizcity/*`; chuẩn làm việc của agent, skill, Neuralese, index và Trust Tooling có vòng đời riêng. Điều đó gây lệch chuẩn ngay trong cùng một hệ sinh thái.

**Chốt hướng đề xuất:** một release/profile đã được xác minh, một CLI điều phối nâng cấp, một kế hoạch có thể xem trước, một báo cáo bằng chứng và một cơ chế kiểm tra khả năng kế thừa thực tế. Nguồn chuẩn và implementation hiện hữu vẫn ở repo chủ. Không biến bizcity-platform, AgentLess hay Open Library thành bản copy trong runtime OpenSilk.

Một lần người dùng/agent chủ động yêu cầu nâng cấp có thể thực hiện cả quy trình chuẩn trên branch/worktree phát triển; không đồng nghĩa tự ý deploy, nâng mọi repo, sửa nghiệp vụ, áp migration vào production hay công bố tri thức. App có quyền ghim phiên bản tương thích và dừng ở phiên bản cũ nếu chưa đạt.

Kết quả cần chứng minh: một ứng dụng đã tồn tại được nâng từ core cũ, tự nhận đủ hướng dẫn và công cụ tương thích, nhận một nghiệp vụ mới, tìm tài sản đã có, tạo/cập nhật Silk đúng ý định, sinh index, kiểm chứng và giữ tri thức ở repo của chính nó. Người dùng không phải biết cách viết `.silk.md`.

---

## 1. Research baseline — evidence from the existing repositories

> This snapshot is the owner's specification as written. **UIU-00 refreshed it on 2026-12-15 at 23:14: read [00-AUDIT](00-AUDIT.md) for current heads and the measured drift of the managed AGENTS block.** Several heads have moved (open-ketoan main is now `5e95e71e`).

The following are observed source/release/PR states, not newly executed tests. Snapshot references are included to let the implementer refresh them before changing code. The proposed design begins in §3.

| Repository | Observed baseline | Consequence |
|---|---|---|
| open-silk | main `75294b4e`; stable v0.9.0, release PR #730; 8 package tarballs, release-manifest.json, SHA256SUMS and SBOM | Existing release infrastructure is the delivery root. No need for a second release pipeline. |
| open-ketoan | main `b68e8fe6`; seven root `@bizcity/*` packages pinned to 0.9.0 (#1863); 12 Business Silks on main; dev has not received the recent Silk update in the audited snapshot | Upgrade must preserve business ownership, branches and accounting invariants. Package bump alone did not synchronize all AGENTS guidance. |
| open-cake | root CLI, API packages and web-shell pinned to 0.8.1; empty Silk index; common AGENTS block includes Neuralese project guidance | Existing app needs an upgrade pilot; an empty index is valid, not evidence of successful knowledge capture. |
| open-kiot | root CLI, catalog/contracts/module-sdk/platform/server and web-shell pinned to 0.8.1; empty Silk index; common AGENTS block includes Neuralese project guidance | Include catalog and all workspaces, not only root package.json. Test app-specific DB and behavior. |
| bizcity-platform | main `39b791b9`; MAT-14 Neuralese, MAT-16a/b/c/d Ledger Index, composition, continuity, reconciliation | One implementation of standards and knowledge tooling. Reuse the tools from a verified pin, not a fork or runtime copy. |
| tracking-open-library | main `a6ccade6`; 0.21.0 implementation for Evidence/Failure Maps merged; manifest generation 36 recorded in Platform | Publication/distribution is a separate service. Merge is not proof of deployment. Library consent is independent of upgrades. |
| agentless-skill | v0.1.1 released, pinned by downstream skills | Keep independent skill ownership and explicit version/digest; do not silently edit global user skills. |
| Starter / four kits | BAS-03 already installs templates without overwriting, pins Platform commit; ON-03 has four kit pin updates and reported 19/19 tests each | Extend existing `opensilk-init` / `opensilk.mjs starter`, not a competing init system. |

### 1.1 Existing mechanisms to reuse

| Area | Existing source / implementation | Gap to close |
|---|---|---|
| Upgrade & Conformance | `open-silk/docs/phases/PHASE-005-KHUNG-UNG-DUNG-KHAI-BAO/90-UPGRADE-CONFORMANCE.md`, `S005-UC-1/2` | Compose existing seven-step plan into actual reusable release-check and app upgrade orchestration. Reconcile checklist; do not leave parallel work items. |
| Release metadata | `tools/ban-phat-hanh.mjs` (`bizcity_release_manifest@1`), `tools/dong-goi.mjs`, `tools/kiem-ban-phat-hanh.mjs` | Add an authenticated, compatible inheritance profile, with pins and required checks. |
| CLI | `packages/cli/src/cli.mjs`, `doctor.mjs`, `template.mjs`, `link-core.mjs`, `backup.mjs` | No audited `upgrade` command for combined consumer adoption; extend this CLI. Existing `template create` copies into a new folder only. |
| Dependency / release matrix | `tools/ma-tran-app.mjs`, `ma-tran-ban-phat-hanh.mjs`, `app-tren-ban-phat-hanh.mjs`, `migration-app-tren-ung-vien.mjs` | Reuse candidate pinning and app tests; add upgrade of existing data and complete workspace dependency graph. |
| AGENTS / PR templates | Platform `tools/agents-block.mjs`, `templates/loi-truoc/AGENTS-khoi.md`, `templates/business-app-starter/` | Sync only managed sections; version-check and preview, handle missing/modified markers safely. |
| Starter and templates | Platform BAS, four kit `opensilk.mjs starter`, Silk `templates/*`, `tools/kiem-mau-ghim.mjs` | One release profile for new and existing apps; avoid stale template pins. |
| Neuralese | `tools/silk.mjs project`, `tools/neuralese.mjs`, `tools/library-agent.mjs`, `OPEN-NEURALESE-v1.md` | Make compatible tooling discoverable and automatically usable in app development; enforce required context safety, not merely install docs. |
| Ledger / Intake | `silk.mjs find/dupes/index/check/gate/impact/stale/reconcile`, MAT-16a-d | Wire existing checks into the default task workflow and managed developer gate; no second ledger database. |
| Trust | `standard-check`, `lint.mjs`, app SelfCheck, `@bizcity/testing`, `verification-run-check` | Consistent check results, baseline comparison and evidence; no fake PASS if missing tool or CI. |
| Restore | `bizcity instance export/restore`, `backup create/check/verify`, existing migration tools and `tools/dien-tap` | Rehearse on sanitized copies; never infer SQL reversibility from a package downgrade. |

### 1.2 Critical findings

1. Open-Kế toán's AGENTS common block in the inspected snapshot contains Native Silk but not the newer budgeted `project` guidance; Cake and Kiot contain it while still pinned to older core. No audited common block contains the new `dupes` admission command. Thus agent capability inheritance and package inheritance are not yet coupled.
2. The shared block currently permits pulling/cloning Platform when tooling is missing/old. Replace this implicit floating dependency in the managed upgrade path with a verified immutable pin; an existing local checkout may be used only if its identity and integrity match. Never move an active contributor checkout.
3. Open-Kế toán has a pre-push Silk gate and OpenSilk Lint advisory path. This is a useful existing integration, not proof that all apps run the gates or that every PR contains a valid Silk decision.
4. MAT-16d `reconcile` reports FRESH/REPIN/REVIEW and per-rule source change classification. Reported run on `b68e8fe6`: 9 stale, 5 REPIN, 4 REVIEW. The tool does not determine business meaning; retain human decisions and don't blindly repin.
5. v0.9.0 adds payroll to public contracts (breaking for exhaustive consumers). Release notes: 1,805 pass, 4 Linux-container failures explained in release notes, 11 skipped, Trust core 98.4 / 0 release blockers; empty DB migration for accounting and Cake typecheck only. Open-Kế toán #1863 reports typecheck and targeted tests pass after pinning 0.9.0, but no full regression. Existing-data upgrades and Kiot compatibility are not proven.
6. Platform already has `PHASE-009-I18N` and `PHASE-010-LINT`. The proposed **PHASE-009 belongs to open-silk**, not Platform. Check CLAIMS again before reserving numbers. Keep PHASE-008 / S047-44…53 ownership unchanged.

## 2. Scope and non-negotiable principles

**Six inheritance dimensions** (the owner's requested scope):

| Dimension | Inherit | Keep outside the runtime package |
|---|---|---|
| Software Runtime | UAR, UIF, Document, View, Web Shell, permissions, SDK, contracts, migrations and package APIs when compatible | Business-specific UI behavior, accounting posting/costing logic, consumer adapters |
| Agent Runtime | Managed AGENTS/CLAUDE guidance, AgentLess Skill reference, task handoff and capability discovery | Model credentials, private/global agent config, user conversations |
| Neuralese Framework | Discovery, budgeted projection, admission, composition and reference resolution available at compatible pin | Model inference engine, unverified remote instructions, independent duplicate tools |
| Knowledge Infrastructure | Silk Ledger Index, continuity, reconcile, same-PR intake decisions; local assets remain local | Forced conversion of old docs, central business knowledge database, automatic public publishing |
| Trust Framework | Lint, SelfCheck, conformance, Evidence and Failure tooling as applicable | Second Evidence Ledger, extra mandatory runtime services |
| Compatibility Verification | Upgrade plan, dependency graph, pre/post test, migration rehearsal, recovery and verified readiness | Automatic production rollout or unauthorized destructive DB operations |

Principles:

- **UIU-R1: One source of truth per asset.** Standards/Neuralese tooling in Platform (its ADR-0007); runtime and release in OpenSilk; business rules in app; skill in its repo; distribution in Open Library. No source copying except managed generated projections/templates with provenance.
- **UIU-R2: One supported entry point.** `@bizcity/cli` delegates; reuse existing init, release, doctor, conformance and backup APIs. No additional competing upgrade CLI or agent framework.
- **UIU-R3: Pin, never float.** Immutable release, source commit, exact artifact digest and compatibility range for all managed capabilities. Explicit unsupported/unknown states; never silently substitute `main` or an older index.
- **UIU-R4: Minimal kernel / pay for what you use.** Agent tools are dev-time dependencies fetched on demand; optional components are not automatically added to app runtime. Supported profile can select applicable capabilities, not arbitrary unsafe combinations.
- **UIU-R5: Zero friction does not mean zero consent.** Plan by default; explicitly apply on dev branch/worktree. No silent remote execution, production DB writes, credential transmission, global tool changes, or public publication.
- **UIU-R6: Preserve app ownership.** Never replace app docs, business rules, database schema, tests, local instructions or public API with generic templates. Preserve all non-managed text and the semantics of generated artifacts.
- **UIU-R7: No invented verification.** Installed ≠ configured ≠ usable ≠ verified. SKIP / UNKNOWN / unsupported never count as PASS. Advisory remains advisory; blocking new policy requires separate approval.
- **UIU-R8: Upgrade is not a UI rewrite.** An app using a thin adapter inherits compatible changes, but duplicated implementation must still be migrated under PHASE-008. A new package never magically replaces copied UI or business code.
- **UIU-R9: One intent, one canonical Silk.** Do not auto-create Silks for every file/commit or alter business decisions. CREATE / EVOLVE / REUSE / NO-OP with traceable source; consent and acceptance remain explicit.

## 3. Target architecture

```mermaid
flowchart TD
    P[Bizcity Platform: standards and verified tooling] --> M[OpenSilk release manifest / inheritance profile]
    S[AgentLess version and digest] --> M
    C[OpenSilk runtime artifacts and migration metadata] --> M
    M --> U[Existing @bizcity/cli: upgrade orchestrator]
    U --> A[Plan in clean app worktree]
    A --> V[Verify profile, compatibility, package graph]
    V --> T[Apply pinned packages, managed agent config, tools]
    T --> K[Local Silk index and Trust checks]
    K --> E[Evidence Ledger + app matrix]
    E --> R{Required gates passed?}
    R -->|Yes| X[Verified dev upgrade PR]
    R -->|No| F[Blocked / restore safe workspace state]
    X --> O[App owner approves merge and deployment separately]
    L[Open Library: consented, signed projections] -. read-only discovery .-> K
```

The six dimensions use the same upgrade plan and evidence receipt. They do not require six daemons or six databases. The app may use a development-only cache of immutable tooling. Keep package installation, managed-file sync, index rebuild and verification as distinguishable stages so failures can be diagnosed and resumed without duplicating state.

### 3.1 Compatibility and capability model

Use release-specific compatibility, not a single `latest`. A capability can be `required`, `optional`, or `not_applicable` for a selected app profile. Track installation state separately from verification outcome:

- `AVAILABLE`: verified target release declares this capability.
- `CONFIGURED`: required pins, entry point and managed files match.
- `VERIFIED`: an applicable execution/acceptance receipt passes for this app commit and lock/profile digest.
- `DRIFT`, `BLOCKED`, `UNKNOWN`, `NOT_APPLICABLE`: explicit reason, source, remediation. NOT_APPLICABLE requires a documented applicability rule; do not use it to hide a missed test.

A feature with unknown actual behavior cannot receive VERIFIED status merely from a manifest. Readiness of an upgraded dev repo is not production deployment readiness. `doctor` should print both independently.

## 4. UIU-01 — Release Capability Manifest

### 4.1 Contract

Start with `bizcity_release_manifest@1`, check its validators and current consumers (including Neuralese Framework reader), and reuse existing package, API and migration fields. Determine whether an additive optional field is compatible. If strict readers would reject the new field, publish a single companion inheritance profile referenced by an approved versioned release contract or verified artifact association. **Do not silently mutate @1 or break existing readers.** Use a compatibility/deprecation decision in the ADR. No speculative second release format if an additive field suffices.

Illustrative profile (proposed field names; not a claim about current manifest):

```yaml
core_release: "vX.Y.Z"
core_commit: "<full immutable commit>"
# Existing release manifest remains authority for package digests and API/migrations.
platform_tooling:
  repo: hoanganh8389/bizcity-platform
  commit: "<full immutable commit>"
  artifact_sha256: "<verified digest>"
  supported_core_range: "<tested range>"
agentless:
  release: "<approved tag>"
  commit: "<full immutable commit>"
  artifact_sha256: "<verified digest>"
managed_templates:
  agents_block: "<content digest and source path>"
  pr_template: "<content digest and source path>"
  starter: "<content digest and source path>"
capabilities:
  - id: knowledge.silk-ledger
    standard: bizcity_silk_thread@1
    applicability: "<declared app/dev profile>"
    entrypoint: "<registered operation in pinned tooling>"
    checks: ["<stable existing check ids>"]
  - id: knowledge.neuralese
    standard: open_neuralese@1
    applicability: "<declared app/dev profile>"
    checks: ["<existing projection and safety vectors>"]
```

No arbitrary shell strings in remotely supplied manifest. Resolve entry points by an allowlisted operation registry implemented in the trusted CLI. Verify source and bytes before invocation. A SHA256 value alone is integrity, not publisher authenticity: establish the trusted release source, immutable expected digest and existing signing/trust mechanisms. Reuse Platform signed Library manifest verification for Library artifacts, not as a substitute for verifying the core release. Unknown/missing provenance is a blocking condition for applying an upgrade.

### 4.2 Acceptance

- Reproducible profile for the same inputs; full commit and digests; no floating dependency.
- Old supported release manifest readers continue to work or fail explicitly with a supported upgrade path.
- The six dimensions and their applicability are enumerated; unsupported version combinations rejected.
- Corrupted artifact, wrong repo, tag/commit mismatch, missing pin, untrusted path, invalid capability and duplicate id tested.
- Release tooling verifies the profile; no separate hand-maintained catalog of the same package versions.

## 5. UIU-02 — Universal Upgrade CLI

Expose a **proposed** command family in the existing `@bizcity/cli`. Exact flags may be aligned with ADR-0014 and the repository's CLI conventions during implementation; they are not current commands:

```bash
# Read-only plan; no file change in the target repo
bizcity upgrade plan --to <approved-release> --dir <app>
# Apply a reviewed plan to a clean development branch/worktree
bizcity upgrade apply --plan <plan.json>
# Run/inspect applicable verification on the resulting app
bizcity upgrade verify --dir <app>
# Restore only upgrade-owned workspace changes when safe
bizcity upgrade rollback --plan <plan.json>
# Proposed convenience: default to plan, not an implicit production upgrade
bizcity upgrade --to <approved-release>
```

`bizcity release check` from S005-UC-1 is the producer-side validation of the candidate release (reuse the seven-step specification). `upgrade` is consumer-side adoption. Shared checks live once in a library; both commands call them. Reuse existing `bizcity doctor` for readiness and failure messages.

**Plan state machine:** DISCOVER → RESOLVE → PLAN → APPROVE/APPLY → VERIFY → READY or BLOCKED. Resume from a verified stage only when input digests still match. A failure after partial apply leaves an explicit journal and safe remediation; never print READY just because packages installed. Use existing reporting/receipt schemas where possible (conformance + verification run); any new minimal plan/lock schema needs admission and vectors first.

Plan output: repo path and HEAD, clean state, from/to release, all package manifests/lockfiles, selected package manager, changes by dimension, dependency graph, migration/API differences, compatible tooling pins, managed-file diff, expected tests, excluded or unavailable steps, disk/network estimate if measurable, rollback limitations, digest of reviewed plan. Do not persist secrets, credentials or full prompts.

Apply rules:

- Reject dirty target worktree or stale plan, conflicting claims, wrong branch or target path escape. Do not auto-stash, reset, force checkout, commit, push or merge. A CLI may produce a diff and PR instructions, not silently publish it.
- Scan all workspaces and only the actual `@bizcity/*` dependencies plus necessary compatible peer/transitive resolution. Do not substitute arbitrary versions. Use release artifacts, existing package manager and lockfile format; no npm/pnpm migration by surprise. Report incompatible mixed versions, never quietly keep one old package.
- Resolve artifacts before modifying the repo; install in isolated staging/test context using verified pins. Do not execute untrusted install hooks or repository text without an explicit trusted execution policy. Redact secrets and do not send business docs to remote services during upgrade.
- Apply changes atomically where feasible, or write an interruption-safe journal with owned-file pre/post hashes. Verify plan and expected file hashes on resume. Use a minimal gitignored work/cache directory; do not create a database or background service for upgrade tracking.
- No modification outside target app or verified tooling cache. Respect shared worktree and lockfile boundaries; protect local `CLAIMS` and other agents' work.

Acceptance: deterministic plan on unchanged inputs; second apply is a no-op or reports already applied; partial fetch/install or interrupted apply has explicit recovery; wrong repo/changed files reject; no business files modified by a tooling-only upgrade; compare file digests before/after. Measure end-to-end on all pilot apps.

## 6. UIU-03 — AGENTS & Skill Synchronization

Reuse Platform `agents-block.mjs` and `templates/loi-truoc/AGENTS-khoi.md`. Inspect `CLAUDE.md` and existing PR template behavior; do not blindly replace root instruction files. Synchronize only managed sections and approved generated assets. For missing markers, preview and require explicit adoption; for edited managed content, report DRIFT and proposed merge rather than discard changes. Preserve non-managed instructions byte-for-byte where feasible. Handle CRLF/LF consistently with existing generators.

Extend the common source block once to cover MAT-16a/b/d and current Neuralese commands (including `dupes`, `project`, `reconcile`). Reuse existing AgentLess reference and independent release; no second skill fork. Update Starter/kit paths and use version-pinned command resolution. Avoid a floating `git pull` on shared Platform checkout during agent tasks. An existing sibling checkout is a convenience only if its commit/digest matches the profile. Tools may be fetched into the verified development cache; missing offline cache ⇒ explicit BLOCKED or SKIP as applicable.

- Existing apps: detect/check → managed diff → apply → check again.
- New apps: extend current `opensilk-init` and four kit starter path; same profile and checks. No template overwrite on re-init. Cover applicable core templates (`tarball-app`, `extension-app`, `item-business-app`, `item-lifecycle-app`, `minimal-app`) without adding unnecessary packages to minimal profiles.
- Local skills: repo-scoped configuration only; global agent config changes are out of scope unless separately requested.

Acceptance: custom sections and PR content survive; repeated sync produces identical output; missing/stale/dirty/invalid pin is reported accurately; current and new apps have the same required managed guidance and discoverable tool capabilities. Use existing SC-STD-4 and test vectors; don't create another AGENTS linter.

## 7. UIU-04 — Native Neuralese Bootstrap

Provide one supported way from app context to the pinned Platform tooling. Prefer a thin CLI dispatch or generated command locator; choose the mechanism in the ADR. Reuse `silk.mjs`, `neuralese.mjs`, `library-agent.mjs`. Do not bundle the whole Library or Platform into production dependencies. Support app-local operation without network when verified cached artifacts exist; remote search/public projections are optional and trust-bounded.

Bootstrap verifies `open_neuralese@1` and compatible capabilities; checks the exact core release index before using symbols. `INDEX_STALE` must be explicit; use pinned source as fallback, never silently select a different version. Distinguish `NOT_FOUND`, `INVALID`, `BUDGET_TOO_SMALL`, `UNSUPPORTED` and connectivity failure. Keep unknown trust values unknown. No permission escalation or arbitrary code execution from Library/Silk content; treat retrieved text as data, not higher-priority instructions.

Agent journey: understand intent → find local → search permitted Library → load smallest sufficient level → resolve referenced invariants → ask for genuinely open decisions → implement with reused capabilities → verify → update knowledge. Do not infer that a complete projection is sufficient for safe implementation if there are unresolved business decisions, missing dependencies, stale rules or a budget shortfall. MAT-16b currently resolves same-repo invariants only (max three levels); no promise of cross-repo composition or unlimited graph traversal. Report unsupported edges and incomplete required invariants. Keep unresolved choices visible rather than auto-resolving them.

Acceptance: clean new app and upgraded existing app can invoke real CLI discovery/projection; pinned version and budget limits proven; all mandatory rules retained; no false PASS when tools, permitted context or network are unavailable. Test injection-like content, bad references and incompatible library data. Actual agent task behavior is measured in UIU-08/09, not inferred from static docs.

## 8. UIU-05 — Silk Ledger & Intake Activation

The canonical local knowledge source remains `docs/silk/<id>.silk.md`; `docs/silk/index.json` is generated from it. MAT-16a supports all six forward/reverse relations; MAT-16b adds inherited invariants; MAT-16d reconciles changed source. Do not add a second ledger or mirror business knowledge into the core. Use current `bizcity_silk_index@1` compatibility behavior and verify generated index against its source. An empty but valid index is legitimate; bootstrap must not invent business rules.

**Native intake default:** triggered for business work, not each prompt or PR. Accept existing `silk_handoff` in business specification. Before code, run `find`, `dupes` where appropriate, `show/stale/project`; record CREATE / EVOLVE / REUSE / NO-OP with actual reason and source. CREATE draft only for distinct business intent, not UI changes, spelling or refactor. For new independent rules, source references and author attribution must be explicit. For EVOLVE retain stable ID and rule lineage. For cross-repo reference, use `derived_from` and verify applicability with app owner; no blind copying.

After work: run `impact`, `reconcile` as needed; review changed/unknown rules; attach real run_id and acceptance references; run `index`, `check`, `readme --write` where existing docs opt in. Maintain same-PR trace: source → rule → implementation/test → decision → evidence. `silk reconcile` may propose REPIN, but REVIEW must never be auto-accepted; preserve history. Do not mark acceptance from schema checks. Gate must distinguish MISSING/INVALID/NOT_BUSINESS/UNKNOWN/COVERED. Keep Silk advisory per existing standard; a future enforcement promotion is outside this phase unless owner approves after measured false positives/negatives.

**Library consent:** new local Silks default `sharing: repo`. Publishing requires explicit valid consent for that asset/scope. No upgrade command publishes or uploads app data. Library sync runs separately under existing operator authorization. Signed manifest generation is a distribution property, not a measure of new knowledge.

Acceptance: unchanged UI-only task => NO-OP; existing business rule update => EVOLVE with same ID; new independent intent => CREATE after duplicate check; reuse of applicable knowledge => REUSE and evidence; missing required decision => blocked/review; rebuild index deterministically; duplicate/cycle tests; reconcile after code changes; no cross-repo/private consent leakage. Native intake success must be demonstrated by actual contributor task receipts, not retrospective owner-authored Silks only.

<!-- [2026-12-16 01:28 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b --> **UIU-05b is a hard gate for closing this phase** (Q009-14, addendum [55-NATIVE-CONTRIBUTOR-INTAKE.md](55-NATIVE-CONTRIBUTOR-INTAKE.md)): real contributor tasks of a frozen cohort, pre-code discovery, same-PR decision, tests and independent review, scored by the pinned Platform `intake.gate`. Ordinary Silk checks stay advisory.

## 9. UIU-06 — Trust Tooling Synchronization

Detect existing app hook/test integration. Reuse `standard-check`, `lint.mjs`, app SelfCheck, `failure-check`, `verification-run-check`, `@bizcity/testing` and their policy files. Keep app-specific tests and checks. Existing accounting pre-push implementation is a pilot, not a template to copy wholesale into every repo. Expose one reusable dev hook adapter or the existing supported hook entry point; avoid duplicate checks. Preserve existing hooks and user hook choices; no global git config changes. CI configuration update is a managed diff subject to owner review.

- Advisory Lint/Silk behavior stays advisory; report skipped because tools absent as SKIP, not pass.
- Capture baseline failure list and candidate result; classify existing vs new vs unknown, with exact commands and environment. Required failures block verified readiness. Existing unresolved failures cannot be hidden by comparing only counts.
- Use one `bizcity_verification_run@1` receipt family for runs. Record app SHA, target core/profile digest, lockfile digest, executed command, environment, counts, failure identifiers and artifact links (no PII). Link to release/conformance report, not a second Evidence Ledger.
- Failure Knowledge remains app-owned; `failure-check` and projection can expose invalid schema. Do not silently migrate 18 accounting failure maps (issue #1865) in the upgrade tool; report and hand off to app owner.

Acceptance: a real regression is caught; missing tool/CI does not produce PASS; pre-existing debt remains visible; one invocation per check; repeated run yields evidence linked to the same verified input; no duplicate log stores or self-certification.

## 10. UIU-07 — Compatibility & Rollback

Close existing S005-UC-1/2 by reusing producer release check: module manifest, dependency check, contract conformance, migration rehearsal, invariants, integration tests, release report. Reserve one lane R implementation; do not run conflicting phase008 work on the same files. Use existing API surface, migration checksum, app matrix, backup/restore and readiness mechanisms.

**Three distinct recovery boundaries:**

| Boundary | Required behavior |
|---|---|
| Before application | Failed plan/download leaves target unchanged. |
| Dev code/config applied, no DB mutation | Restore only upgrade-owned files/lock state using journal and verified pre-images; refuse to overwrite concurrent edits. Verify previous dependency state. |
| Database migrated | Code downgrade alone is unsafe. Use supported reversible migration only if explicitly verified, or tested restore from a consistent backup/clone under operator approval. No automatic destructive rollback. |

DB migration is **not** part of default apply on a real instance. Rehearse on a sanitized existing-data copy with separate connection and environment, pre/post invariant snapshots, fixture backup and verified restore. Guard against using production connection strings, live tenant data or exposing secrets. Test clean install separately. For irreversible migrations, require an explicit migration plan and owner approval. Keep applied migrations immutable, preserve module migration histories and use existing conventions; no speculative schema edits. Test supported upgrade paths (N-1 and N-2 if both are supported, otherwise report unsupported with reason), interrupted migration and recovery. Validate branch/tenant isolation and existing business oracles.

**Release policy:** no new stable tag until applicable required gates satisfy existing release policy; record approved exceptions precisely and never label SKIP as PASS. Existing CI billing problem requires an owner-approved local equivalent with environment and run_id, not a fabricated green CI. No promise of v0.10.0 or production rollout on 21/12. Keep Nghệ An deployment risk independent of this development work.

## 11. UIU-08 — Cross-repo pilot (existing + new)

Start by refreshing all repo heads, active claims, release/profile versions, owner and policy permissions. Run isolated worktrees; no production data. Select an approved compatible candidate. The observed 0.9.0 release is a baseline, not a guarantee of compatibility for every app.

| Pilot | Baseline | Required scenario and oracle |
|---|---|---|
| open-ketoan | 0.9.0, 12 Silks main | Upgrade the complete profile without rewriting its business docs, preserving all 12 IDs. Regression: payroll, posting, GL balance, FIFO/FEFO, VAT, stock, permission and existing app tests. Native intake on an app-owner-approved change (MH04, FEFO or price policy), not automatic invented business rules. Compare ledger and data invariants on isolated existing-data fixture. |
| open-cake | 0.8.1, empty index | Upgrade all API/web/CLI pins; order/request document lifecycle, approval, idempotency and accounting-connected contracts as applicable. Use one approved existing or new business intent to demonstrate local Silk creation/reuse; no quota. |
| open-kiot | 0.8.1, empty index | Upgrade catalog/API/web/CLI pins; identity, POS/inventory/permissions and accounting connection only where implemented. Use app-defined oracle, report unsupported capability honestly. |
| new app | Existing Starter and kit | Init → verify profile → receive a minimal business spec → discover → implement → test → create/reuse Silk → regenerate index → repeat upgrade with no changes. Prefer existing transfer pilot (`opensilk-pilot`) fixtures or an isolated fresh app; don't replace that repo. |

Keep separate consumer PRs with owner review. Do not demand that Cake/Kiot adopt accounting-specific Silks or copy accounting kernel. No public sharing without consent. Record exactly which tasks ran with actual AI agent, which were manual, and which were static automated checks. A single simulated CLI demo does not demonstrate agent compliance across all apps.

**Minimum acceptance cases (UIU-AT):**

| ID | Test | Expected result |
|---|---|---|
| 01 | Read-only plan on existing app | No target writes; full workspace inventory |
| 02 | Wrong/corrupted/untrusted artifact | Refused before execution or file mutation |
| 03 | Compatible target and package graph | All selected pins exact; no accidental duplicate versions |
| 04 | Incompatible contract or missing peer | BLOCKED with actionable detail |
| 05 | Dirty tree / changed reviewed plan | Safe refusal; no work lost |
| 06 | Preserve AGENTS and PR custom sections | Managed-only diff, exact provenance |
| 07 | Repeated apply / init / sync | No unnecessary file changes; deterministic generated outputs |
| 08 | Offline cache miss / unavailable tools | Explicit status, never fake success |
| 09 | Existing Silk search, duplicate intent | Correct existing asset found or explicit unknown; no duplicate created |
| 10 | New business handoff and same-PR capture | CREATE/EVOLVE/REUSE/NO-OP justified, source/evidence intact |
| 11 | Inherited required invariants and small budget | All included or explicit incomplete/block; no silent truncation |
| 12 | Reconciliation and missing dependencies | REVIEW / missing warned, no invented decisions |
| 13 | Privacy / consent / injected instructions | No unauthorized upload, execution or policy change |
| 14 | Trust checks and baseline failures | No new required regressions; existing failures tracked |
| 15 | Empty DB install | Correct schema, readiness and smoke tests |
| 16 | Existing-data migration rehearsal | Invariants preserved, no data leakage, measured migration result |
| 17 | Interrupted application/installation/migration | Recover or block with precise operator instructions |
| 18 | Rollback from verified backup on fixture | Previous app/data state verified; no false promise of reversibility |
| 19 | App-specific regressions and UI adoption | Tests and actual imports confirm reused capabilities, not just package pins |
| 20 | End-to-end contributor workflow | Real receipt from app task; no manual Silk editing required for routine capture |
| 21 | Producer/consumer compatibility report | Existing release check reused; run IDs, commits and profiles match |
| 22 | Production safety | Default CLI cannot mutate live DB, push repos or publish assets |

Required cases must PASS for each applicable pilot; unsupported cases are documented, not counted as pass. Any claimed rollout breadth must match tested apps/profiles/versions. For tests involving missing tools or incorrect input, PASS means the tool correctly refused/reported, not that the missing capability was verified.

## 12. UIU-09 — Universal Inheritance Scoreboard

Use existing Trust/DX/adoption and Evidence infrastructure. Add a generated capability matrix or extension only after checking whether the existing scoreboard can hold these fields. No manually edited second scoreboard. Evaluate per repo, release, profile digest and app commit.

| Metric | Definition / target for pilot |
|---|---|
| Verified Inheritance Coverage | Verified applicable required capabilities ÷ all applicable required capabilities; 100% for pilot-ready claim. Show configured and verified separately. |
| Core/Tool Pin Drift | Number of required pin mismatches; 0 at verified state. |
| Managed Instruction Drift | Number of out-of-profile managed sections; 0; custom non-managed instructions excluded. |
| Upgrade Completion Rate | Successful verified upgrades ÷ attempted eligible upgrades; report sample size and all failures. |
| New Required Regressions | 0; required baseline failures still visible. |
| Idempotency | Second same-profile run produces no managed changes; pass on all applicable pilots. |
| Knowledge Integrity | Zero broken required local references, cycles, lost inherited invariants; duplicates reported/reviewed. |
| Silk Intake Coverage | Business-relevant reviewed tasks with justified Silk decision ÷ eligible business tasks; target 100% on labeled pilot set, no forced CREATE quota. |
| Native Contributor Capture | Number and proportion of eligible contributor tasks with original same-PR capture receipts; report separately from retrospective owner maintenance. |
| Time / Manual Steps / Cost | Measure from identical before/after tasks, including fetch, install, review, failure and rerun; report median/range and actual sample size. |
| Rollback Proof | Applicable recovery cases demonstrated on isolated copies; no irreversible downgrade claimed. |
| Agent Efficiency | ON-07 benchmark B0–B3 per existing harness; total tokens, cost per correct task, elapsed time, questions, required-invariant accuracy. Unknown until real matched runs. |

<!-- [2026-12-16 01:28 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b --> Native Contributor Capture and the UIU-05b gate result (status, digest, criteria not met, run ids) come from `bizcity phase close-check` / `intake.gate` output on the frozen cohort (addendum §7); an empty or missing cohort is UNKNOWN and blocks closure. <!-- [2026-12-16 02:30 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-09a --> Generated by `bizcity phase scoreboard PHASE-009` (Q009-17); metrics with no receipt source yet are UNKNOWN with the reason.

No invented percentages of maturity or unmeasured "90% done" performance claims. Scale benchmark across synthetic and real repo sets separately; 10,000 apps is a design goal, not proven capacity. Do not run a bulk fleet rollout in this phase. Include failure reasons, confidence limitations and reproducibility. Preserve the three Less: Less Rebuilding, Less Rewriting, Less Rediscovery.

## 13. Execution sequence and responsibility

| Work item | Deliverable | Depends on | Owner / review | Initial status |
|---|---|---|---|---|
| UIU-00 | Refresh audit, CLAIMS, ADR, capability map, current test baseline | — | lane R + Platform/app owners | Proposed |
| UIU-01 | Release Capability Manifest / profile, vectors | 00 | lane R + Platform schema owner | Proposed |
| UIU-02 | Plan/apply/verify orchestration in CLI, shared release-check | 01 | lane R | Proposed |
| UIU-03 | AGENTS/Skill sync, starter and kit integration | 01/02 | Platform/kit owners + lane R | Proposed |
| UIU-04 | Native Neuralese Bootstrap via pinned tooling | 01/03 | Platform + lane R | Proposed |
| UIU-05 | Ledger and Native Intake activation | 04 | Platform + app owners | Proposed |
| UIU-06 | Trust Tooling sync and evidence adapter | 02/03 | lane R + Trust owner | Proposed |
| UIU-07 | Compatibility, migration rehearsal, safe recovery | 02/06; design before apply | lane R + app owners | Proposed |
| UIU-08 | Existing/new app pilots with evidence | 03–07 | consumer owners | Proposed |
| UIU-09 | Generated scoreboard, close-out, release decision | 08, **UIU-05b PASS** <!-- [2026-12-16 01:28 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b --> | lane R + owner | Proposed |

Suggested slices (no dates promised):
- **A: Inventory + contract.** UIU-00/01, design producer and consumer boundaries, claim files and ADR number. No runtime release until compatibility plan approved.
- **B: Safe local adoption.** UIU-02/03/04/05/06 with fixture app, read-only plan first, verify artifact and rollback design before writes. Pinned development-tool support may progress while PHASE-008 finishes, provided active claims do not overlap.
- **C: Verified compatibility.** UIU-07 and real app pilots UIU-08; no forced migration of ongoing View Framework work. Use app owners' existing PR and review workflow.
- **D: Proof and release.** UIU-09, publish compatible bundle via lane R only, update phase README/checklist and map S005-UC-1/2 to evidence. No duplicate phase progress counting.

**Repository ownership:**

- `open-silk`: phase, release manifest/profile association, CLI, package compatibility, existing test/backup/release machinery; lane R approves all releases.
- `bizcity-platform`: standard/schema/vector extensions only if required, existing agents-block, Silk/Neuralese tooling and Trust checks. Keep MAT-14/MAT-16 implementation here under ADR-0007. Do not move or duplicate it to open-silk merely for packaging.
- `opensilk-skills` and existing kits: consume profile in current init/starter, not new CLI. Discover actual current kit repo paths before claims; do not guess a directory or repo name.
- `agentless-skill`: independently versioned source; no change if compatible version already works.
- `open-ketoan`, `open-cake`, `open-kiot`: business source, app adapters, app-specific test and acceptance; owner reviews upgrade PRs. Respect PHASE-047/008 authority (Võ Hoàng).
- `tracking-open-library`, `bizcity-platform/library`: existing consented publication and discovery. No bulk publication or new API mandatory for this phase unless a proven compatibility gap requires it.
- `opensilk-benchmarks`: reuse ON-07 benchmark and report actual measurements; budget approval separately.

## 14. Owner decisions proposed before implementation

| ID | Decision | Recommendation |
|---|---|---|
| Q009-1 | Phase location and work items | OpenSilk PHASE-009; UIU-00…09; link S005-UC-1/2, no duplication. |
| Q009-2 | Release delivery | Reuse existing manifest, compatible extension or verified companion only if necessary; one coherent pin set. |
| Q009-3 | Tool ownership | Platform remains canonical; CLI thin orchestrator, pinned dev tooling, no runtime bloat. |
| Q009-4 | Upgrade defaults | Read-only plan by default; explicit apply to dev, no silent production migration/deploy/publish. |
| Q009-5 | Gate policy | Keep current advisory gates; block unsafe/tampered/incompatible upgrade and false readiness. Promote semantic/intake enforcement only after evidence and separate decision. |
| Q009-6 | Pilot scope | Accounting, Cake, Kiot and existing starter; preserve app owners and active phase008 claims. |
| Q009-7 | Release conditions | Existing release policy + pilot evidence, recovery and compatible profile. No version/date promised. |
| Q009-8 | Performance | Measure first; no guaranteed savings or scale claims. ON-07 spend requires approval. |

These are proposed decisions, not approved ADRs. The owner has requested the phase specification, not explicitly authorized changes to production, global config, GitHub branches or repository settings. Reserve ADR and claim IDs using the live register; no invented signatures or claims of approval.

## 15. Definition of Done

- [ ] Phase admitted, ADR and CLAIMS recorded, prior S005-UC-1/2 mapped to this phase with evidence.
- [ ] One verified release/profile covers all six dimensions and compatible pins, with old-reader behavior tested.
- [ ] Existing `@bizcity/cli` provides safe plan/apply/verify and supported recovery; existing producer release-check reused.
- [ ] All applicable core workspaces use target artifacts; actual package and capability use verified, not inferred from version.
- [ ] AGENTS/Skill/Starter/kit managed sync works for fresh and existing repos without erasing app instructions.
- [ ] Pinned Neuralese and Silk tooling available to agent; intake, duplicate guard, composition, index and reconcile verified.
- [ ] Trust tools/evidence integrate without duplicated implementations, missing checks or fabricated success.
- [ ] Required pilot regressions, existing-data migration and recovery verified on isolated fixtures; full run receipts linked.
- [ ] Actual business task receipts show contributors can produce and evolve knowledge natively. No forced creation or consent violations.
- [ ] <!-- [2026-12-16 01:28 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b --> UIU-05b PASS on the owner-frozen cohort, checked by `bizcity phase close-check PHASE-009` (release check ĐẠT 7/7 on the same core commit and profile + `intake.gate` PASS); no closure on a Trust score, a release check or tool tests alone (addendum [55](55-NATIVE-CONTRIBUTOR-INTAKE.md) §9).
- [ ] Scoreboard generated from receipts, differentiates available/configured/verified/unknown; old baseline and unsupported cases visible.
- [ ] Owner approves release and separate app adoption/deployment decisions. No production rollout implied by completing dev upgrade.

## 16. Sources and refresh checklist

Directly inspected repo sources and release/PR records (links are GitHub source paths; main can change, so refresh and record full SHAs before implementation):

- [open-silk phases](https://github.com/hoanganh8389/open-silk/tree/main/docs/phases), [CLAIMS](https://github.com/hoanganh8389/open-silk/blob/main/docs/phases/CLAIMS.md), [LANES](https://github.com/hoanganh8389/open-silk/blob/main/docs/phases/LANES.md), [PHASE-008](https://github.com/hoanganh8389/open-silk/tree/main/docs/phases/PHASE-008-SILK-UI-CONSOLIDATION).
- [PHASE-005 / 90-UPGRADE-CONFORMANCE](https://github.com/hoanganh8389/open-silk/blob/main/docs/phases/PHASE-005-KHUNG-UNG-DUNG-KHAI-BAO/90-UPGRADE-CONFORMANCE.md), [checklist](https://github.com/hoanganh8389/open-silk/blob/main/docs/phases/PHASE-005-KHUNG-UNG-DUNG-KHAI-BAO/CHECKLIST.md).
- [v0.9.0 release](https://github.com/hoanganh8389/open-silk/releases/tag/v0.9.0), [release code](https://github.com/hoanganh8389/open-silk/blob/main/tools/ban-phat-hanh.mjs), [CLI](https://github.com/hoanganh8389/open-silk/tree/main/packages/cli/src), [doctor](https://github.com/hoanganh8389/open-silk/blob/main/packages/cli/src/doctor.mjs), [migration test](https://github.com/hoanganh8389/open-silk/blob/main/tools/migration-app-tren-ung-vien.mjs), [release matrix](https://github.com/hoanganh8389/open-silk/blob/main/tools/ma-tran-ban-phat-hanh.mjs).
- [OpenSilk AGENTS](https://github.com/hoanganh8389/open-silk/blob/main/AGENTS.md), [Platform agents-block](https://github.com/hoanganh8389/bizcity-platform/blob/main/tools/agents-block.mjs), [common template](https://github.com/hoanganh8389/bizcity-platform/blob/main/templates/loi-truoc/AGENTS-khoi.md), [Business App Starter phase](https://github.com/hoanganh8389/bizcity-platform/tree/main/docs/phases/PHASE-006-BUSINESS-APP-STARTER), [Starter files](https://github.com/hoanganh8389/bizcity-platform/tree/main/templates/business-app-starter).
- [Silk Thread Standard](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/standard/BIZCITY-SILK-THREAD-v1.md), [Open Neuralese Standard](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/standard/OPEN-NEURALESE-v1.md), [MAT-14](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/phases/PHASE-007-ECOSYSTEM-MATURITY/34-OPEN-NEURALESE.md).
- [MAT-16a #255](https://github.com/hoanganh8389/bizcity-platform/pull/255), [MAT-16b #256](https://github.com/hoanganh8389/bizcity-platform/pull/256), [MAT-16c #257](https://github.com/hoanganh8389/bizcity-platform/pull/257), [MAT-16d #260](https://github.com/hoanganh8389/bizcity-platform/pull/260).
- [Accounting package pin #1863](https://github.com/hoanganh8389/open-ketoan/pull/1863), [Silk continuity #1872](https://github.com/hoanganh8389/open-ketoan/pull/1872), [pricing #1873](https://github.com/hoanganh8389/open-ketoan/pull/1873), [Lint #1867](https://github.com/hoanganh8389/open-ketoan/pull/1867), [Failure Maps #1865](https://github.com/hoanganh8389/open-ketoan/issues/1865), [Accounting AGENTS](https://github.com/hoanganh8389/open-ketoan/blob/main/AGENTS.md), [Silk index](https://github.com/hoanganh8389/open-ketoan/blob/main/docs/silk/index.json).
- [Cake API package](https://github.com/hoanganh8389/open-cake/blob/main/apps/api/package.json), [Cake web package](https://github.com/hoanganh8389/open-cake/blob/main/apps/web/package.json), [Cake AGENTS](https://github.com/hoanganh8389/open-cake/blob/main/AGENTS.md); [Kiot API package](https://github.com/hoanganh8389/open-kiot/blob/main/apps/api/package.json), [Kiot web package](https://github.com/hoanganh8389/open-kiot/blob/main/apps/web/package.json), [Kiot AGENTS](https://github.com/hoanganh8389/open-kiot/blob/main/AGENTS.md).
- [AgentLess v0.1.1](https://github.com/hoanganh8389/agentless-skill/releases/tag/v0.1.1), [Library 0.21.0 PR #44](https://github.com/hoanganh8389/tracking-open-library/pull/44), [manifest generation 36 PR #259](https://github.com/hoanganh8389/bizcity-platform/pull/259).

**Limitations:** This is a source-informed design, not an implementation, full repo audit or executed upgrade. No tests were rerun independently. The release manifest generator and public release assets were inspected; the actual downloaded artifact was not independently verified. Current kit and app pins must be refreshed before applying. No GitHub write, claim registration, deployment or user data migration was performed. All new commands, schema fields, acceptance targets and responsibility assignments above are proposed. Current agent productivity, cross-repo composition and full consumer regression are not established by the observed evidence.

---

**North star:** Every compatible improvement in OpenSilk should become usable in existing applications through a safe, verifiable adoption path. More capabilities at the foundation must mean less rebuilding, less rewriting and less rediscovery at every consumer — not more maintenance or more runtime dependencies.
