// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-18 10:09 PM Johnny Chu - Chu Hoàng Anh] STAB BC-03 (Q-STAB-4 A) — smoke nghiệp vụ của personal-assets trên lõi do core.mjs tìm (OPENSILK_CORE = bản phát hành):
//   tạo một tài sản qua API → đọc lại qua API → có dòng sổ yêu cầu (action_requests) + sổ kiểm toán (audit_logs) của lần ghi → sao lưu CSDL (pg_dump trong container máy thử)
//   → khôi phục vào CSDL CÁCH LY → vân dữ liệu (fingerprintDatabase của LÕI ĐANG DÙNG) khớp và tài sản có ở bản khôi phục.
//   Tên *.smoke.mjs (không phải *.test.mjs): bộ test thường của app và tools/app-tren-ban-phat-hanh.mjs không chạy tệp này; verifier BC-03 chạy nó.
//   Không có container có pg_dump (TEST_PG_CONTAINER) ⇒ bỏ qua (không PASS). Đột biến PA_SMOKE_MUTANT=drop-row: xoá một dòng ở bản khôi phục ⇒ đối soát phải báo lệch.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { core, fromCore } from '../../core.mjs';
const { csdlMoi, skip: khongCsdl } = await import(core('platform/test/_csdl.mjs'));

const CT = process.env.TEST_PG_CONTAINER || 'oc-test-pg';
const docker = (...a) => spawnSync('docker', a, { encoding: 'utf8', maxBuffer: 64 << 20 });
const coDocker = !khongCsdl && docker('exec', CT, 'pg_dump', '--version').status === 0;
const skip = khongCsdl || (!coDocker && `không có container ${CT} có pg_dump (đặt TEST_PG_CONTAINER)`) || undefined;
process.env.DB_SET_ROLE = 'oc_app';
const url = await csdlMoi('oc_t_pa_smoke');
const pg = (await fromCore('pg')).default;
let built; const rac = [];
after(async () => {
  if (built) { await built.app.close(); await built.db.destroy(); }
  for (const d of rac) docker('exec', CT, 'dropdb', '-U', new URL(url).username, '--if-exists', '--force', d);
});

test('BC-03 smoke: tạo → đọc lại → ghi sổ → sao lưu → khôi phục cách ly → đối soát khớp', { skip }, async () => {
  const A = await import('../../app.mjs');
  built = await A.buildPersonalAssetsApp({ seed: true });
  const req = (method, u, body, key) => built.app.inject({ method, url: u, headers: { 'x-api-key': built.key, ...(key ? { 'idempotency-key': key } : {}) }, ...(body ? { payload: body } : {}) });
  const c = await req('POST', '/api/v1/personal/assets', { name: 'Máy giặt smoke', category: 'electronics', purchased_on: '2026-12-01', purchase_price: '7500000' }, 'bc03-smoke-tao');
  assert.equal(c.statusCode, 200, c.body);
  const id = c.json().data.id;
  const r = await req('GET', `/api/v1/personal/assets/${id}`);
  assert.equal(r.statusCode, 200, r.body); assert.equal(r.json().data.name, 'Máy giặt smoke');

  const db = new URL(url).pathname.slice(1); const user = new URL(url).username; const dich = `${db}_kp`;
  const c1 = new pg.Client({ connectionString: url }); await c1.connect();
  let want;
  try {
    assert.ok(Number((await c1.query("SELECT count(*) n FROM action_requests WHERE idem_key = 'bc03-smoke-tao'")).rows[0].n) >= 1, 'lần ghi phải có dòng sổ yêu cầu');
    assert.ok(Number((await c1.query("SELECT count(*) n FROM audit_logs WHERE idempotency_key = 'bc03-smoke-tao'")).rows[0].n) >= 1, 'lần ghi phải có dòng sổ kiểm toán');
    const { fingerprintDatabase } = await import(core('platform/dist/db/site-backup.js'));
    want = await fingerprintDatabase(c1);
  } finally { await c1.end(); }
  const d1 = docker('exec', CT, 'pg_dump', '-U', user, '-Fc', '-f', `/tmp/${db}.dump`, db); assert.equal(d1.status, 0, d1.stderr);
  rac.push(dich);
  docker('exec', CT, 'dropdb', '-U', user, '--if-exists', '--force', dich);
  const d2 = docker('exec', CT, 'createdb', '-U', user, dich); assert.equal(d2.status, 0, d2.stderr);
  const d3 = docker('exec', CT, 'pg_restore', '-U', user, '--no-owner', '-d', dich, `/tmp/${db}.dump`); assert.equal(d3.status, 0, d3.stderr);
  docker('exec', CT, 'rm', '-f', `/tmp/${db}.dump`);
  const u2 = new URL(url); u2.pathname = `/${dich}`;
  const c2 = new pg.Client({ connectionString: u2.toString() }); await c2.connect();
  try {
    if (process.env.PA_SMOKE_MUTANT === 'drop-row') await c2.query('DELETE FROM pa_assets WHERE id = $1', [id]);
    const { fingerprintDatabase, compareFingerprints } = await import(core('platform/dist/db/site-backup.js'));
    const lech = compareFingerprints(want, await fingerprintDatabase(c2));
    assert.deepEqual(lech, [], `bản khôi phục lệch: ${lech.join('; ')}`);
    assert.equal((await c2.query('SELECT name FROM pa_assets WHERE id = $1', [id])).rows[0]?.name, 'Máy giặt smoke');
  } finally { await c2.end(); }
});
