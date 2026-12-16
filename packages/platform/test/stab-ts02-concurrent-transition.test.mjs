// [2026-12-16 10:05 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 TS-02 (OpenSilk Property Stability, lane I) — "thao tác đồng thời không phá chuyển trạng thái được bảo vệ".
//   Mở rộng ca "chuyển trạng thái đồng thời" của action-negative.test.mjs: nhiều lệnh chuyển cùng lúc (2…4, động từ sinh từ seed) trên MỘT phiếu, nhiều vòng.
//   Oracle độc lập = bảng chuyển trạng thái viết tay (hợp đồng workflow golden) + lịch sử document_activities đọc bằng kết nối riêng:
//     chuỗi hoạt động 'transition' theo thứ tự id phải là một đường đi hợp lệ của bảng, nối liền (from của bước sau = to của bước trước),
//     trạng thái cuối = to của bước cuối, và số lệnh thành công = số hoạt động mới (không thành công im lặng, không ghi đè).
//   Đột biến: action chuyển trạng thái "đọc rồi ghi" không khoá, không điều kiện (mã app viết sai) ⇒ hai lệnh cùng thắng từ một trạng thái ⇒ phải bị bắt.
//   Chạy lại: STAB_SEED=<seed> TEST_DATABASE_URL=… node --test packages/platform/test/stab-ts02-concurrent-transition.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { z } from 'zod';
import { csdlMoi, themDonVi, nguoi, ma, skip } from './_csdl.mjs';

const SEED = Number(process.env.STAB_SEED ?? 20261216);
const url = await csdlMoi('oc_t_stab_ts02');
if (url) {
  const c0 = new pg.Client({ connectionString: url }); await c0.connect();
  try { await c0.query(readFileSync(new URL('./golden/0001_golden.sql', import.meta.url), 'utf8')); } finally { await c0.end(); }
}
const { runAction, defineAction } = await import('../dist/core/actions.js');
const py = await import('./golden/phieu-yeu-cau.mjs');
const { db } = await import('../dist/db/client.js');
const { sql } = await import('kysely');

/** Hợp đồng workflow golden, viết tay (không đọc parseWorkflow). */
const MODEL = { submit: ['draft', 'pending'], approve: ['pending', 'approved'], reject: ['pending', 'draft'], cancel: ['draft', 'void'] };
const VERBS = Object.keys(MODEL);

// Đột biến: đọc trạng thái, kiểm theo bảng, nghỉ, rồi UPDATE không điều kiện — không khoá dòng, không so trạng thái lúc ghi.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const racyTransition = defineAction({
  id: 'stab.ts02.racy-transition', title: 'Chuyển trạng thái không khoá (đột biến)', permission: 'documents:read', effect: 'write', idempotency: 'required', sideEffects: ['documents'], expose: {},
  input: z.object({ docRef: z.string(), verb: z.enum(VERBS), reason: z.string().optional() }), output: z.object({ ok: z.boolean() }),
  async handler(ctx, { docRef, verb }) {
    const tx = ctx.data.tx; const tenant = ctx.tenant.id;
    const row = await sql`SELECT status_raw AS status FROM business_documents WHERE tenant_id = ${tenant} AND doc_ref = ${docRef}`.execute(tx);
    const from = row.rows[0]?.status; const [need, to] = MODEL[verb];
    if (from !== need) { const e = new Error('không hợp lệ'); e.code = 'CONFLICT'; throw e; }
    await sleep(25);
    await sql`UPDATE business_documents SET status_raw = ${to} WHERE tenant_id = ${tenant} AND doc_ref = ${docRef}`.execute(tx);
    await sql`INSERT INTO document_activities (tenant_id, doc_ref, kind, from_status, to_status, actor) VALUES (${tenant}, ${docRef}, 'transition', ${from}, ${to}, ${ctx.actor.id})`.execute(tx);
    return { ok: true };
  },
});

let t, c, k = 0;
before(async () => { if (!url) return; t = await themDonVi(url, 'stab-ts02'); c = new pg.Client({ connectionString: url }); await c.connect(); });
after(async () => { await c?.end(); await db.destroy(); });

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const ALL = ['documents:read', 'documents:write', 'payments:approve'];
const goi = (def, input, auth) => runAction(def, input, { auth, requestId: `r-ts02-${++k}`, idempotencyKey: `ts02-khoa-${String(k).padStart(6, '0')}` });
const history = async (ref) => (await c.query("SELECT from_status f, to_status t FROM document_activities WHERE tenant_id = $1 AND doc_ref = $2 AND kind = 'transition' ORDER BY id", [t, ref])).rows;
const status = async (ref) => (await c.query('SELECT status_raw AS status FROM business_documents WHERE tenant_id = $1 AND doc_ref = $2', [t, ref])).rows[0].status;
/** Lịch sử có phải một đường đi hợp lệ của MODEL, nối liền từ 'draft', kết thúc ở `end`? */
function validPath(h, end) {
  let cur = 'draft';
  for (const s of h) { if (s.f !== cur || !Object.values(MODEL).some(([a, b]) => a === s.f && b === s.t)) return false; cur = s.t; }
  return cur === end;
}

async function propertyTS02({ seed, docs, rounds, mutant = false }) {
  const r = rng(seed); const seen = new Set();
  for (let d = 0; d < docs; d++) {
    const ref = (await goi(py.createPhieu, { date: '2026-12-16', title: `TS02 ${seed}-${d}`, total: 1, meta: { nhomKhach: 'VIP', kenh: 'zalo' } }, nguoi(t, 99, ...ALL))).data.docRef;
    for (let round = 0; round < rounds; round++) {
      const n = int(r, 2, 4);
      const verbs = Array.from({ length: n }, () => (r() < 0.6 ? null : VERBS[int(r, 0, VERBS.length - 1)]));
      const cur = await status(ref);
      // Đa số lệnh cùng nhắm MỘT chuyển hợp lệ từ trạng thái hiện tại (đua thật); phần còn lại ngẫu nhiên.
      const valid = VERBS.filter((v) => MODEL[v][0] === cur);
      if (!valid.length) break;
      const hot = valid[int(r, 0, valid.length - 1)];
      const plan = verbs.map((v) => v ?? hot);
      seen.add(`${n}x${new Set(plan).size === 1 ? 'same' : 'mixed'}`);
      const before = (await history(ref)).length;
      const res = await Promise.all(plan.map((verb, j) => ma(goi(mutant ? racyTransition : py.transitionPhieu, { docRef: ref, verb, reason: 'stab ts02' }, nguoi(t, 1 + j, ...ALL)))));
      const h = await history(ref); const end = await status(ref);
      const oks = res.filter((x) => x === 'OK').length;
      if (!validPath(h, end) || h.length - before !== oks) return { counterexample: { seed, doc: d, round, from: cur, plan, res, history: h, end, replay: `STAB_SEED=${seed}` }, variants: [...seen] };
    }
  }
  return { counterexample: null, variants: [...seen] };
}

test('STAB TS-02 positive: ba lệnh "gửi" cùng lúc ⇒ đúng một thắng, lịch sử một bước draft → pending', { skip }, async () => {
  const ref = (await goi(py.createPhieu, { date: '2026-12-16', title: 'TS02 pos', total: 1, meta: { nhomKhach: 'VIP', kenh: 'zalo' } }, nguoi(t, 99, ...ALL))).data.docRef;
  const res = await Promise.all([1, 2, 3].map((j) => ma(goi(py.transitionPhieu, { docRef: ref, verb: 'submit' }, nguoi(t, j, ...ALL)))));
  assert.equal(res.filter((x) => x === 'OK').length, 1, JSON.stringify(res));
  assert.deepEqual(await history(ref), [{ f: 'draft', t: 'pending' }]);
});

test(`STAB TS-02 systematic: 8 phiếu × tới 4 vòng, 2…4 lệnh song song mỗi vòng (seed ${SEED}) ⇒ lịch sử là đường đi hợp lệ, không thắng im lặng`, { skip }, async () => {
  const res = await propertyTS02({ seed: SEED, docs: 8, rounds: 4 });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  assert.ok(res.variants.some((v) => v.endsWith('same')) && res.variants.some((v) => v.endsWith('mixed')), `thiếu biến thể: ${res.variants}`);
});

test('STAB TS-02 negative: đột biến chuyển trạng thái đọc-rồi-ghi không khoá ⇒ hai lệnh cùng thắng, thuộc tính bắt được', { skip }, async () => {
  const res = await propertyTS02({ seed: SEED, docs: 8, rounds: 4, mutant: true });
  assert.ok(res.counterexample, 'đột biến lọt qua — oracle không đủ nhạy');
});
