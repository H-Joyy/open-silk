// [2026-12-16 12:58 PM Johnny Chu - Chu Hoàng Anh] UIU-08 — freshDb nhận loadMigrations: hàm chạy SAU khi lõi trỏ vào CSDL thử, nên được phép import gói nạp lõi (catalog) bên trong.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';

process.env.OTEL_SDK_DISABLED = 'true';
const T = await import('../dist/index.js');

test('freshDb: loadMigrations ⇒ gọi sau khi trỏ lõi vào CSDL thử; import lõi bên trong không chụp cấu hình cũ', { skip: T.testDbSkip() }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'oc-lazy-src-'));
  writeFileSync(path.join(dir, '0950_lazy_probe.sql'), 'CREATE TABLE lazy_probe (id int);\n');
  let seen;
  const fresh = await T.freshDb('oc_t_testing_lazy', {
    loadMigrations: async () => {
      const { env } = await import('@bizcity/platform/config/env'); // như import '@bizcity/catalog'
      seen = env.DATABASE_URL;
      return [{ name: 'lazy', dir }];
    },
  });
  assert.equal(seen, fresh.url, 'hàm chạy khi lõi đã trỏ vào CSDL thử');
  assert.ok(fresh.applied.some((f) => String(f).includes('0950_lazy_probe')), JSON.stringify(fresh.applied));
  const c = new pg.Client({ connectionString: fresh.url }); await c.connect();
  try { assert.equal((await c.query("SELECT to_regclass('public.lazy_probe') IS NOT NULL AS ok")).rows[0].ok, true); } finally { await c.end(); }
});
