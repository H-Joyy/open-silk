# PHASE-009 · 05 — Owner decisions Q009

<!-- [2026-12-15 11:14 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-00 — chủ dự án giao 2026-12-15 "triển khai PHASE-009 theo tài liệu đính kèm … bắt đầu từ UIU-00", "tự mở PR, tự merge": Q009-1…8 theo đề xuất của tài liệu -->

The owner asked on 2026-12-15 to implement PHASE-009 as specified, starting from UIU-00, opening and merging pull requests without further confirmation. The recommendations of §14 of the specification are therefore recorded as decided. A later owner instruction overrides any line here; record it as a new row, do not edit the old one.

| ID | Decision | Decided |
|---|---|---|
| Q009-1 | Phase location and work items | open-silk PHASE-009; UIU-00…09; S005-UC-1/2 mapped to UIU-02 / UIU-07 (no second work item). |
| Q009-2 | Release delivery | Reuse `bizcity_release_manifest@1`. An inheritance profile is added only as a verified companion file or an additive field after reader compatibility is checked (UIU-01, ADR-0019 D2). One coherent pin set. |
| Q009-3 | Tool ownership | Platform stays canonical for standards, Silk and Neuralese tooling. `@bizcity/cli` is a thin orchestrator; tooling is pinned and dev-time only; no runtime bloat. |
| Q009-4 | Upgrade defaults | Read-only plan by default; explicit apply on a clean development branch or worktree; never a silent production migration, deploy or publication. |
| Q009-5 | Gate policy | Current advisory gates stay advisory. Unsafe, tampered or incompatible upgrades and false readiness are blocked. Promoting Silk / intake enforcement needs measured evidence and a separate decision. |
| Q009-6 | Pilot scope | open-ketoan, open-cake, open-kiot and one app from the existing Starter. App owners and active PHASE-008 claims are preserved. |
| Q009-7 | Release conditions | Existing release policy plus pilot evidence, recovery proof and a compatible profile. No version or date promised. |
| Q009-8 | Performance | Measure first; no guaranteed savings or scale claims. ON-07 benchmark spend needs its own approval. |

## Standing limits (not open questions)

- Self-merge covers **open-silk documentation and CLI pull requests of this phase**. Consumer pull requests in open-ketoan, open-cake and open-kiot keep their owners' review (§11 of the specification; open-kiot is paused and only merges pull requests the owner names).
- No release tag from this phase until §10's gates pass.
- No production deploy, no database migration on a real instance, no publication of business assets.
