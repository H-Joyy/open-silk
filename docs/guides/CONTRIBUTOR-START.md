# Start here: contributing to the Open Silk framework

<!-- [2026-12-18 03:16 PM Johnny Chu - Chu Hoàng Anh] CONTRIB-START — lối vào cho người đóng góp lõi có quyền ghi: thứ tự làm, cổng kiểm chạy cục bộ, ghim Silk, việc nên tối ưu trước -->

For people with write access who change the framework itself (`packages/*`, `tools/*`, `docs/*`). The full rules are in [AGENTS.md](../../AGENTS.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md); this page gives the order to do things in and the parts that are easy to miss. You can open, review and merge your own PRs: nothing waits for a maintainer except releases.

## 1. Before you write code

1. **Pick a lane and claim the work.** Lanes and who edits which shared files: [docs/phases/LANES.md](../phases/LANES.md). Add one row to [docs/phases/CLAIMS.md](../phases/CLAIMS.md) (lane, task, files, branch, `đang làm`, date) before coding. If an open row already covers the same files, stop and ask in LANES §6. Several people and agents merge into `main` within the same hour.
2. **Look for what exists.** `node tools/tim-loi.mjs <keyword>` (Vietnamese or English), then the known failures in [docs/LOI-DA-GAP.md](../LOI-DA-GAP.md). If the core has it, use it.
3. **A bug fix starts with a test** that fails before the fix, and adds one row to LOI-DA-GAP.

## 2. Branch, commit, PR

- Branch from `main`; one change per PR; the PR template asks what you looked up and whether the core changed (`yes` / `no` / `unknown`, never a guess).
- `git commit -s` (DCO). No `Co-Authored-By` or "Generated with" lines for any AI tool.
- **Change stamp:** a functional edit carries a comment with your name, the local time and the task id, written in the file's own comment syntax, for example `// [2026-12-18 03:16 PM Your Name] PHASE-008 SUC-01c — what changed`. Read the time from the clock (`date "+%Y-%m-%d %I:%M %p"`) right before you write it; a stamp later than the clock is wrong.
- **Merge with a merge commit, not squash or rebase.** Trust Silks pin the commit they were generated from (§4); squashing creates a new commit and the pin no longer exists on `main`.
- `main` refuses force-push and deletion. Nothing else is required to merge: no review, no green CI. That makes §3 your job.
- Before merging, fetch `main` again. If it moved, merge it into your branch and rerun what your change touches; conflicts in `CHANGELOG.md` and `CLAIMS.md` are normal: keep both entries.

## 3. Checks to run before you merge

CI is not running at the moment (account billing). Run these locally and paste the real output in the PR (`PASS`, `FAIL` or `SKIP`, never rounded up):

```bash
pnpm install && pnpm run build && pnpm run typecheck
pnpm test                                   # framework checks + package tests
node tools/kiem-lien-ket.mjs                # dead links in docs
node tools/kiem-bao-mat.mjs                 # security findings: "mới 0"
node tools/kiem-ranh-gioi.mjs --strict      # core boundary
node tools/stability-silk.mjs --check       # Trust Silks match the catalog
node tools/stability-maturity.mjs --check   # stability evidence still matches the test files
```

Some checks read the sibling repository [bizcity-platform](https://github.com/hoanganh8389/bizcity-platform). Clone it next to this one (or set `BIZCITY_PLATFORM_DIR`), then:

```bash
(cd tools/lean-code && npm ci)              # once: eslint, jscpd, depcruise for the code-quality check
node tools/kiem-lint.mjs                    # "mới 0"
node tools/kiem-lean-code.mjs               # no new or grown debt in the files you touched
node ../bizcity-platform/tools/standard-check.mjs --repo .
```

`kiem-lean-code` compares the whole repository with its debt file. Debt that is already on `main` shows up too: check that none of the listed files are yours. If you want to know what `main` gives, run it once with your changes stashed.

Tests that need Postgres use a disposable test server only (`TEST_DATABASE_URL`, a container you started). Never point a test at a real or shared database. `bizcity-test` ([ADAPTIVE-TEST-RUNNER.md](ADAPTIVE-TEST-RUNNER.md)) runs the platform suite in parallel with one database per batch and keeps the evidence.

### Windows and Linux cover different cases

<!-- [2026-12-18 06:57 PM Johnny Chu - Chu Hoàng Anh] CONTRIB-START — Linux và Windows phủ ca khác nhau; công thức chạy trên Linux -->

Some cases run on one system only, and a skipped case is not a pass. Measured once on `packages/platform` (Windows: `main` 1d182df9, 1052 passed, 7 skipped; Linux: `main` e8bb9371, 1050 passed, 9 skipped; 0 failed on both):

| Only Windows here runs | Only Linux runs | Skipped on both |
|---|---|---|
| the five restore tests that `docker exec` into `TEST_PG_CONTAINER` (`at20`, `at28`, `dien-tap-khoi-phuc`, `stab-rc01`, the retry case of `backup-access-retry`) | POSIX file modes (`backup-access-retry`, guards the #678 fix) and symlink cases (`at05-load-policy`, `khuon-mau`; Windows needs developer mode) | opt-in cases: `LIST_EXPORT_BENCH=1`, `TEST_DB_SUFFIX` |

A fix in one of those areas is covered only when the system that runs its case has run it. To run the suite on Linux without a Linux machine, use the `postgres:16` image (it has `pg_dump` 16) with Node 22 copied in, a git clone of your commit with tags, `bizcity-platform` next to it, and your disposable test database:

```bash
git bundle create ../oc.bundle HEAD --tags                      # your commit and the release tags
docker volume create node22 && docker run --rm -v node22:/n node:22-bookworm cp -a /usr/local/. /n/
docker run --rm -v node22:/opt/node:ro -v "$PWD/..":/fix:ro -v "$PWD":/src:ro -v "$PWD/../bizcity-platform":/bizcity-platform:ro -v "$PWD/../linux-evidence":/out \
  -e TEST_DATABASE_URL="postgres://USER:PASSWORD@host.docker.internal:PORT/postgres" --entrypoint sh postgres:16 -c '
  export PATH=/opt/node/bin:$PATH COREPACK_ENABLE_DOWNLOAD_PROMPT=0
  apt-get update -qq && apt-get install -y -qq git >/dev/null
  git clone -q /fix/oc.bundle /w && cd /w && cp /src/packages/platform/bizcity.test.json packages/platform/
  corepack pnpm install --frozen-lockfile && corepack pnpm -r run build
  node packages/testing/bin/bizcity-test.mjs run --config packages/platform/bizcity.test.json --workers 4 --root /out/evidence'
```

Your `packages/platform/bizcity.test.json` (see [ADAPTIVE-TEST-RUNNER.md](ADAPTIVE-TEST-RUNNER.md) §2) is copied in. The test database is on your machine, so it must list `"allowHosts": ["host.docker.internal"]` under `database`; the runner refuses any other non-local host. Work inside the container's own file system: file modes do not exist on a folder mounted from Windows. In Git Bash on Windows, put `MSYS_NO_PATHCONV=1` before each `docker run` and write `$(pwd -W)` instead of `$PWD`, or Git Bash rewrites the paths. This recipe was run as written (Git Bash form) on `main` 6b38cf1e: 204 files, 1049 passed, 9 skipped, and `sync-pull.test.mjs` failed once in the parallel run but passed 13/13 cases three times on its own, a flaky test under load rather than a regression. <!-- [2026-12-18 07:22 PM Johnny Chu - Chu Hoàng Anh] CONTRIB-START — giữ evidence ra ngoài container -->Its cause is still unknown: the evidence of that run stayed inside the container and was deleted with it, and 12 more runs of the file next to heavy tests did not fail. That is why the recipe now writes the evidence to `../linux-evidence` (`--root /out/evidence`): read the failing batch there before you remove anything.

## 4. When your change touches what a Trust Silk names

The 30 Trust Silks in `docs/silk/trust.*.silk.md` are generated from [docs/trust/stability-properties.json](../trust/stability-properties.json); never edit them by hand.

- To change a Silk, edit the catalog, then regenerate.
- The generator pins the current commit and every path it names must exist at that commit. So: **commit your code first, then** `node tools/stability-silk.mjs` **and commit the Silks in a second commit.** `--check` then passes.
- If you changed a test file the stability evidence covers, `stability-maturity --check` fails until the evidence is taken again: `TEST_PG_CONTAINER=<your test container> node tools/stability-maturity.mjs --run --budget=deep`. It runs five seeds and takes a while. If a run crashes without output (Node on Windows sometimes does, see L-212 in LOI-DA-GAP), commit the honest result rather than rerunning until green.

## 5. Where optimising the framework pays off first

| What | Where to look |
|---|---|
| Capabilities apps rewrote that belong in the core | [docs/scoreboard/UNG-VIEN-LOI.md](../scoreboard/UNG-VIEN-LOI.md), `node tools/ung-vien-loi.mjs` |
| Code-quality debt (complexity, duplicates, cycles) | `tools/lean-code/no.json`; after you pay some back, shrink it as [tools/lean-code/README.md](../../tools/lean-code/README.md) says (entries are only ever removed) |
| Stability properties still BLOCKED (DI-03, RS-01, BC-03, PS-01, PS-03) | [docs/trust/STABILITY-MATURITY.md](../trust/STABILITY-MATURITY.md), each with its known gap |
| Cases your machine skips | On Windows seven platform test files skip a case (POSIX file modes, symlinks, opt-in cases); a skip is not a pass. Run the suite on the other system before you say a fix is covered (§3) ([ADAPTIVE-TEST-RUNNER.md](ADAPTIVE-TEST-RUNNER.md), the #678 note) <!-- [2026-12-18 04:18 PM Johnny Chu - Chu Hoàng Anh] ONE-SILK ATM — #678 có test, chỉ chạy trên POSIX --> |
| Failures fixed without a test | `node tools/kiem-loi-da-gap.mjs` ("đã sửa chưa test") |

Measure before and after, and write down what you measured. A claim such as "faster" or "fewer tests" needs runs to back it.

## 6. Not on your own

- Releases, version numbers and tags: lane R (see LANES §7.2).
- Approving a mandatory property or an evidence level (M0–M5): the owner only.
- Production servers and real customer data: never from a development machine. Do not publish a security issue that is not fixed yet; report it privately.
