// [2026-12-16 10:05 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 SM-02 + SM-03 (OpenSilk Property Stability, lane I) — trình chạy migration thật (runMigrations) trên CSDL trống,
//   như migrate.test.mjs (áp một lần / migration lỗi ⇒ quay lui / TE-AT-23) nhưng sinh từ seed. Chỉ test, không đổi mã.
//   Mỗi tệp migration thử ghi MỘT dòng vào stab_mig_log (hiệu ứng không lặp lại được) + tạo một bảng ⇒ áp hai lần là thấy ngay.
//   SM-02 "chạy lại migration đã áp không lặp hiệu ứng, không đổi checksum trái phép": lô sinh từ seed, rồi chuỗi thao tác sinh từ seed —
//         chạy lại, chạy lại song song (2 lời gọi cùng lúc), đổi kiểu xuống dòng, sửa tệp đã áp (phải bị từ chối), thêm tệp mới. Oracle: mỗi tệp đúng MỘT dòng log + MỘT dòng sổ,
//         checksum của dòng sổ không đổi qua các lần chạy lại. Đột biến: "bộ chạy quên ghi sổ" (xoá schema_migrations giữa hai lần) ⇒ áp lặp ⇒ phải bị bắt.
//   SM-03 "migration lỗi dừng an toàn và có đường tiến tiếp đã kiểm chứng": tệp k lỗi ở điểm sinh từ seed (đầu / giữa / cuối tệp, sau vài câu đã chạy).
//         Oracle: tệp < k áp đủ; tệp k không để lại gì (bảng, log, dòng sổ); tệp > k chưa áp; sửa tệp k rồi chạy lại ⇒ trạng thái cuối TRÙNG với CSDL mới
//         chạy cùng bộ tệp đã sửa (dấu vân bảng + log). Đột biến (nội dung tệp): tệp lỗi chứa COMMIT giữa chừng ⇒ hiệu ứng nửa vời còn lại ⇒ phải bị bắt.
//   Chạy lại: STAB_SEED=<seed> TEST_DATABASE_URL=… node --test packages/platform/test/stab-sm02-sm03-migration-runner.test.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';

const { csdlTrong } = await import('./_csdl.mjs');
const url = await csdlTrong('oc_t_stab_sm02');
const url2 = url ? await csdlTrong('oc_t_stab_sm03_ref') : undefined;
process.env.DATABASE_URL ??= url ?? 'postgres://x@localhost/x';
const { runMigrations } = await import('../dist/db/migrate.js');
const skip = !url && 'không có TEST_DATABASE_URL';
const SEED = Number(process.env.STAB_SEED ?? 20261216);
const TMP = mkdtempSync(path.join(tmpdir(), 'stab-sm02-'));
after(() => rmSync(TMP, { recursive: true, force: true }));

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
let dn = 0;
const newDir = () => { const d = path.join(TMP, `d${++dn}`); mkdirSync(d); return d; };
const LOG = 'CREATE TABLE IF NOT EXISTS stab_mig_log (file text NOT NULL);';
/** Nội dung một tệp: ghi log + tạo bảng riêng (+ vài câu phụ). */
const body = (name, extra = 0) => [LOG, `INSERT INTO stab_mig_log VALUES ('${name}');`, `CREATE TABLE IF NOT EXISTS t_${name.slice(0, 4)} (id int);`, ...Array.from({ length: extra }, (_, i) => `INSERT INTO t_${name.slice(0, 4)} VALUES (${i});`)].join('\n') + '\n';
const fresh = async (u) => { const c = new pg.Client({ connectionString: u }); await c.connect(); try { await c.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;'); } finally { await c.end(); } };
const q = async (u, s, a) => { const c = new pg.Client({ connectionString: u }); await c.connect(); try { return (await c.query(s, a)).rows; } finally { await c.end(); } };
const run = (u, dir, hooks) => runMigrations(() => {}, { connectionString: u, sources: [{ name: 'stab', dir }], ...(hooks ? { hooks } : {}) });
/** Trạng thái quan sát được: số dòng log theo tệp, dòng sổ + checksum, bảng t_*. */
const state = async (u) => ({
  log: Object.fromEntries((await q(u, "SELECT file, count(*)::int n FROM stab_mig_log GROUP BY 1 ORDER BY 1").catch(() => [])).map((x) => [x.file, x.n])),
  ledger: Object.fromEntries((await q(u, "SELECT name, checksum FROM schema_migrations WHERE name LIKE '0%' ORDER BY 1").catch(() => [])).map((x) => [x.name, x.checksum])),
  tables: (await q(u, "SELECT table_name t FROM information_schema.tables WHERE table_schema = 'public' AND table_name LIKE 't\\_%' ORDER BY 1")).map((x) => x.t),
});

// ── SM-02 ────────────────────────────────────────────────────────────────────
async function propertySM02({ seed, steps, mutant = false }) {
  const r = rng(seed); await fresh(url); const dir = newDir(); const files = [];
  const content = {};
  const add = () => { const name = `${String(files.length + 1).padStart(4, '0')}_m.sql`; files.push(name); content[name] = body(name, int(r, 0, 3)); writeFileSync(path.join(dir, name), content[name]); };
  for (let i = int(r, 1, 4); i > 0; i--) add();
  await run(url, dir); const first = (await state(url)).ledger; const seen = new Set();
  for (let s = 0; s < steps; s++) {
    const op = ['rerun', 'parallel', 'crlf', 'edit', 'add'][int(r, 0, 4)]; seen.add(op);
    if (mutant) await q(url, 'DELETE FROM schema_migrations');
    if (op === 'rerun') await run(url, dir);
    if (op === 'parallel') await Promise.all([run(url, dir), run(url, dir)]);
    // crlf: chỉ đổi kiểu xuống dòng ⇒ không phải sửa, chạy được. edit: sửa thật tệp đã áp ⇒ bộ chạy phải từ chối (MIGRATION_CHECKSUM_MISMATCH), rồi trả lại nội dung cũ.
    if (op === 'crlf') { const f = files[int(r, 0, files.length - 1)]; content[f] = content[f].replace(/\r?\n/g, '\r\n'); writeFileSync(path.join(dir, f), content[f]); await run(url, dir); }
    if (op === 'edit') { const f = files[int(r, 0, files.length - 1)]; writeFileSync(path.join(dir, f), `${content[f]}SELECT 1;\n`); const e = await run(url, dir).then(() => null, (x) => x); writeFileSync(path.join(dir, f), content[f]); if (!mutant && e?.code !== 'MIGRATION_CHECKSUM_MISMATCH') return { counterexample: { seed, step: s, op, file: f, err: e?.code ?? 'không từ chối' }, variants: [...seen] }; }
    if (op === 'add') { add(); await run(url, dir); first[files.at(-1)] = (await state(url)).ledger[files.at(-1)]; }
    const st = await state(url);
    const bad = files.find((f) => st.log[f] !== 1 || !st.ledger[f] || (first[f] && st.ledger[f] !== first[f]));
    if (bad) return { counterexample: { seed, step: s, op, file: bad, log: st.log[bad], ledger: st.ledger[bad], first: first[bad], replay: `STAB_SEED=${seed}` }, variants: [...seen] };
  }
  return { counterexample: null, variants: [...seen] };
}

test('STAB SM-02 positive: áp một lô rồi chạy lại ⇒ không áp nữa, mỗi tệp một dòng log', { skip }, async () => {
  await fresh(url); const dir = newDir();
  writeFileSync(path.join(dir, '0001_m.sql'), body('0001_m.sql')); writeFileSync(path.join(dir, '0002_m.sql'), body('0002_m.sql'));
  assert.deepEqual(await run(url, dir), ['0001_m.sql', '0002_m.sql']);
  assert.deepEqual(await run(url, dir), []);
  assert.deepEqual((await state(url)).log, { '0001_m.sql': 1, '0002_m.sql': 1 });
});

test(`STAB SM-02 systematic: 24 thao tác chạy lại / song song / đổi xuống dòng / sửa tệp đã áp / thêm tệp sinh từ seed ${SEED} ⇒ mỗi tệp một hiệu ứng, checksum không đổi`, { skip }, async () => {
  const res = await propertySM02({ seed: SEED, steps: 24 });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  for (const v of ['rerun', 'parallel', 'crlf', 'edit', 'add']) assert.ok(res.variants.includes(v), `thiếu biến thể ${v}`);
});

test('STAB SM-02 negative: đột biến bộ chạy quên ghi sổ ⇒ áp lặp, thuộc tính bắt được', { skip }, async () => {
  const res = await propertySM02({ seed: SEED, steps: 24, mutant: true });
  assert.ok(res.counterexample && res.counterexample.log > 1, `phải bắt đúng lý do (áp lặp): ${JSON.stringify(res.counterexample)}`);
});

// ── SM-03 ────────────────────────────────────────────────────────────────────
/** Tệp lỗi: `before` câu chạy được rồi một câu lỗi rồi phần còn lại. `commitMid` (đột biến) = COMMIT trước câu lỗi. */
const failing = (name, before, commitMid) => {
  const lines = body(name, 3).trim().split('\n');
  return [...lines.slice(0, before), ...(commitMid ? ['COMMIT;'] : []), 'SELECT * FROM khong_co_bang_stab;', ...lines.slice(before)].join('\n') + '\n';
};

async function propertySM03({ seed, cases, mutant = false }) {
  const r = rng(seed); const seen = new Set();
  for (let i = 0; i < cases; i++) {
    await fresh(url); await fresh(url2); const dir = newDir();
    // [2026-12-16 11:11 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 lát 4 — DEEP seed 99: 16 lô rút ngẫu nhiên không trúng fail@end. Vị trí lỗi chia tầng theo ca
    //   (i % 3: đầu / giữa / cuối) để mọi seed phủ đủ ba biến thể; seed vẫn quyết số tệp, tệp lỗi và điểm lỗi giữa.
    const n = int(r, 2, 5); const k = int(r, 0, n - 1); const lines = body('0000_m.sql', 3).trim().split('\n').length;
    const before = [0, int(r, 1, lines - 1), lines][i % 3];
    seen.add(before === 0 ? 'fail@start' : before === lines ? 'fail@end' : 'fail@mid');
    const names = Array.from({ length: n }, (_, j) => `${String(j + 1).padStart(4, '0')}_m.sql`);
    names.forEach((f, j) => writeFileSync(path.join(dir, f), j === k ? failing(f, before, mutant) : body(f, 1)));
    const err = await run(url, dir).then(() => null, (e) => e);
    const st = await state(url);
    const okStop = !!err && names.every((f, j) => (j < k ? st.log[f] === 1 && !!st.ledger[f] : !st.log[f] && !st.ledger[f]))
      && !st.tables.includes(`t_${names[k].slice(0, 4)}`) && names.slice(k + 1).every((f) => !st.tables.includes(`t_${f.slice(0, 4)}`));
    if (!okStop) return { counterexample: { seed, case: i, n, k, before, err: err?.message?.slice(0, 120) ?? null, state: st, replay: `STAB_SEED=${seed}` }, variants: [...seen] };
    // đường tiến tiếp: sửa tệp k, chạy lại; so với CSDL mới chạy cùng bộ tệp đã sửa
    writeFileSync(path.join(dir, names[k]), body(names[k], 1));
    await run(url, dir); await run(url2, dir);
    const a = await state(url); const b = await state(url2);
    if (JSON.stringify({ log: a.log, tables: a.tables }) !== JSON.stringify({ log: b.log, tables: b.tables })) return { counterexample: { seed, case: i, phase: 'roll-forward', got: a, ref: b }, variants: [...seen] };
  }
  return { counterexample: null, variants: [...seen] };
}

test('STAB SM-03 positive: tệp thứ hai lỗi ⇒ tệp đầu áp, tệp lỗi không để lại gì; sửa rồi chạy lại ⇒ đủ', { skip }, async () => {
  await fresh(url); const dir = newDir();
  writeFileSync(path.join(dir, '0001_m.sql'), body('0001_m.sql')); writeFileSync(path.join(dir, '0002_m.sql'), failing('0002_m.sql', 2, false));
  await assert.rejects(run(url, dir));
  assert.deepEqual((await state(url)).log, { '0001_m.sql': 1 });
  writeFileSync(path.join(dir, '0002_m.sql'), body('0002_m.sql'));
  assert.deepEqual(await run(url, dir), ['0002_m.sql']);
});

test(`STAB SM-03 systematic: 16 lô, tệp lỗi + điểm lỗi sinh từ seed ${SEED} ⇒ dừng sạch; tiến tiếp trùng CSDL mới`, { skip }, async () => {
  const res = await propertySM03({ seed: SEED, cases: 16 });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  for (const v of ['fail@start', 'fail@mid', 'fail@end']) assert.ok(res.variants.includes(v), `thiếu biến thể ${v}: ${res.variants}`);
});

test('STAB SM-03 negative: đột biến tệp lỗi có COMMIT giữa chừng ⇒ hiệu ứng nửa vời còn lại, thuộc tính bắt được', { skip }, async () => {
  const res = await propertySM03({ seed: SEED, cases: 16, mutant: true });
  assert.ok(res.counterexample && !res.counterexample.phase, `phải bắt ở bước dừng: ${JSON.stringify(res.counterexample)}`);
});
