// [2026-12-16 10:05 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 RC-01 (OpenSilk Property Stability, lane I) — "khôi phục giữ bất biến tại điểm khôi phục".
//   Dùng lại AT-20 (backupSite + drillRestore thật, pg_dump / pg_restore trong container máy thử) — chỉ test, không đổi mã.
//   Thuộc tính: dữ liệu sinh từ seed (tiền numeric, Unicode tổ hợp, NULL, jsonb lồng, chuỗi rỗng / khoảng trắng) ghi vào site; sao lưu; sau ảnh chụp site
//   ghi thêm (cập nhật + chèn + xoá, sinh từ seed). Oracle ĐỘC LẬP với vân của manifest: dòng đọc từ database cách ly = đúng bản trong bộ nhớ JS tại điểm sao lưu
//   (không chứa ghi sau ảnh chụp), và bất biến nghiệp vụ Σ tiền = tổng đã ghi ở bảng tổng, khớp tại điểm khôi phục.
//   Đột biến: bộ công cụ sao lưu bỏ dữ liệu một bảng (pg_dump --exclude-table-data) ⇒ khôi phục thiếu dòng ⇒ phải bị bắt (cả oracle lẫn đối soát của drill).
//   Cần container có pg_dump (TEST_PG_CONTAINER, mặc định oc-test-pg); không có ⇒ SKIP (BLOCKED trong bảng ổn định), không phải PASS.
//   Chạy lại: STAB_SEED=<seed> TEST_PG_CONTAINER=<tên> TEST_DATABASE_URL=… node --test packages/platform/test/stab-rc01-restore.test.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { base, csdlMoi, csdlTrong, HAU_TO } from './_csdl.mjs';

const pg = createRequire(import.meta.url)('pg');
const SEED = Number(process.env.STAB_SEED ?? 20261216);
const CT = process.env.TEST_PG_CONTAINER || 'oc-test-pg';
const docker = (...a) => spawnSync('docker', a, { encoding: 'utf8', maxBuffer: 64 << 20 });
const coDocker = !!base && docker('exec', CT, 'pg_dump', '--version').status === 0;
const skip = !base ? 'không có TEST_DATABASE_URL' : !coDocker ? `không có container ${CT} có pg_dump (đặt TEST_PG_CONTAINER)` : false;
process.env.CONTROL_MIGRATIONS_DIR = fileURLToPath(new URL('./fixtures/control-migrations', import.meta.url));

const siteUrl = await csdlMoi('oc_t_stab_rc01_site');
const B = await import('../dist/db/site-backup.js');

const inCt = (conn) => { const u = new URL(conn); return { db: decodeURIComponent(u.pathname.slice(1)), env: ['-e', `PGPASSWORD=${decodeURIComponent(u.password)}`], args: ['--host=127.0.0.1', '--port=5432', `--username=${decodeURIComponent(u.username)}`] }; };
const chay = (r, what) => { if (r.status !== 0) throw new Error(`${what} lỗi (mã ${r.status}): ${(r.stderr || r.stdout || '').trim().slice(0, 300)}`); return r.stdout; };
let n = 0; const tmpIn = () => `/tmp/oc_stab_rc01_${HAU_TO}_${process.pid}_${++n}.dump`;
const vao = (file) => { const t = tmpIn(); chay(docker('cp', file, `${CT}:${t}`), 'docker cp vào'); return t; };
let dumpExtra = []; // đột biến: thêm cờ cho pg_dump
const tools = {
  async available() { return coDocker; },
  async dump(conn, file) { return this.dumpAt(conn, file, null); },
  async dumpAt(conn, file, snapshot) {
    const c = inCt(conn); const t = tmpIn();
    try { chay(docker('exec', ...c.env, CT, 'pg_dump', '--format=custom', `--file=${t}`, ...(snapshot ? [`--snapshot=${snapshot}`] : []), ...dumpExtra, ...c.args, c.db), 'pg_dump'); chay(docker('cp', `${CT}:${t}`, file), 'docker cp ra'); }
    finally { docker('exec', CT, 'rm', '-f', t); }
  },
  async list(file) { const t = vao(file); try { return chay(docker('exec', CT, 'pg_restore', '--list', t), 'pg_restore --list'); } finally { docker('exec', CT, 'rm', '-f', t); } },
  async restore(conn, file) { const c = inCt(conn); const t = vao(file); try { chay(docker('exec', ...c.env, CT, 'pg_restore', '--exit-on-error', `--dbname=${c.db}`, ...c.args, t), 'pg_restore'); } finally { docker('exec', CT, 'rm', '-f', t); } },
};
const q1 = async (u, s, a) => { const c = new pg.Client({ connectionString: u }); await c.connect(); try { return (await c.query(s, a)).rows; } finally { await c.end(); } };
const PARENT = `oc_t_stab_rc01_cha_${HAU_TO}`;
const cleanup = [];
after(async () => { for (const f of cleanup.reverse()) await f().catch(() => undefined); });

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const TEXTS = ['', ' ', 'Hoà', 'Hòa', 'đầu  ', '"nháy"', '\t'];

let slug = null;
async function setup() {
  if (slug) return slug;
  const siteDb = new URL(siteUrl).pathname.slice(1);
  const ctlUrl = await csdlTrong('oc_t_stab_rc01_ctl');
  const Reg = await import('../dist/db/site-registry.js');
  const P = await import('../dist/db/site-provisioner.js');
  await q1(base, `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${PARENT}') THEN CREATE ROLE ${PARENT} NOLOGIN; END IF; END $$`).catch((e) => { if (e.code !== '23505' && e.code !== '42710') throw e; });
  await Reg.configureSiteRegistryForTest(ctlUrl);
  P.configureProvisionerForTest({ adminUrl: base, parentRole: PARENT });
  B.setPgToolsForTest(tools);
  cleanup.push(async () => {
    for (const { datname } of await q1(base, 'SELECT datname FROM pg_database WHERE datname LIKE $1', [`${siteDb}\\_%`])) await q1(base, `DROP DATABASE IF EXISTS "${datname}" WITH (FORCE)`);
    await q1(base, `DROP DATABASE IF EXISTS "${new URL(ctlUrl).pathname.slice(1)}" WITH (FORCE)`);
    await q1(base, `DROP ROLE IF EXISTS ${PARENT}`);
  });
  cleanup.push(async () => { B.setPgToolsForTest(undefined); await Reg.configureSiteRegistryForTest(undefined); });
  await q1(siteUrl, 'CREATE TABLE stab_rc01_dong (id int PRIMARY KEY, ten text, tien numeric(18,2) NOT NULL, meta jsonb); CREATE TABLE stab_rc01_tong (k int PRIMARY KEY, tong numeric(20,2) NOT NULL);');
  const ver = await q1(siteUrl, "SELECT max(name) v FROM schema_migrations WHERE name ~ '^[0-9]{4}_'");
  slug = `stab-rc01-${HAU_TO || 'x'}`.slice(0, 30);
  await Reg.ensureControlSchema();
  await q1(ctlUrl, `INSERT INTO sites (id, slug, status, db_host, db_name, schema_version) VALUES ($1, $2, 'active', '127.0.0.1', $3, $4)`, [P.newSiteId(), slug, siteDb, ver[0].v]);
  return slug;
}

/** Ghi dữ liệu sinh từ seed; trả mô hình trong bộ nhớ (chuỗi chuẩn hoá theo cột). */
async function writeData(r, round) {
  await q1(siteUrl, 'TRUNCATE stab_rc01_dong, stab_rc01_tong');
  const rows = Array.from({ length: int(r, 20, 120) }, (_, i) => ({ id: i + 1, ten: r() < 0.15 ? null : `${TEXTS[int(r, 0, TEXTS.length - 1)]}${round}`, tien: (int(r, -99_999_999, 99_999_999) / 100).toFixed(2), meta: r() < 0.3 ? null : { lo: int(r, 0, 9), con: { s: TEXTS[int(r, 0, TEXTS.length - 1)] } } }));
  for (const x of rows) await q1(siteUrl, 'INSERT INTO stab_rc01_dong VALUES ($1, $2, $3, $4)', [x.id, x.ten, x.tien, x.meta === null ? null : JSON.stringify(x.meta)]);
  const sum = rows.reduce((s, x) => s + BigInt(x.tien.replace('.', '')), 0n);
  await q1(siteUrl, 'INSERT INTO stab_rc01_tong VALUES (1, $1)', [(Number(sum) / 100).toFixed(2)]);
  return rows.map((x) => JSON.stringify([x.id, x.ten, x.tien, x.meta])).sort();
}
const readRows = async (u) => (await q1(u, 'SELECT id, ten, tien::text, meta FROM stab_rc01_dong ORDER BY id')).map((x) => JSON.stringify([x.id, x.ten, x.tien, x.meta])).sort();

async function round(r, i) {
  const s = await setup(); const model = await writeData(r, i);
  const bk = await B.backupSite(s, { dir: mkdtempSync(path.join(tmpdir(), 'stab-rc01-')) });
  // ghi sau ảnh chụp: không được có trong bản khôi phục
  await q1(siteUrl, "UPDATE stab_rc01_dong SET ten = 'sau sao lưu' WHERE id = 1; DELETE FROM stab_rc01_dong WHERE id = 2; INSERT INTO stab_rc01_dong VALUES (99999, 'sau', 1, NULL)");
  const d = await B.drillRestore(s, { backupId: bk.id, keep: true });
  const iso = base.replace(/\/[^/]*$/, `/${d.isolatedDb}`);
  let got = [], inv = null;
  try {
    got = await readRows(iso).catch(() => []);
    inv = (await q1(iso, 'SELECT (SELECT coalesce(sum(tien), 0) FROM stab_rc01_dong) = (SELECT tong FROM stab_rc01_tong WHERE k = 1) AS ok').catch(() => [{ ok: false }]))[0].ok;
  } finally { await q1(base, `DROP DATABASE IF EXISTS "${d.isolatedDb}" WITH (FORCE)`); }
  return { drillOk: d.ok, mismatches: d.mismatches, same: JSON.stringify(got) === JSON.stringify(model), invariant: inv, rows: model.length };
}
async function propertyRC01({ seed, rounds, mutant = false }) {
  const r = rng(seed); dumpExtra = mutant ? ['--exclude-table-data=public.stab_rc01_dong'] : [];
  try {
    for (let i = 0; i < rounds; i++) {
      const res = await round(r, i);
      if (!res.same || !res.invariant) return { counterexample: { seed, round: i, ...res, replay: `STAB_SEED=${seed}` } };
    }
  } finally { dumpExtra = []; }
  return { counterexample: null };
}

test('STAB RC-01 positive: một lần sao lưu → khôi phục cách ly ⇒ đúng dữ liệu tại điểm sao lưu, bất biến tổng giữ', { skip, timeout: 300_000 }, async () => {
  const res = await propertyRC01({ seed: 7, rounds: 1 });
  assert.equal(res.counterexample, null, JSON.stringify(res.counterexample));
});

test(`STAB RC-01 systematic: 3 vòng dữ liệu sinh từ seed ${SEED} (tiền âm / dương, Unicode, NULL, jsonb) + ghi sau ảnh chụp ⇒ khôi phục đúng ảnh chụp`, { skip, timeout: 600_000 }, async () => {
  const res = await propertyRC01({ seed: SEED, rounds: 3 });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
});

test('STAB RC-01 negative: đột biến sao lưu bỏ dữ liệu một bảng ⇒ thuộc tính bắt được (và đối soát của drill cũng báo)', { skip, timeout: 300_000 }, async () => {
  const res = await propertyRC01({ seed: SEED, rounds: 1, mutant: true });
  assert.ok(res.counterexample && !res.counterexample.same, `phải bắt đúng lý do (thiếu dòng): ${JSON.stringify(res.counterexample)}`);
  assert.equal(res.counterexample.drillOk, false, 'đối soát vân của drill cũng phải báo lệch');
});
