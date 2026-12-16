# ADR-0019 — Universal Inheritance & Upgrade: one CLI entry, pinned tooling, plan before apply

<!-- [2026-12-15 11:14 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-00 — ADR-0019 (ADR-0018 is held by DU-D1 document type registry) -->

**Status:** Accepted. The owner approved PHASE-009 for implementation on 2026-12-15 with Q009-1…8 as recommended ([05-DECISIONS](../phases/PHASE-009-UNIVERSAL-INHERITANCE-UPGRADE/05-DECISIONS.md)).
**Phase:** [PHASE-009](../phases/PHASE-009-UNIVERSAL-INHERITANCE-UPGRADE/README.md), UIU-00.
**Lane:** R.
**Related:** ADR-0014 (core CLI), ADR-0016 (Evidence Ledger), PHASE-005 · 90 (Upgrade & Conformance, S005-UC-1/2), bizcity-platform ADR-0007 (Platform owns standards and knowledge tooling).

## 1. Context

Upgrading an app today means bumping `@bizcity/*` tarball URLs by hand. Agent guidance (the `bizcity:loi-truoc@1` block), Silk / Neuralese tooling and Trust checks have their own life cycles. The UIU-00 audit ([00-AUDIT](../phases/PHASE-009-UNIVERSAL-INHERITANCE-UPGRADE/00-AUDIT.md) §3) measured the result: no consumer's managed block matches the Platform template; the app on the newest core has the oldest guidance; the kits have none.

## 2. Decisions

- **D1 — One entry point.** Consumer-side adoption is `bizcity upgrade plan | apply | verify | rollback` in the existing `@bizcity/cli`. Producer-side validation is `bizcity release check` (S005-UC-1). Shared checks live once in a library both call. No second upgrade CLI, no daemon, no database for upgrade state.
- **D2 — Release manifest stays authority.** `bizcity_release_manifest@1` keeps package digests, API surface and core migrations. Pins for Platform tooling, AgentLess and managed templates go in a companion inheritance profile listed in `SHA256SUMS` of the same release (so the existing integrity chain covers it) unless an additive optional field is proven harmless to every reader. @1 is never mutated in place.
  - *Applied (UIU-01a, Q009-11):* <!-- [2026-12-16 09:16 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-01a --> every current reader of @1 ignores unknown fields (open-silk `checkRelease` of v0.9.0, Platform `projectReleaseManifest` / `frameworkItem`), so the profile is the optional field `inheritance` (`bizcity_inheritance_profile@0`) rather than a companion file. Readers from now on validate it when present. Capabilities name operation ids from the CLI's allowlist only; the profile never carries shell text.
- **D3 — Pin, never float.** Every managed capability resolves to a full commit and a digest. A local sibling checkout is used only when its commit matches the pin. `main`, "latest" and silent fallback to an older index are not allowed. Unknown provenance blocks `apply`.
- **D4 — Plan is read-only and deterministic.** `plan` writes nothing in the target. The same inputs give the same plan and the same plan digest (no clock, no absolute machine paths inside the digested part). `apply` accepts only a reviewed plan whose input digests still match, on a clean worktree; it never stashes, resets, commits, pushes or merges.
- **D5 — Status words are explicit.** Capability states `AVAILABLE`, `CONFIGURED`, `VERIFIED`, `DRIFT`, `BLOCKED`, `UNKNOWN`, `NOT_APPLICABLE`; check outcomes `PASS`, `FAIL`, `SKIP`, `UNKNOWN`. SKIP and UNKNOWN never count as PASS; NOT_APPLICABLE needs a stated rule. Dev-upgrade readiness and production readiness are reported separately.
- **D6 — Managed sections only.** AGENTS / CLAUDE / PR template changes go through Platform `tools/agents-block.mjs` at the pinned commit, which already replaces only the marked block and keeps line endings. Missing markers ⇒ preview and explicit adoption; an edited managed block ⇒ DRIFT with a proposed merge, never a silent overwrite.
- **D7 — Database is outside default apply.** Migrations on a real instance are never part of `apply`. Rehearsal runs on sanitised copies with backup and verified restore (UIU-07). Code downgrade is not database rollback.
- **D8 — Apply journal and provenance (UIU-02c).** <!-- [2026-12-16 08:58 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-02c --> `apply` writes a journal before touching a file: pre / post hashes and pre-images in `<git dir>/bizcity-upgrade/`. A second apply of the same plan changes nothing; an interrupted apply finishes from the journal; any file whose hash is neither pre nor post is never overwritten by apply or rollback. Until UIU-01 adds a signed profile, provenance is the release's source commit matching tag `v<version>` in an operator-named open-silk checkout (Q009-9); without that check `apply` is refused.
- **D9 — Pinned tooling locator (UIU-04a).** <!-- [2026-12-16 11:20 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-04a --> Apps reach Platform tooling through `bizcity tool run <operation>`: the pins come from `inheritance.json` shipped inside `@bizcity/cli` (the CLI carries its own release's profile, no network). Lookup order: verified cache (`OPENSILK_CACHE_DIR`) → a checkout with the trusted origin (`--platform`, `BIZCITY_PLATFORM_DIR`, `../bizcity-platform`, `.opensilk/bizcity-platform`): clean and at the pin ⇒ used as is; pin present ⇒ `git archive` of that commit into the cache (no pull, checkout or edit of the shared checkout). Otherwise UNAVAILABLE and nothing runs; another version is never chosen. Only allowlisted operations with allowlisted flags run, user input is passed as argv (no shell), output is returned as data. Tool states stay outside the plan digest, so using the tools between plan and apply does not make a plan stale.
- **D10 — Phase closure gate (UIU-05b, Q009-14).** <!-- [2026-12-16 01:28 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b --> `bizcity phase close-check PHASE-009` is the only closure check: the `release check` report of the same core commit and inheritance profile must be ĐẠT 7/7, and the pinned Platform `intake.gate` must return PASS on the frozen cohort, with a digest that matches its content and the cohort. Anything missing, edited or mismatched is not eligible. The command is read-only and closes, tags and publishes nothing: an eligible result goes to the owner's decision. Scoring stays in Platform; open-silk only checks integrity and combines the gates (D3, D9).

## 3. Consequences

- `@bizcity/cli` gains an `upgrade` module (pure Node, no new dependency — R-PLAT-5). Platform tools are invoked from a pinned cache, never vendored into open-silk or into apps.
- `tools/ban-phat-hanh.mjs › checkRelease` is the one release verifier; when `upgrade plan --to` needs it inside the shipped CLI it moves into a shared module both import, rather than being copied.
- Each slice lands as its own pull request with tests; the checklist of PHASE-009 is the progress source.

## 4. Rejected

| Option | Why not |
|---|---|
| A new `opensilk-upgrade` package or agent framework | competes with `@bizcity/cli` (Q009-3, UIU-R2) |
| Copy Platform `silk.mjs` / `neuralese.mjs` into open-silk | two sources of truth (Platform ADR-0007, UIU-R1) |
| Make `upgrade` apply by default | consent and reversibility (Q009-4, UIU-R5) |
| Bump `bizcity_release_manifest` to @2 now | no reader needs it yet; additive companion first (Q009-2) |
