// [2026-12-16 10:05 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 DI-03 (OpenSilk Property Stability, lane I) — "dữ liệu được nhận thoả ràng buộc và bất biến đã khai".
//   Mở rộng money-invariants.test.mjs (ca trục chứng từ) thành thuộc tính trên Postgres thật: chứng từ sinh từ seed có tổng + 1…5 dòng —
//   khớp, lệch ±1 / ±nhiều, dòng âm, dòng có số lẻ ở tiền 0 chữ số lẻ, số tới 10^12. Oracle độc lập tính bằng BigInt trên chuỗi:
//     nhận ⇔ mọi dòng là số nguyên (có dấu: dòng giảm giá âm hợp lệ theo R-MONEY-11) và Σ dòng = tổng; nhận ⇒ dòng CSDL có tổng đúng bằng đầu vào; từ chối ⇒ không có dòng nào;
//     sau cả lượt: mọi chứng từ thoả ràng buộc khai (tiền tệ ISO, tỷ giá > 0) và dãy số chứng từ liền, không thủng (giao dịch huỷ trả lại số).
//   Đột biến: mã gọi quên truyền `lines` cho trục chứng từ ⇒ chứng từ lệch được nhận ⇒ thuộc tính phải bắt được.
//   Chạy lại: STAB_SEED=<seed> TEST_DATABASE_URL=… node --test packages/platform/test/stab-di03-data-invariants.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { csdlMoi, themDonVi, nguoi, skip } from './_csdl.mjs';

const SEED = Number(process.env.STAB_SEED ?? 20261216);
const url = await csdlMoi('oc_t_stab_di03');
const { parseWorkflow } = await import('../dist/core/workflow.js');
const { defineDocumentType, documentSpine } = await import('../dist/core/document-spine.js');
const { db } = await import('../dist/db/client.js');

const wf = parseWorkflow(`
type: stab.di03
label: Chứng từ thử DI-03
states:
  draft: { group: draft, label: Nháp }
transitions: {}
`, 'stab.di03.yaml');
defineDocumentType({ type: 'stab.di03', label: 'Chứng từ thử DI-03', series: 'DT', workflow: wf });

let t, c;
before(async () => { if (!url) return; t = await themDonVi(url, 'stab-di03'); c = new pg.Client({ connectionString: url }); await c.connect(); });
after(async () => { await c?.end(); await db.destroy(); });
const actor = nguoi('1', 1, 'documents:write').actor;

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
/** Số nguyên tới 10^12 (an toàn với số thực của JS) — có phân phối nghiêng về số nhỏ và biên. */
const amt = (r) => [0, 1, 999, 1_000_000, 999_999_999_999][int(r, 0, 4)] * (r() < 0.5 ? 1 : 0) + int(r, 0, 10 ** int(r, 1, 9));

/** Chứng từ sinh: { total, lines, kind }. */
function genDoc(r) {
  const n = int(r, 1, 5);
  const lines = Array.from({ length: n }, (_, i) => ({ key: `L${i + 1}`, index: i + 1, amount: amt(r) }));
  let total = lines.reduce((s, l) => s + l.amount, 0);
  const kind = ['match', 'match', 'off1', 'offMany', 'negative', 'fraction'][int(r, 0, 5)];
  if (kind === 'off1') total += r() < 0.5 ? 1 : -1;
  if (kind === 'offMany') total += int(r, 2, 1_000_000);
  if (kind === 'negative') { lines[0].amount = -Math.max(1, lines[0].amount); total = lines.reduce((s, l) => s + l.amount, 0); }
  if (kind === 'fraction') lines[n - 1].amount = `${lines[n - 1].amount}.5`;
  return { total: Math.max(0, total), lines, kind };
}
/** Oracle độc lập (BigInt trên chuỗi). */
function shouldAccept(d) {
  const units = d.lines.map((l) => (/^-?\d+$/.test(String(l.amount)) ? BigInt(String(l.amount)) : null)); // dòng có dấu (giảm giá) hợp lệ theo R-MONEY-11; chỉ Nợ / Có cấm âm
  return units.every((u) => u !== null) && units.reduce((s, u) => s + u, 0n) === BigInt(d.total);
}

async function propertyDI03({ seed, cases, mutant = false, tag }) {
  const r = rng(seed); const seen = new Set();
  for (let i = 0; i < cases; i++) {
    const d = genDoc(r); const title = `DI03 ${tag} ${i}`; seen.add(d.kind);
    const input = mutant ? { total: d.total, title } : { total: d.total, title, lines: d.lines };
    const got = await db.transaction().execute((trx) => documentSpine.create(trx, t, 'stab.di03', input, actor)).then(() => 'accepted', (e) => (e?.details?.rule ? 'rejected' : `error:${e?.message}`));
    const rows = (await c.query('SELECT (total = $3::numeric) AS same FROM business_documents WHERE tenant_id = $1 AND title = $2', [t, title, String(d.total)])).rows;
    const want = shouldAccept(d) ? 'accepted' : 'rejected';
    const okRows = want === 'accepted' ? rows.length === 1 && rows[0].same : rows.length === 0;
    if (got !== want || !okRows) return { counterexample: { seed, case: i, doc: d, want, got, rows, replay: `STAB_SEED=${seed}` }, variants: [...seen] };
  }
  // Bất biến cả bảng: ràng buộc khai + dãy số liền.
  const bad = Number((await c.query("SELECT count(*) n FROM business_documents WHERE tenant_id = $1 AND (currency !~ '^[A-Z]{3}$' OR fx_rate <= 0)", [t])).rows[0].n);
  const nos = (await c.query("SELECT doc_no FROM business_documents WHERE tenant_id = $1 AND doc_type = 'stab.di03' ORDER BY doc_no", [t])).rows.map((x) => Number(x.doc_no.split('-').pop()));
  const gap = nos.findIndex((x, j) => x !== j + 1);
  if (bad || gap >= 0) return { counterexample: { seed, table: { bad, gapAt: gap, nos: nos.slice(Math.max(0, gap - 2), gap + 2) } }, variants: [...seen] };
  return { counterexample: null, variants: [...seen] };
}

test('STAB DI-03 positive: dòng khớp tổng ⇒ nhận, tổng lưu đúng; lệch 1 ⇒ từ chối, không có dòng', { skip }, async () => {
  const ok = await db.transaction().execute((trx) => documentSpine.create(trx, t, 'stab.di03', { total: 300, title: 'DI03 pos ok', lines: [{ key: 'a', amount: 100 }, { key: 'b', amount: 200 }] }, actor));
  assert.equal(ok.total, 300);
  const e = await db.transaction().execute((trx) => documentSpine.create(trx, t, 'stab.di03', { total: 300, title: 'DI03 pos bad', lines: [{ key: 'a', amount: 100 }, { key: 'b', amount: 199 }] }, actor)).catch((x) => x);
  assert.equal(e.details?.rule, 'R-MONEY-11.lines-total');
  assert.equal(Number((await c.query("SELECT count(*) n FROM business_documents WHERE title = 'DI03 pos bad'")).rows[0].n), 0);
});

test(`STAB DI-03 systematic: 60 chứng từ sinh từ seed ${SEED} (khớp / lệch 1 / lệch nhiều / dòng âm / số lẻ) khớp oracle BigInt; ràng buộc + dãy số liền`, { skip }, async () => {
  const res = await propertyDI03({ seed: SEED, cases: 60, tag: 'sys' });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  for (const v of ['match', 'off1', 'offMany', 'negative', 'fraction']) assert.ok(res.variants.includes(v), `thiếu biến thể ${v}: ${res.variants}`);
});

test('STAB DI-03 negative: đột biến quên truyền dòng ⇒ chứng từ lệch được nhận, thuộc tính bắt được', { skip }, async () => {
  const res = await propertyDI03({ seed: SEED, cases: 60, mutant: true, tag: 'mut' });
  assert.ok(res.counterexample?.got === 'accepted' && res.counterexample.want === 'rejected', `phải bắt đúng lý do: ${JSON.stringify(res.counterexample)}`);
});
