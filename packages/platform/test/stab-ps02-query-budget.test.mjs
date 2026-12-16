// [2026-12-16 10:36 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 PS-02 (OpenSilk Property Stability, lane I) — dùng lại Bàn soi (inspect/collector: trace mỗi action, sqlCount, nhóm n1)
//   và documentSpine thật; không bộ đếm câu thứ hai. Thuộc tính: "số câu SQL theo ngân sách, không N+1 ngoài dự kiến".
//   Ngân sách viết tay từ hợp đồng (không đo rồi chép): ba thao tác của sổ chứng từ là O(1) câu theo lực lượng dữ liệu —
//     tạo chứng từ với N dòng tiền (dòng chỉ kiểm tổng, không ghi riêng) · đọc N hoạt động của một chứng từ · đọc chứng từ khi đơn vị đã có K chứng từ.
//   Mỗi ca: lực lượng sinh từ seed (1…60), chạy action trong Bàn soi; oracle: số câu không đổi giữa mọi lực lượng của cùng thao tác (độ dốc 0) và không nhóm n1.
//   Đột biến: đọc hoạt động kiểu N+1 (lấy danh sách id rồi đọc từng dòng) ⇒ số câu tăng theo N ⇒ phải bị bắt.
//   Giới hạn: ngân sách TUYỆT ĐỐI (vd ≤ 6 câu / action) chưa được chủ duyệt ⇒ chỉ khẳng định độ dốc, không khẳng định trần.
//   Chạy lại: STAB_SEED=<seed> node --test packages/platform/test/stab-ps02-query-budget.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { csdlMoi, themDonVi, nguoi, skip } from './_csdl.mjs';

const SEED = Number(process.env.STAB_SEED ?? 20261216);
const url = await csdlMoi('oc_t_stab_ps02');
const { env } = await import('../dist/config/env.js');
env.OTEL_SDK_DISABLED = ''; // csdlMoi tắt SDK; Bàn soi cần span thật, không bộ xuất nào (span chỉ ở bộ nhớ)
const { initTracing, disableTracing } = await import('../dist/core/tracing.js');
initTracing();
const ins = await import('../dist/inspect/collector.js');
const { defineAction, runAction } = await import('../dist/core/actions.js');
const { parseWorkflow } = await import('../dist/core/workflow.js');
const { defineDocumentType, documentSpine } = await import('../dist/core/document-spine.js');
const { db } = await import('../dist/db/client.js');
const { sql } = await import('kysely');

defineDocumentType({ type: 'stab.ps02', label: 'Chứng từ thử PS-02', series: 'PS', workflow: parseWorkflow(`
type: stab.ps02
label: Chứng từ thử PS-02
states:
  draft: { group: draft, label: Nháp }
transitions: {}
`, 'stab.ps02.yaml') });

let t;
before(async () => { if (url) t = await themDonVi(url, 'stab-ps02'); });
after(async () => { ins.disableInspector(); await disableTracing(); await db.destroy(); });

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const out = z.object({ n: z.number() });
const TAO = defineAction({ id: 'stab.ps02.tao', title: 'Tạo chứng từ N dòng', permission: 'documents:write', effect: 'write', idempotency: 'natural', sideEffects: ['documents'], expose: {},
  input: z.object({ n: z.number() }), output: out,
  async handler(ctx, { n }) { const lines = Array.from({ length: n }, (_, i) => ({ key: `L${i + 1}`, amount: i + 1 })); await documentSpine.create(ctx.data.tx, ctx.tenant.id, 'stab.ps02', { total: (n * (n + 1)) / 2, title: `PS02 ${n}`, lines }, ctx.actor.id); return { n }; } });
const HOAT_DONG = defineAction({ id: 'stab.ps02.hoat-dong', title: 'Đọc hoạt động', permission: 'documents:read', effect: 'read', idempotency: 'natural', expose: {},
  input: z.object({ docRef: z.string() }), output: out,
  async handler(ctx, { docRef }) { return { n: (await documentSpine.activities(ctx.data.tx, ctx.tenant.id, docRef)).length }; } });
const DOC = defineAction({ id: 'stab.ps02.doc', title: 'Đọc chứng từ', permission: 'documents:read', effect: 'read', idempotency: 'natural', expose: {},
  input: z.object({ docRef: z.string() }), output: out,
  async handler(ctx, { docRef }) { await documentSpine.get(ctx.data.tx, ctx.tenant.id, docRef); return { n: 1 }; } });
/** Đột biến: cùng kết quả với HOAT_DONG, nhưng đọc từng dòng một (N+1). */
const HOAT_DONG_N1 = defineAction({ id: 'stab.ps02.hoat-dong-n1', title: 'Đọc hoạt động N+1 (đột biến)', permission: 'documents:read', effect: 'read', idempotency: 'natural', expose: {},
  input: z.object({ docRef: z.string() }), output: out,
  async handler(ctx, { docRef }) {
    const ids = (await sql`SELECT id FROM document_activities WHERE tenant_id = ${ctx.tenant.id} AND doc_ref = ${docRef} ORDER BY id`.execute(ctx.data.tx)).rows;
    for (const { id } of ids) await sql`SELECT * FROM document_activities WHERE id = ${id}`.execute(ctx.data.tx);
    return { n: ids.length };
  } });

const auth = () => nguoi(t, 1, 'documents:read', 'documents:write');
/** Một lần chạy trong Bàn soi ⇒ { sqlCount, n1Groups }. */
async function measure(def, input) {
  ins.disableInspector(); ins.enableInspector();
  await runAction(def, input, { auth: auth(), requestId: `r-ps02-${Math.floor(Math.random() * 1e9)}` });
  const [s] = ins.listInspectorTraces({ tenantId: t });
  assert.ok(s, `không có trace cho ${def.id}`);
  return { sql: s.sqlCount, n1: s.n1Groups };
}
/** Chứng từ có đúng k ghi chú (k + 1 hoạt động kể cả 'create'). */
async function docWithNotes(k) {
  const d = await db.transaction().execute((tx) => documentSpine.create(tx, t, 'stab.ps02', { total: 0, title: `PS02 notes ${k}` }, 'u-1'));
  await db.transaction().execute(async (tx) => { for (let i = 0; i < k; i++) await documentSpine.note(tx, t, d.docRef, `ghi chú ${i}`, 'u-1'); });
  return d.docRef;
}
const OPS = { create: async (n) => measure(TAO, { n }), activities: async (n, def = HOAT_DONG) => measure(def, { docRef: await docWithNotes(n) }),
  read: async (n) => { await db.transaction().execute(async (tx) => { for (let i = 0; i < n; i++) await documentSpine.create(tx, t, 'stab.ps02', { total: 0, title: `PS02 fill ${i}` }, 'u-1'); }); return measure(DOC, { docRef: await docWithNotes(0) }); } };

/** Thuộc tính: với mỗi thao tác, số câu bằng nhau ở mọi lực lượng sinh ra (độ dốc 0) và không nhóm n1. */
async function property({ seed, rounds, activitiesDef = HOAT_DONG }) {
  const r = rng(seed); const seen = new Set();
  for (const op of Object.keys(OPS)) {
    const sizes = [...new Set([1, ...Array.from({ length: rounds }, () => int(r, 2, 60))])];
    const pts = [];
    for (const n of sizes) pts.push({ n, ...(op === 'activities' ? await OPS.activities(n, activitiesDef) : await OPS[op](n)) });
    seen.add(op); if (sizes.some((n) => n >= 30)) seen.add(`${op}:large`);
    const base = pts[0].sql; const bad = pts.find((p) => p.sql !== base || p.n1 > 0);
    if (bad) return { counterexample: { seed, op, points: pts, reason: bad.n1 > 0 ? 'n1-group' : 'slope', replay: `STAB_SEED=${seed}` }, variants: [...seen] };
  }
  return { counterexample: null, variants: [...seen] };
}

test('STAB PS-02 positive: đọc hoạt động với 1 và 25 ghi chú ⇒ cùng số câu, không nhóm n1', { skip }, async () => {
  const a = await OPS.activities(1); const b = await OPS.activities(25);
  assert.equal(a.sql, b.sql, JSON.stringify([a, b])); assert.equal(b.n1, 0);
});

test(`STAB PS-02 systematic: ba thao tác × lực lượng sinh từ seed ${SEED} (1…60) ⇒ số câu không đổi theo lực lượng, không N+1`, { skip }, async () => {
  const res = await property({ seed: SEED, rounds: 4 });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  for (const v of ['create', 'activities', 'read']) assert.ok(res.variants.includes(v), `thiếu thao tác ${v}`);
});

test('STAB PS-02 negative: đột biến đọc hoạt động kiểu N+1 ⇒ số câu tăng theo N, thuộc tính bắt được', { skip }, async () => {
  const res = await property({ seed: SEED, rounds: 4, activitiesDef: HOAT_DONG_N1 });
  assert.ok(res.counterexample && res.counterexample.op === 'activities' && res.counterexample.points.some((p) => p.sql > res.counterexample.points[0].sql), `phải bắt đúng lý do (số câu tăng theo N): ${JSON.stringify(res.counterexample)}`);
});
