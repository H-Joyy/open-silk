// [2026-12-16 09:24 PM Johnny Chu - Chu Hoàng Anh] STAB-P1 SM-01 (OpenSilk Property Stability, lane I) — "migration chỉ đổi phần được duyệt, giữ nguyên dữ liệu cần bảo toàn".
//   Dùng lại trình chạy migration thật (runMigrations: khoá, mỗi tệp một giao dịch, checksum) + CSDL trống của worktree (csdlTrong) như migrate.test.mjs.
//   Thuộc tính: dữ liệu sinh từ seed (biên: NULL, chuỗi rỗng, khoảng trắng đầu / cuối, Unicode tổ hợp, số âm, số lẻ hai chữ số, ngày biên) + một lô migration
//   "được duyệt" sinh từ seed (thêm cột có mặc định, thêm chỉ mục, thêm bảng, thêm cột NULL) ⇒ các cột cần bảo toàn đọc lại KHỚP mô hình trong bộ nhớ.
//   Oracle độc lập: dấu vân tính từ DỮ LIỆU ĐÃ SINH trong JS (không từ CSDL trước khi nâng), so với dòng đọc lại sau khi nâng; không đọc mã migrate.
//   Đột biến (chỉ là tệp migration thử): "chuẩn hoá" lặng lẽ — trim chuỗi, đổi kiểu numeric(18,2) → numeric(18,0) (làm tròn), đổi NULL thành '' ⇒ phải bị bắt.
//   Chạy lại: STAB_SEED=<seed> TEST_DATABASE_URL=… node --test packages/platform/test/stab-sm01-migration-integrity.test.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';

const { csdlTrong } = await import('./_csdl.mjs');
const url = await csdlTrong('oc_t_stab_sm01');
process.env.DATABASE_URL ??= url ?? 'postgres://x@localhost/x';
const { runMigrations } = await import('../dist/db/migrate.js');
const skip = !url && 'không có TEST_DATABASE_URL';
const SEED = Number(process.env.STAB_SEED ?? 20261216);
const TMP = mkdtempSync(path.join(tmpdir(), 'stab-sm01-'));
after(() => rmSync(TMP, { recursive: true, force: true }));

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const pick = (r, xs) => xs[int(r, 0, xs.length - 1)];

const BASE = 'CREATE TABLE so_cai (id int PRIMARY KEY, ma text NOT NULL, so_tien numeric(18,2) NOT NULL, ghi_chu text NULL, ngay date NOT NULL);';
const TEXTS = ['', ' ', '  đầu', 'cuối  ', 'Hoà', 'Hòa', 'Hòa', 'ABC-001', 'dấu "nháy" \'đơn\'', '\t tab'];
/** Dòng sinh từ seed; luôn có đủ các ca biên (để đột biến nào cũng có dữ liệu để làm hỏng). */
function genRows(r, n) {
  const rows = TEXTS.map((t, i) => ({ id: i + 1, ma: t, so_tien: ['0.00', '-1.50', '12345678901234.99', '0.01'][i % 4], ghi_chu: i % 3 === 0 ? null : t, ngay: ['1900-01-01', '2026-12-31', '2024-02-29'][i % 3] }));
  for (let i = rows.length; i < n; i++) {
    const cents = int(r, -9_999_999, 9_999_999);
    rows.push({ id: i + 1, ma: `${pick(r, TEXTS)}${int(r, 0, 99)}`, so_tien: (cents / 100).toFixed(2), ghi_chu: r() < 0.3 ? null : pick(r, TEXTS), ngay: `20${int(r, 10, 29)}-${String(int(r, 1, 12)).padStart(2, '0')}-${String(int(r, 1, 28)).padStart(2, '0')}` });
  }
  return rows;
}
const fp = (rows) => createHash('sha256').update(JSON.stringify(rows.map((x) => [x.id, x.ma, x.so_tien, x.ghi_chu, x.ngay]))).digest('hex');

/** Migration được duyệt (thay đổi ngữ nghĩa đã khai: chỉ THÊM, không đụng dòng / cột có sẵn). */
const APPROVED = {
  addColumnDefault: (n) => `ALTER TABLE so_cai ADD COLUMN trang_thai_${n} text NOT NULL DEFAULT 'moi';`,
  addIndex: (n) => `CREATE INDEX so_cai_ma_${n} ON so_cai (ma);`,
  addTable: (n) => `CREATE TABLE phu_${n} (id int PRIMARY KEY, so_cai_id int REFERENCES so_cai(id));`,
  addNullableColumn: (n) => `ALTER TABLE so_cai ADD COLUMN ghi_chu_them_${n} text NULL;`,
};
/** Đột biến: "chuẩn hoá" lặng lẽ dữ liệu cũ — kiểu lỗi AT-28 từng bắt (migration app sửa ngầm dữ liệu). */
const MUTANTS = {
  trimText: () => 'UPDATE so_cai SET ma = btrim(ma);',
  roundMoney: () => 'ALTER TABLE so_cai ALTER COLUMN so_tien TYPE numeric(18,0);',
  nullToEmpty: () => "UPDATE so_cai SET ghi_chu = coalesce(ghi_chu, '');",
};

async function freshSchema(c) { await c.query('DROP SCHEMA public CASCADE'); await c.query('CREATE SCHEMA public'); }
async function readBack(c) {
  return (await c.query("SELECT id, ma, so_tien::text AS so_tien, ghi_chu, to_char(ngay, 'YYYY-MM-DD') AS ngay FROM so_cai ORDER BY id")).rows;
}

/** Một ca: dựng bảng, nạp dòng, chạy lô migration; trả { ok, want, got, plan }. */
async function oneCase(c, r, i, extra) {
  await freshSchema(c);
  const d = mkdtempSync(path.join(TMP, `c${i}-`));
  writeFileSync(path.join(d, '0001_so_cai.sql'), BASE);
  await runMigrations(() => {}, { sources: [{ name: 'stab', dir: d }], connectionString: url });
  const rows = genRows(r, int(r, 12, 40));
  for (const x of rows) await c.query('INSERT INTO so_cai (id, ma, so_tien, ghi_chu, ngay) VALUES ($1, $2, $3, $4, $5)', [x.id, x.ma, x.so_tien, x.ghi_chu, x.ngay]);
  const plan = Array.from({ length: int(r, 1, 3) }, () => pick(r, Object.keys(APPROVED)));
  plan.forEach((k, j) => writeFileSync(path.join(d, `${String(j + 2).padStart(4, '0')}_${k.toLowerCase()}.sql`), APPROVED[k](j)));
  if (extra) writeFileSync(path.join(d, `${String(plan.length + 2).padStart(4, '0')}_dot_bien.sql`), MUTANTS[extra]());
  await runMigrations(() => {}, { sources: [{ name: 'stab', dir: d }], connectionString: url });
  const got = await readBack(c);
  return { ok: fp(got) === fp(rows), plan: extra ? [...plan, `MUTANT:${extra}`] : plan, diff: got.find((g, j) => JSON.stringify(g) !== JSON.stringify(rows[j])) };
}

async function propertySM01({ seed, cases, mutants = [] }) {
  const c = new pg.Client({ connectionString: url }); await c.connect();
  const r = rng(seed); const seen = new Set();
  try {
    for (let i = 0; i < cases; i++) {
      const extra = mutants.length ? mutants[i % mutants.length] : null;
      const res = await oneCase(c, r, i, extra);
      res.plan.forEach((p) => seen.add(p));
      if (!res.ok) return { counterexample: { seed, case: i, plan: res.plan, diff: res.diff, replay: `STAB_SEED=${seed}` }, variants: [...seen] };
    }
    return { counterexample: null, variants: [...seen] };
  } finally { await c.end(); }
}

test('STAB SM-01 positive: một lô migration được duyệt trên dữ liệu biên ⇒ dữ liệu cũ đọc lại y hệt', { skip }, async () => {
  const res = await propertySM01({ seed: 1, cases: 1 });
  assert.equal(res.counterexample, null, JSON.stringify(res.counterexample));
});

test(`STAB SM-01 systematic: 12 lô migration được duyệt sinh từ seed ${SEED} trên dữ liệu biên ⇒ dấu vân dữ liệu cần bảo toàn không đổi`, { skip }, async () => {
  const res = await propertySM01({ seed: SEED, cases: 12 });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  assert.deepEqual(res.variants.sort(), Object.keys(APPROVED).sort(), 'thiếu loại migration được duyệt');
});

test('STAB SM-01 negative: ba đột biến "chuẩn hoá lặng lẽ" (trim, làm tròn tiền, NULL → rỗng) ⇒ mỗi đột biến đều bị bắt', { skip }, async () => {
  for (const m of Object.keys(MUTANTS)) {
    const res = await propertySM01({ seed: SEED, cases: 1, mutants: [m] });
    assert.ok(res.counterexample, `đột biến ${m} lọt qua — oracle không đủ nhạy`);
    assert.ok(res.counterexample.plan.includes(`MUTANT:${m}`));
  }
});
