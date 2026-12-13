# Running a large test suite with `bizcity-test`

<!-- [2026-12-13 07:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 ATR-07 — hướng dẫn bật tuỳ chọn: cấu hình, cách ly, đọc kết quả, dọn sau sự cố -->

Experimental, opt-in, development only. It runs your existing `node:test` or Vitest files in batches, gives each batch its own process and database, and records the run so that "everything passed" can be checked afterwards. Your `test` script does not change.

It ships in `@bizcity/testing` from the first release after 0.8.0. Before that, run `packages/testing/bin/bizcity-test.mjs` from an Open Silk checkout.

## 1. Decide whether you need it

Use it when a run is long enough that people skip it, or when you need evidence that no file was silently left out. A suite that finishes in seconds gains nothing: each batch starts its own process.

## 2. Configure

`bizcity.test.json`, next to your `package.json`, committed to git.

```json
{ "repo": "my-app", "runner": "node-test", "roots": ["test"], "suffix": [".test.mjs"],
  "serial": ["test/roles-"], "warmup": true,
  "database": { "env": "DATABASE_URL", "prefix": "myapp_test" } }
```

| Key | Meaning |
|---|---|
| `runner` | `node-test` (one file per batch) or `vitest` (`batchSize` files per batch) |
| `serial` | Path prefixes that run alone, after everything else |
| `exclude` | `{ "file", "reason" }`; the reason is mandatory and recorded |
| `allowSkips` | `{ "file", "max", "reason" }`; any other skipped or todo case blocks the run |
| `warmup` | Run one batch first, so server-wide objects are created once |
| `timeoutMs`, `totalTimeoutMs` | Limit per batch and for the whole run |
| `database.allowHosts` | Test servers that are not `localhost` |

## 3. Isolation: what you must make true

The runner isolates processes and databases. It cannot detect shared state for you.

- Read the database suffix from `TEST_DB_SUFFIX` (`freshDb` from `@bizcity/testing` already does).
- `database.env` names the variable that receives the batch database. If your tests create their own databases from `TEST_DATABASE_URL`, point it at a name your code never reads (for example `BATCH_DATABASE_URL`): a test that writes `DATABASE_URL ??= …` would otherwise silently use the empty batch database.
- A test that skips itself when `TEST_DB_SUFFIX` is set needs an `allowSkips` entry: the runner always sets it.
- Put a file in `serial` when it changes something the whole database server shares: roles with fixed names, fixed database names, server settings.
- Do the same for fixed ports, fixed temporary paths and external services.
- Never point `TEST_DATABASE_URL` at a server that holds real data. `DATABASE_URL` from your shell is removed from child processes.

## 4. Run

```bash
npx bizcity-test plan                     # scope and batches; runs nothing
TEST_DATABASE_URL=postgres://…@127.0.0.1:5432/postgres npx bizcity-test run
npx bizcity-test run --workers 2          # opt in to parallel batches, after one worker is green
npx bizcity-test inspect --run-id <id> --require-full
```

Adopt it in this order: compare the case count with your own command; get a green run with one worker; then try two, then four. A file that fails only with several workers shares state — fix it or list it in `serial`.

The number of workers is capped by CPUs, free memory and free database connections; the run says when it lowers your request.

## 5. Read the result

Only `PASS (full)` means every planned file ran, from a clean commit.

| Code | What to do |
|---|---|
| `FILE_FAILED`, `BATCH_FAILED` | Read the child run's `output.log` |
| `FILE_NOT_RUN` | A worker stopped before those cases finished, even if the report calls the file passed. Find the crash in the log; run the batch again |
| `FILE_MISSING`, `BATCH_MISSING` | The run stopped early, or the runner did not load the file |
| `SKIP_NOT_ALLOWED` | Remove the skip, or declare it with a reason |
| `SOURCE_CHANGED` | Something committed or edited tests during the run |
| `CLEANUP_FAILED` | See below |

`npx bizcity-test run --batch 3 --retry-of <id>` re-runs one batch. It is recorded as a partial run and does not turn the earlier failure into a pass.

## 6. After a crash

`Ctrl+C` stops child processes, drops their databases and records the run as `ABORTED`. A killed runner (power loss, `kill -9`) cannot clean up:

```bash
TEST_DATABASE_URL=… npx bizcity-test clean --run-id <id>
```

It drops only databases carrying that run's token and keeps any that still has a connection. The run id is the folder name under `.bizcity/evidence/runs/`.

## 7. Limits

- A release gate still needs its own policy; `inspect --require-full` only says the evidence is complete and intact.
- Disk space is not checked.
- Evidence stays on your machine. Nothing is uploaded.
