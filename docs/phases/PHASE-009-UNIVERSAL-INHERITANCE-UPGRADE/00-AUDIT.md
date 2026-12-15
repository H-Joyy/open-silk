# PHASE-009 · 00 — UIU-00 refreshed audit

<!-- [2026-12-15 11:14 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-00 — refresh heads, claims, managed-block drift and pins of every repo the phase touches; numbers come from the commands in §5 -->

Measured on 2026-12-15 at 23:14 (Vietnam time) from `origin/main` of each repository after `git fetch`. Nothing was installed, run against a database or written to another repository. Re-run §5 before each slice: heads move every day.

## 1. Heads

| Repository | `origin/main` | Note |
|---|---|---|
| open-silk | `75294b4e` | stable v0.9.0 (2026-12-15 09:27 UTC); v0.8.2, v0.8.1 before it |
| bizcity-platform | `39b791b9` | same head as the specification |
| open-ketoan | `5e95e71e` | moved from `b68e8fe6` in the specification |
| open-cake | `78050b61` | |
| open-kiot (`open-kiot-ts`) | `790f56ed` | |
| agentless-skill | `cd35d9ea` | latest release v0.1.1 |
| opensilk-skills | `809ed2d3` | |
| tracking-open-library | `a6ccade6` | same head as the specification |
| opensilk-benchmarks | `2c434d6f` | |
| opensilk-growth | `54708e8b` | |
| opensilk-agent-kit · accounting-kit · crm-kit · erp-kit | `ab1713a2` · `ef2ac98b` · `61b58680` · `5af27caf` | |
| opensilk-pilot-dieu-chuyen (Starter pilot) | `3003e92a` | |

## 2. Core pins per workspace

Package pins are release tarball URLs (`…/releases/download/vX.Y.Z/bizcity-<pkg>-X.Y.Z.tgz`). Workspaces that write `"*"` inherit the root pin through the pnpm workspace; they are not floating as long as the root pins a tarball.

| App | Root | Other workspaces | Packages used |
|---|---|---|---|
| open-ketoan | 0.9.0 (7 packages) | `apps/*`, `packages/*`, 13 `modules/*` use `"*"` | cli, contracts, module-sdk, platform, server, web-shell, testing |
| open-cake | 0.8.1 (cli only) | `apps/api` 0.8.1 (contracts, module-sdk, platform, server), `apps/web` 0.8.1 (web-shell) | 6 |
| open-kiot | 0.8.1 (cli only) | `apps/api` 0.8.1 (+ **catalog**), `apps/web` 0.8.1, `modules/ban-hang`, `modules/quay` 0.8.1 (platform) | 7 |

Consequence for UIU-02: the plan must read **every** workspace `package.json`, classify each spec (release tarball, `*`, `workspace:`, semver range, `file:` / `link:`), and report mixed versions. Reading the root alone misses six of open-kiot's nine pins.

## 3. Managed AGENTS block drift (the inheritance gap, measured)

`bizcity:loi-truoc@1` block between `<!-- bizcity:loi-truoc@1` and `<!-- /bizcity:loi-truoc -->`, line endings normalised to LF, SHA-256 first 12 hex:

| Source | Block digest | `project <id>` | `dupes` | `reconcile` |
|---|---|---|---|---|
| Platform template `templates/loi-truoc/AGENTS-khoi.md` | `ed058a5500fa` <!-- [2026-12-15 11:58 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-02a — sửa số: bản đầu băm mẫu kèm dấu xuống dòng cuối (55309b3eff27), các repo thì không; `bizcity upgrade plan` băm cùng một cách và bắt được chỗ lệch --> | ✓ | ✗ | ✗ |
| open-silk | `ed058a5500fa` (= template) | ✓ | ✗ | ✗ |
| open-cake | `c067541038bb` | ✓ | ✗ | ✗ |
| open-kiot | `c067541038bb` | ✓ | ✗ | ✗ |
| open-ketoan | `fbda4113cfab` | ✗ | ✗ | ✗ |
| four kits | none (no block) | — | — | — |
| opensilk-pilot-dieu-chuyen | `a8ad1275a3be` | ✗ | ✗ | ✗ |

Findings:

1. **No consumer app matches the Platform template byte for byte** (only open-silk itself does). Package version and agent guidance have separate life cycles: open-ketoan is on the newest core (0.9.0) with the oldest guidance; Cake and Kiot are on older core (0.8.1) with newer guidance. This confirms §1.2 finding 1 of the specification with current data.
2. **The template itself does not yet name `dupes` or `reconcile`** although `tools/silk.mjs` on Platform main implements `find`, `dupes`, `project`, `reconcile`, `impact`, `stale`, `gate`, `index`, `check`, `readme`, `publish`, `kpi`, `daily`. UIU-03 extends the template once, at Platform, then syncs it.
3. **The four kits have no managed block at all.** New apps from a kit start without the guidance existing apps have. UIU-03 adds the block through the kit starter path, not by copying text.

## 4. Knowledge, Trust and claims

| App | Silks on main | `docs/silk/index.json` | `bizcity.lint.json` | Git hook |
|---|---|---|---|---|
| open-ketoan | 12 | `bizcity_silk_index@1`, 12 items | ✓ | `.githooks/pre-push` |
| open-cake | 0 | `bizcity_silk_index@1`, 0 items (valid, empty) | ✓ | — |
| open-kiot | 0 | `bizcity_silk_index@1`, 0 items (valid, empty) | ✓ | — |
| open-silk | 1 | 1 item | ✓ | — |

- **CLI today** (`packages/cli/src/cli.mjs`): `doctor`, `template list|check|digest|create`, `dev link-core`, `module *`, `migrate *`, `instance *`, `repair *`, `uif check`. There is **no** `upgrade` and **no** `release check` command. `tools/kiem-ban-phat-hanh.mjs` verifies a release folder (`bizcity_release_manifest@1`, SHA256SUMS, SBOM) but is not shipped inside `@bizcity/cli`.
- **Claims:** S005-UC-1…2 is still "proposed, waiting for lane R" (CLAIMS row 259). PHASE-009 takes it over (one row, linked). Open pull requests on open-silk (#728, #727, #726 PHASE-008 web-shell; #336, #333, #205, #168 older) do not touch `packages/cli`, `tools/ban-phat-hanh.mjs` or `docs/phases/PHASE-009-*`.
- **Numbers:** ADR-0018 is named by DU-D1 (document type registry, PHASE-005 · 33) but not written; PHASE-009 takes **ADR-0019**. Platform has its own PHASE-009-I18N and PHASE-010-LINT; this PHASE-009 is open-silk's.

## 5. Commands that produce these numbers

```bash
# heads (each local clone)
git -C <repo> fetch origin -q && git -C <repo> rev-parse --short=8 origin/main
# pins per workspace
git -C <app> ls-tree -r --name-only origin/main | grep -E '(^|/)package\.json$' \
  | while read f; do git -C <app> show origin/main:$f | grep -o '"@bizcity/[a-z-]*": *"[^"]*"' | sed "s|^|$f: |"; done
# managed block digest
ext() { awk '/<!-- bizcity:loi-truoc@1/{f=1} f{print} /<!-- \/bizcity:loi-truoc -->/{f=0}' | tr -d '\r'; }
b=$(git -C <repo> show origin/main:AGENTS.md | ext); printf '%s' "$b" | sha256sum | cut -c1-12   # no trailing newline, same as the CLI
```

From UIU-02 on, `bizcity upgrade plan --dir <app> --json` reports the same inventory (pins per workspace, block digest, Silk index) for one app, without reading `origin/main` by hand.
