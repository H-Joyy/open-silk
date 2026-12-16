// [2026-12-16 10:05 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 DI-02 (OpenSilk Property Stability, lane I) — "một thao tác nghiệp vụ không tạo hơn một hiệu ứng trong phạm vi định danh".
//   Mở rộng các ca khoá idempotency của action-negative.test.mjs thành thuộc tính: mỗi nhóm = (đơn vị, khoá) nhận 2…4 lần gọi sinh từ seed — người gọi một trong hai,
//   nội dung một trong hai, gửi lần lượt hoặc SONG SONG. Oracle độc lập đọc CSDL bằng kết nối riêng:
//     mỗi nhóm có tối đa một phiếu; có phiếu ⇔ có lần gọi thành công; mọi lần thành công trả cùng docRef, cùng người lập và cùng nội dung với phiếu đã ghi
//     (không phát lại phản hồi cho người khác / nội dung khác); khoá trùng ở đơn vị khác là nhóm riêng.
//   Đột biến: action lập phiếu khai idempotency 'natural' và lời gọi rơi mất khoá (đường vào bỏ header) ⇒ gửi lại tạo phiếu thứ hai ⇒ thuộc tính phải bắt được.
//   Chạy lại: STAB_SEED=<seed> TEST_DATABASE_URL=… node --test packages/platform/test/stab-di02-idempotency.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { csdlMoi, themDonVi, nguoi, skip } from './_csdl.mjs';

const SEED = Number(process.env.STAB_SEED ?? 20261216);
const url = await csdlMoi('oc_t_stab_di02');
if (url) {
  const c0 = new pg.Client({ connectionString: url }); await c0.connect();
  try { await c0.query(readFileSync(new URL('./golden/0001_golden.sql', import.meta.url), 'utf8')); } finally { await c0.end(); }
}
const { runAction, defineAction } = await import('../dist/core/actions.js');
const py = await import('./golden/phieu-yeu-cau.mjs');
const { db } = await import('../dist/db/client.js');

const createNoKey = defineAction({ ...py.createPhieu, id: 'golden.phieu-yeu-cau.stab-di02-no-key', idempotency: 'natural', expose: {} });

let T = [], c, k = 0;
before(async () => { if (!url) return; T = [await themDonVi(url, 'di02-a'), await themDonVi(url, 'di02-b')]; c = new pg.Client({ connectionString: url }); await c.connect(); });
after(async () => { await c?.end(); await db.destroy(); });

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const ghi = (t, id) => nguoi(t, id, 'documents:read', 'documents:write');
const call = async (def, tenant, actor, key, title) => {
  try { const res = await runAction(def, { date: '2026-12-16', title, total: 1, meta: { nhomKhach: 'VIP', kenh: 'zalo' } }, { auth: ghi(tenant, actor), requestId: `r-di02-${++k}`, ...(def === createNoKey ? {} : { idempotencyKey: key }) }); return { ok: true, docRef: res.data.docRef, actor, title }; }
  catch (e) { return { ok: false, code: e?.code ?? e?.message, actor, title }; }
};
/** Phiếu đã ghi của một nhóm (đọc thẳng CSDL). */
const effects = async (tenant, group) => (await c.query("SELECT doc_ref, title, created_by FROM business_documents WHERE tenant_id = $1 AND title LIKE $2", [tenant, `${group} %`])).rows;

async function propertyDI02({ seed, groups, mutant = false }) {
  const r = rng(seed); const seen = new Set();
  const key = `di02-${seed}-${mutant ? 'm' : 's'}`; // CÙNG khoá cho mọi nhóm của một lượt: khác đơn vị phải tách nhóm
  for (let g = 0; g < groups; g++) {
    const tenant = T[g % 2]; const gkey = `${key}-${Math.floor(g / 2)}`; const group = `DI02 ${gkey}`;
    const n = int(r, 2, 4); const par = r() < 0.5;
    const calls = Array.from({ length: n }, () => ({ actor: int(r, 1, 2), title: `${group} ${r() < 0.75 ? 'A' : 'B'}` }));
    seen.add(`${par ? 'par' : 'seq'}:${new Set(calls.map((x) => x.actor)).size > 1 ? 'actors' : 'one-actor'}:${new Set(calls.map((x) => x.title)).size > 1 ? 'payloads' : 'one-payload'}`);
    const def = mutant ? createNoKey : py.createPhieu;
    const res = par ? await Promise.all(calls.map((x) => call(def, tenant, x.actor, gkey, x.title)))
      : await calls.reduce(async (acc, x) => [...(await acc), await call(def, tenant, x.actor, gkey, x.title)], Promise.resolve([]));
    const eff = await effects(tenant, group); const oks = res.filter((x) => x.ok);
    const bad = eff.length > 1 || (eff.length === 1) !== (oks.length > 0)
      || oks.some((x) => x.docRef !== eff[0].doc_ref || x.title !== eff[0].title || `user:${x.actor}` !== eff[0].created_by);
    if (bad) return { counterexample: { seed, group: g, tenant, par, calls, res, effects: eff, replay: `STAB_SEED=${seed}` }, variants: [...seen] };
  }
  return { counterexample: null, variants: [...seen] };
}

test('STAB DI-02 positive: gửi lại cùng khoá, cùng người, cùng nội dung ⇒ một phiếu, cùng docRef', { skip }, async () => {
  const a = await call(py.createPhieu, T[0], 1, 'di02-pos-0001', 'DI02 pos A');
  const b = await call(py.createPhieu, T[0], 1, 'di02-pos-0001', 'DI02 pos A');
  assert.ok(a.ok && b.ok && a.docRef === b.docRef);
  assert.equal((await effects(T[0], 'DI02 pos')).length, 1);
});

test(`STAB DI-02 systematic: 40 nhóm (2 đơn vị × khoá dùng chung, 2…4 lần gọi, lần lượt / song song) sinh từ seed ${SEED} ⇒ tối đa một hiệu ứng mỗi nhóm`, { skip }, async () => {
  const res = await propertyDI02({ seed: SEED, groups: 40 });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  for (const v of ['par', 'seq', 'actors', 'payloads']) assert.ok(res.variants.some((x) => x.split(':').includes(v)), `thiếu biến thể ${v}: ${res.variants}`);
});

test('STAB DI-02 negative: đột biến bỏ khoá idempotency ⇒ gửi lại tạo phiếu thứ hai, thuộc tính bắt được', { skip }, async () => {
  const res = await propertyDI02({ seed: SEED, groups: 40, mutant: true });
  assert.ok(res.counterexample, 'đột biến lọt qua — oracle không đủ nhạy');
  assert.ok(res.counterexample.effects.length > 1, JSON.stringify(res.counterexample));
});
