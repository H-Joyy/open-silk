# ADR-0020 — Refresh table statistics after a large import

<!-- [2026-12-18 11:05 PM Johnny Chu - Chu Hoàng Anh] PERF-PS01 Q-STAB-5 A — đề xuất, chờ chủ duyệt cơ chế quyền và lane R nhận -->

**Status:** Proposed. The owner chose option A of Q-STAB-5 on 2026-12-18 ("đồng ý A"). The privileged mechanism in §2 D2 still needs owner approval.
**Lane:** R (core database and import path). Measurement and the PS-01 verifier stay with lane I.
**Related:** ADR-0013 (app runtime role), [STABILITY-BLOCKED-DECISIONS](../trust/STABILITY-BLOCKED-DECISIONS.md) PERF-PS01 · Q-STAB-5, PS-01 in `docs/trust/stability-properties.json`.

## 1. Context

PS-01 (latency SLO) fails on linux-ref. The main cause has been measured: right after 10 000 rows are added to a tenant, Postgres still holds stale statistics. It estimates 24 rows and plans the default list as Bitmap Heap Scan + sort of every row of the tenant (5.1 ms). After `ANALYZE` it uses the existing `(tenant_id, code)` index with Incremental Sort and reads 52 rows (0.17 ms). With `ANALYZE` after seeding, the approved PS-01 profile drops from p95 61.2 ms to 22.3 ms (run `stab-20261218T154430Z`). Autovacuum fixes this on its own after up to a minute (`autovacuum_naptime`). Until then every list of that tenant is slow, which is exactly the "open the list right after importing" moment.

The core cannot simply run `ANALYZE` after an import. Under ADR-0013 the app runtime role does not own tables, and on Postgres 16 `ANALYZE` by a non-owner prints `WARNING: permission denied to analyze "<table>", skipping it` and does nothing (checked on PG 16.15). There is no error, so a naive call would look like it worked.

## 2. Decisions (proposed)

- **D1 — When.** After an entity import commits at least `IMPORT_ANALYZE_MIN_ROWS` rows (proposed 1 000), on both paths: synchronous `import` and the background `importStart` job (`entity/import-jobs.ts`). Smaller imports rely on autovacuum.
- **D2 — How (needs owner approval).** A core migration adds `bizcity_refresh_stats(rel regclass)` as `SECURITY DEFINER`, owned by the migration owner, with `SET search_path = pg_catalog`. It runs `ANALYZE` only if `rel` is an ordinary table in schema `public` or a `mod_*` schema, and refuses anything else. The runtime role gets `EXECUTE` through the existing ADR-0013 grants. Apps that revoke function rights keep their revocation (ADR-0013 appendix A).
- **D3 — Never fail the import.** The call runs after commit, in its own short transaction. On error or refusal the core logs one warning line (table name, row count, error code, no data) and returns the import result unchanged.
- **D4 — Evidence.** A test checks that the runtime role really refreshes `pg_stat_user_tables.last_analyze` through the function, that a call by a non-owner without the function is still skipped (guards against "looks like it worked"), and that a non-table or another schema is refused. PS-01 then seeds its 10 000 rows through the entity import path instead of raw SQL, so the verifier measures what a user gets after a real import. The SLO and load profile do not change.

## 3. Alternatives considered

- **Verifier runs `ANALYZE` itself (Q-STAB-5 B).** Rejected by the owner: it changes the measurement condition and leaves the post-import window slow in production.
- **Lower per-table autovacuum thresholds in migrations.** Still waits up to `autovacuum_naptime`. Does not close the window.
- **Give the runtime role table ownership or `pg_maintain`.** The first breaks ADR-0013. The second exists only from Postgres 17.

## 4. Consequences

- One new privileged function in core. Its surface is a single `ANALYZE` on an allowed table. The cost is bounded by the table size and only runs after imports of ≥ 1 000 rows.
- PS-01 stays FAIL until the change ships and a DEEP run on linux-ref passes. No rerun-until-green.
