// [2026-12-16 10:00 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 SI-02 (OpenSilk Property Stability, lane I) — "action không được cấp quyền bị từ chối và không có hiệu ứng".
//   Dùng lại module golden (phiếu yêu cầu) + runAction + _csdl.mjs như action-negative. Chỉ test, không đổi mã.
//   Thuộc tính: người gọi có tập quyền sinh từ seed (con của documents:read / documents:write / payments:approve), thao tác sinh từ seed (lập, ghi chú, gửi,
//   huỷ, duyệt, trả lại), đường REST hoặc MCP. Oracle = BẢNG CHÍNH SÁCH viết tay trong test (đọc từ hợp đồng: quyền khai của action + quyền chuyển trạng thái
//   của workflow golden), KHÔNG gọi mã phân quyền của lõi: thiếu quyền ⇒ FORBIDDEN và ảnh chụp CSDL (số phiếu, trạng thái, số hoạt động) không đổi;
//   đủ quyền ⇒ chạy được.
//   Đột biến: action "lập phiếu" khai nhầm quyền documents:read ⇒ người chỉ có quyền đọc lập được phiếu ⇒ thuộc tính phải bắt được.
//   Chạy lại: STAB_SEED=<seed> TEST_DATABASE_URL=… node --test packages/platform/test/stab-si02-authorization.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { csdlMoi, themDonVi, nguoi, ma, skip } from './_csdl.mjs';

const SEED = Number(process.env.STAB_SEED ?? 20261216);
const url = await csdlMoi('oc_t_stab_si02');
if (url) {
  const c0 = new pg.Client({ connectionString: url }); await c0.connect();
  try { await c0.query(readFileSync(new URL('./golden/0001_golden.sql', import.meta.url), 'utf8')); } finally { await c0.end(); }
}
const { runAction, defineAction } = await import('../dist/core/actions.js');
const py = await import('./golden/phieu-yeu-cau.mjs');
const { db } = await import('../dist/db/client.js');

// Đột biến: cùng handler, khai quyền yếu hơn.
// [2026-12-16 11:11 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 lát 4 — DEEP seed 7 / 5: expose {} làm lượt qua trợ lý bị chặn vì "không mở cho trợ lý" (actions.ts),
//   không phải vì quyền ⇒ hai nguyên nhân lẫn nhau. Đột biến chỉ khác hợp đồng ở quyền: giữ expose.mcp / ai của action thật, bỏ http (không gắn route ở đây).
const createLoose = defineAction({ ...py.createPhieu, id: 'golden.phieu-yeu-cau.stab-si02-loose', permission: 'documents:read', expose: { mcp: py.createPhieu.expose.mcp, ai: py.createPhieu.expose.ai } });

/** Chính sách độc lập (hợp đồng golden): quyền cần cho từng thao tác. */
const POLICY = {
  create: ['documents:write'],
  note: ['documents:write'],
  submit: ['documents:read', 'documents:write'],
  cancel: ['documents:read', 'documents:write'],
  approve: ['documents:read', 'payments:approve'],
  reject: ['documents:read', 'payments:approve'],
};
const PERMS = ['documents:read', 'documents:write', 'payments:approve'];
const OPS = Object.keys(POLICY);

let t, c, k = 0;
before(async () => { if (!url) return; t = await themDonVi(url, 'stab-si02'); c = new pg.Client({ connectionString: url }); await c.connect(); });
after(async () => { await c?.end(); await db.destroy(); });

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const goi = (def, input, auth, via) => runAction(def, input, { auth, requestId: `r-si02-${++k}`, idempotencyKey: `si02-khoa-${String(k).padStart(6, '0')}`, ...(via ? { via } : {}) });
const admin = () => nguoi(t, 99, ...PERMS);
const phieu = (title) => ({ date: '2026-12-16', title, total: 1, meta: { nhomKhach: 'VIP', kenh: 'zalo' } });
/** Ảnh chụp độc lập: số phiếu của đơn vị, trạng thái + số hoạt động của phiếu đích. */
const snap = async (ref) => {
  const docs = Number((await c.query('SELECT count(*) n FROM business_documents WHERE tenant_id = $1', [t])).rows[0].n);
  const d = ref ? (await c.query('SELECT d.status, (SELECT count(*)::int FROM document_activities a WHERE a.tenant_id = d.tenant_id AND a.doc_ref = d.doc_ref) acts FROM business_documents d WHERE d.tenant_id = $1 AND d.doc_ref = $2', [t, ref])).rows[0] : null;
  return { docs, ...(d ?? {}) };
};
/** Chuẩn bị phiếu ở trạng thái cần cho thao tác (người lập 99 ⇒ người duyệt khác người lập, không vướng SoD). */
async function prepare(op) {
  if (op === 'create') return null;
  const h = (await goi(py.createPhieu, phieu(`SI02 ${op}`), admin())).data;
  if (op === 'approve' || op === 'reject') await goi(py.transitionPhieu, { docRef: h.docRef, verb: 'submit' }, admin());
  return h.docRef;
}
function call(op, ref, auth, via, mutant) {
  if (op === 'create') return goi(mutant ? createLoose : py.createPhieu, phieu('SI02 lập'), auth, via);
  if (op === 'note') return goi(py.notePhieu, { docRef: ref, body: 'ghi chú' }, auth, via);
  return goi(py.transitionPhieu, { docRef: ref, verb: op, reason: 'stab si02' }, auth, via);
}

async function propertySI02({ seed, cases, mutant = false }) {
  const r = rng(seed); const seen = new Set();
  for (let i = 0; i < cases; i++) {
    const op = OPS[i % OPS.length];
    // [2026-12-16 11:11 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 lát 4 — DEEP seed 3: "reject" cần đủ 3 quyền (1/8) nên 12 ca rút ngẫu nhiên có thể không có ca allow.
    //   Vòng lẻ của mỗi thao tác luôn gồm quyền hợp đồng đòi (cộng quyền thừa ngẫu nhiên) ⇒ mọi seed phủ cả allow lẫn deny.
    const mustAllow = Math.floor(i / OPS.length) % 2 === 1;
    const perms = PERMS.filter((p) => (mustAllow && POLICY[op].includes(p)) || r() < 0.5);
    const via = r() < 0.3 ? 'mcp:stab' : undefined;
    const ref = await prepare(op);
    const allowed = POLICY[op].every((p) => perms.includes(p));
    seen.add(`${op}:${allowed ? 'allow' : 'deny'}`);
    const before = await snap(ref);
    const code = await ma(call(op, ref, nguoi(t, 1 + (i % 5), ...perms), via, mutant));
    const after = await snap(ref);
    const ok = allowed ? code === 'OK' : code === 'FORBIDDEN' && JSON.stringify(after) === JSON.stringify(before);
    if (!ok) return { counterexample: { seed, case: i, op, perms, via, allowed, code, before, after, replay: `STAB_SEED=${seed}` }, variants: [...seen] };
  }
  return { counterexample: null, variants: [...seen] };
}

test('STAB SI-02 positive: chỉ có quyền đọc ⇒ lập phiếu bị FORBIDDEN, không thêm phiếu', { skip }, async () => {
  const before = await snap(null);
  assert.equal(await ma(goi(py.createPhieu, phieu('SI02 pos'), nguoi(t, 1, 'documents:read'))), 'FORBIDDEN');
  assert.deepEqual(await snap(null), before);
  assert.equal(await ma(goi(py.createPhieu, phieu('SI02 pos'), nguoi(t, 1, 'documents:write'))), 'OK');
});

test(`STAB SI-02 systematic: 72 ca quyền × thao tác × đường (REST / MCP) sinh từ seed ${SEED} khớp bảng chính sách`, { skip }, async () => {
  const res = await propertySI02({ seed: SEED, cases: 72 });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  for (const op of OPS) for (const d of ['allow', 'deny']) assert.ok(res.variants.includes(`${op}:${d}`), `thiếu biến thể ${op}:${d}: ${res.variants}`);
});

test('STAB SI-02 negative: đột biến khai nhầm quyền lập phiếu ⇒ thuộc tính bắt được', { skip }, async () => {
  const res = await propertySI02({ seed: SEED, cases: 72, mutant: true });
  assert.ok(res.counterexample, 'đột biến lọt qua — oracle không đủ nhạy');
  assert.equal(res.counterexample.op, 'create');
  // [2026-12-16 11:11 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 lát 4 — DEEP (seed 7 / 3 / 20270101) lộ: đột biến khai documents:read thay documents:write
  //   sai cả hai chiều (chỉ đọc mà lập được; chỉ ghi mà bị chặn); seed quyết định chiều nào gặp trước. Lý do đúng = kết quả khớp quyền ĐỘT BIẾN khai, lệch quyền hợp đồng.
  const mutantAllows = res.counterexample.perms.includes('documents:read');
  assert.notEqual(res.counterexample.allowed, mutantAllows, `bắt vì lý do khác: ${JSON.stringify(res.counterexample)}`);
  assert.equal(res.counterexample.code, mutantAllows ? 'OK' : 'FORBIDDEN', `bắt vì lý do khác: ${JSON.stringify(res.counterexample)}`);
});
