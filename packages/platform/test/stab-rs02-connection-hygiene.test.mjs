// [2026-12-16 10:37 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 RS-02 (OpenSilk Property Stability, lane I) — dùng lại runAction + db (Kysely, pool thật max 10), readWithTimeout,
//   pg_stat_activity của chính CSDL thử; không bộ giám sát pool thứ hai. Thuộc tính: "kết nối / handle trở về mức đã định sau khi lặng; không cạn pool".
//   Mỗi ca: một lô thao tác sinh từ seed (thành công · lỗi trong handler · lỗi SQL · hết giờ do statement_timeout · chậm), chạy song song với độ đồng thời
//   sinh từ seed (có lúc VƯỢT cỡ pool 10), mỗi thao tác có hạn chót 8 s (quá hạn = cạn pool / treo).
//   Oracle (độc lập với mã pool): sau khi lặng — số kết nối đang mượn = 0, không ai chờ, tổng ≤ 10; phía máy chủ không phiên nào 'idle in transaction'
//   hay 'active' của CSDL này (trừ phiên đo); mọi thao tác kết thúc trong hạn với đúng kết cục đã định.
//   Đột biến: thao tác mượn kết nối thô (pool.connect) và quên trả khi lỗi ⇒ kết nối đang mượn > 0 sau khi lặng ⇒ phải bị bắt (test trả kết nối rò rồi mới kết thúc).
//   Chạy lại: STAB_SEED=<seed> node --test packages/platform/test/stab-rs02-connection-hygiene.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { z } from 'zod';
import { csdlMoi, themDonVi, nguoi, skip } from './_csdl.mjs';

const SEED = Number(process.env.STAB_SEED ?? 20261216);
const url = await csdlMoi('oc_t_stab_rs02');
const { defineAction, runAction } = await import('../dist/core/actions.js');
const { db, pool, readWithTimeout } = await import('../dist/db/client.js');
const { sql } = await import('kysely');

let t, probe, dbName;
before(async () => { if (!url) return; t = await themDonVi(url, 'stab-rs02'); probe = new pg.Client({ connectionString: url }); await probe.connect(); dbName = (await probe.query('SELECT current_database() AS d')).rows[0].d; });
after(async () => { await probe?.end(); await db.destroy(); });

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const READ = { permission: 'documents:read', effect: 'read', idempotency: 'natural', expose: {}, input: z.object({}), output: z.object({ ok: z.boolean() }) };
const OK = defineAction({ ...READ, id: 'stab.rs02.ok', title: 'thành công', async handler(ctx) { await sql`SELECT 1`.execute(ctx.data.tx); return { ok: true }; } });
const THROW = defineAction({ ...READ, id: 'stab.rs02.throw', title: 'lỗi trong handler', async handler(ctx) { await sql`SELECT 1`.execute(ctx.data.tx); throw new Error('stab-rs02 lỗi chủ ý'); } });
const SQLERR = defineAction({ ...READ, id: 'stab.rs02.sqlerr', title: 'lỗi SQL', async handler(ctx) { await sql`SELECT 1 / 0`.execute(ctx.data.tx); return { ok: true }; } });
const SLOW = defineAction({ ...READ, id: 'stab.rs02.slow', title: 'chậm', async handler(ctx) { await sql`SELECT pg_sleep(0.03)`.execute(ctx.data.tx); return { ok: true }; } });
const auth = () => nguoi(t, 1, 'documents:read');
const call = (def) => runAction(def, {}, { auth: auth(), requestId: `r-rs02-${Math.floor(Math.random() * 1e9)}` });

/** Kết cục đã định của từng loại thao tác (oracle viết tay). */
const KINDS = {
  ok: { run: () => call(OK), want: 'ok' },
  throw: { run: () => call(THROW), want: 'error' },
  sqlErr: { run: () => call(SQLERR), want: 'error' },
  slow: { run: () => call(SLOW), want: 'ok' },
  timeout: { run: () => readWithTimeout(20, (tx) => sql`SELECT pg_sleep(0.3)`.execute(tx)), want: 'error' },
};
const leaked = [];
/** Đột biến: mượn kết nối thô, lỗi thì quên trả. */
const LEAKY = { run: async () => { const c = await pool.connect(); await c.query('SELECT 1 / 0').catch((e) => { leaked.push(c); throw e; }); c.release(); }, want: 'error' };

const withDeadline = (p, ms) => Promise.race([p.then(() => 'ok', () => 'error'), new Promise((res) => setTimeout(() => res('deadline'), ms).unref())]);
async function quiet() {
  for (let i = 0; i < 40; i++) {
    const s = (await probe.query(`SELECT count(*) FILTER (WHERE state = 'idle in transaction') AS iit, count(*) FILTER (WHERE state = 'active' AND pid <> pg_backend_pid()) AS act, count(*) FILTER (WHERE pid <> pg_backend_pid()) AS total
      FROM pg_stat_activity WHERE datname = $1`, [dbName])).rows[0];
    const st = { borrowed: pool.totalCount - pool.idleCount, waiting: pool.waitingCount, poolTotal: pool.totalCount, serverIdleInTx: Number(s.iit), serverActive: Number(s.act), serverTotal: Number(s.total) };
    if (st.borrowed === 0 && st.waiting === 0 && st.serverIdleInTx === 0 && st.serverActive === 0) return st;
    if (i === 39) return st;
    await new Promise((res) => setTimeout(res, 50));
  }
}
async function property({ seed, cases, leaky = false }) {
  const r = rng(seed); const seen = new Set();
  for (let i = 0; i < cases; i++) {
    const names = Object.keys(KINDS);
    const batch = Array.from({ length: int(r, 15, 50) }, () => (leaky && r() < 0.2 ? 'leaky' : names[int(r, 0, names.length - 1)]));
    const conc = int(r, 1, 25); if (conc > 10) seen.add('over-pool'); batch.forEach((k) => seen.add(k));
    const results = [];
    for (let s = 0; s < batch.length; s += conc) {
      const wave = batch.slice(s, s + conc);
      results.push(...(await Promise.all(wave.map((k) => withDeadline((k === 'leaky' ? LEAKY : KINDS[k]).run(), 8000)))).map((got, j) => ({ kind: wave[j], got })));
    }
    const wrong = results.find((x) => x.got !== (x.kind === 'leaky' ? LEAKY : KINDS[x.kind]).want);
    const st = await quiet();
    const problems = [];
    if (wrong) problems.push(`thao tác ${wrong.kind} kết cục ${wrong.got}`);
    if (st.borrowed !== 0) problems.push(`còn ${st.borrowed} kết nối đang mượn`);
    if (st.waiting !== 0) problems.push(`${st.waiting} yêu cầu chờ kết nối`);
    if (st.poolTotal > 10) problems.push(`pool ${st.poolTotal} > 10`);
    if (st.serverIdleInTx) problems.push(`${st.serverIdleInTx} phiên idle in transaction`);
    if (st.serverActive) problems.push(`${st.serverActive} phiên active sau khi lặng`);
    if (problems.length) return { counterexample: { seed, case: i, conc, batch: batch.length, kinds: [...new Set(batch)], state: st, problems, replay: `STAB_SEED=${seed}` }, variants: [...seen] };
  }
  return { counterexample: null, variants: [...seen] };
}

test('STAB RS-02 positive: thành công + lỗi + hết giờ ⇒ sau khi lặng không kết nối nào đang mượn, không phiên treo', { skip }, async () => {
  assert.deepEqual(await Promise.all([KINDS.ok.run(), KINDS.throw.run(), KINDS.timeout.run()].map((p) => p.then(() => 'ok', () => 'error'))), ['ok', 'error', 'error']);
  const st = await quiet();
  assert.deepEqual([st.borrowed, st.waiting, st.serverIdleInTx, st.serverActive], [0, 0, 0, 0], JSON.stringify(st));
});

test(`STAB RS-02 systematic: 8 lô thao tác sinh từ seed ${SEED} (có lô vượt cỡ pool) ⇒ đúng kết cục trong hạn, pool và máy chủ về mức nghỉ`, { skip }, async () => {
  const res = await property({ seed: SEED, cases: 8 });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  for (const v of [...Object.keys(KINDS), 'over-pool']) assert.ok(res.variants.includes(v), `thiếu biến thể ${v}`);
});

test('STAB RS-02 negative: đột biến mượn kết nối thô quên trả khi lỗi ⇒ còn kết nối đang mượn sau khi lặng — thuộc tính bắt được', { skip }, async () => {
  try {
    const res = await property({ seed: SEED, cases: 8, leaky: true });
    assert.ok(res.counterexample && res.counterexample.problems.some((p) => /đang mượn/.test(p)), `phải bắt đúng lý do (kết nối rò): ${JSON.stringify(res.counterexample)}`);
  } finally { for (const c of leaked.splice(0)) c.release(); }
});
