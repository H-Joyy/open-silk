// [2026-12-16 10:00 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 SI-03 (OpenSilk Property Stability, lane I) — "quyền đã thu hồi không dùng được sau hạn thu hồi đã duyệt".
//   Dùng lại đúng đường yêu cầu của core/auth.ts: checkSession (không đệm) ⇒ authzVersion ⇒ extraAuthz(uid, db, authzVersion) (đệm theo phiên bản), như role-cache-site.test.mjs.
//   Thuộc tính: chuỗi gán / thu hồi vai bổ sung sinh từ seed (ghi thẳng user_role_assignments ⇒ trigger 0075 tăng tenants.authz_version), xen kẽ các "yêu cầu";
//   oracle độc lập = SQL đọc dòng còn hiệu lực trực tiếp. Hạn thu hồi của đường có phiên bản = 0 yêu cầu: yêu cầu NGAY SAU thao tác phải thấy đúng sự thật.
//   Đột biến: yêu cầu dùng authzVersion đọc ở yêu cầu TRƯỚC (đệm phiên bản cũ) ⇒ vai đã thu hồi còn dùng ⇒ thuộc tính phải bắt được.
//   Giới hạn đã biết (ca limit): đường KHÔNG phiên bản (extraAuthz không truyền version) giữ vai cũ tới 15 giây — hạn đó chưa được chủ duyệt.
//   Chạy lại: STAB_SEED=<seed> TEST_DATABASE_URL=… node --test packages/platform/test/stab-si03-revocation.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { csdlMoi, themDonVi, skip } from './_csdl.mjs';

const SEED = Number(process.env.STAB_SEED ?? 20261216);
const url = await csdlMoi('oc_t_stab_si03');
const { extraAuthz, forgetAllRoles } = await import('../dist/core/security/role-assignments.js');
const { checkSession } = await import('../dist/core/security/session-state.js');
const { withRequestContext } = await import('../dist/core/request-context.js');
const { db } = await import('../dist/db/client.js');

const ROLES = ['owner', 'auditor', 'accountant'];
let t, c, uid = 100, aid = 1000;
before(async () => {
  if (!url) return;
  t = await themDonVi(url, 'stab-si03');
  c = new pg.Client({ connectionString: url }); await c.connect();
});
after(async () => { await c?.end(); await db.destroy(); });

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const site = (id, fn) => withRequestContext({ requestId: `r-si03-${id}`.padEnd(14, '0'), correlationId: `c-si03-${id}`.padEnd(14, '0'), tenantId: t }, fn);

async function newUser() {
  const id = ++uid;
  await c.query("INSERT INTO users (id, tenant_id, email, full_name, password_hash, role) VALUES ($1, $2, $3, 'STAB', 'x', 'viewer')", [id, t, `si03-${id}@x.vn`]);
  return String(id);
}
/** Sự thật độc lập: vai bổ sung còn hiệu lực đọc thẳng CSDL. */
const truth = async (u) => (await c.query("SELECT role FROM user_role_assignments WHERE user_id = $1 AND revoked_at IS NULL AND role IS NOT NULL ORDER BY role", [u])).rows.map((x) => x.role);
const grant = (u, role) => c.query("INSERT INTO user_role_assignments (id, tenant_id, user_id, role, reason, granted_by) VALUES ($1, $2, $3, $4, 'stab si03 gan', 'stab')", [++aid, t, u, role]);
const revoke = (u, role) => c.query("UPDATE user_role_assignments SET revoked_at = now(), revoked_by = 'stab', revoke_reason = 'stab si03 thu' WHERE user_id = $1 AND role = $2 AND revoked_at IS NULL", [u, role]);

/** Một yêu cầu theo đường thật. `staleVersion` (đột biến) = dùng phiên bản đọc ở yêu cầu trước. */
async function request(u, n, staleVersion) {
  const s = await checkSession(u, 0, db);
  assert.ok(s.valid, 'phiên thử phải hợp lệ');
  const v = staleVersion ?? s.authzVersion;
  const ex = await site(`${u}-${n}`, () => extraAuthz(u, db, v));
  return { roles: [...ex.roles].sort(), version: s.authzVersion };
}

async function propertySI03({ seed, steps, mutant = false }) {
  const r = rng(seed); const u = await newUser(); const seen = new Set(); let last = null;
  forgetAllRoles();
  for (let i = 0; i < steps; i++) {
    const active = await truth(u);
    const role = ROLES[int(r, 0, ROLES.length - 1)];
    const op = active.includes(role) ? (r() < 0.7 ? 'revoke' : 'noop') : (r() < 0.7 ? 'grant' : 'noop');
    if (op === 'grant') await grant(u, role); else if (op === 'revoke') await revoke(u, role);
    seen.add(op);
    const got = await request(u, i, mutant && last !== null ? last : undefined);
    last = got.version;
    const want = await truth(u);
    if (got.roles.join() !== want.join()) return { counterexample: { seed, step: i, op, role, want, got: got.roles, replay: `STAB_SEED=${seed}` }, variants: [...seen] };
  }
  return { counterexample: null, variants: [...seen] };
}

test('STAB SI-03 positive: gán owner rồi thu hồi ⇒ yêu cầu kế tiếp không còn owner', { skip }, async () => {
  forgetAllRoles();
  const u = await newUser();
  await grant(u, 'owner');
  assert.deepEqual((await request(u, 1)).roles, ['owner']);
  await revoke(u, 'owner');
  assert.deepEqual((await request(u, 2)).roles, [], 'thu hồi có hiệu lực từ yêu cầu kế tiếp');
});

test(`STAB SI-03 systematic: 40 bước gán / thu hồi sinh từ seed ${SEED}, mỗi yêu cầu khớp sự thật CSDL`, { skip }, async () => {
  const res = await propertySI03({ seed: SEED, steps: 40 });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  for (const v of ['grant', 'revoke']) assert.ok(res.variants.includes(v), `thiếu biến thể ${v}`);
});

test('STAB SI-03 negative: đột biến dùng phiên bản phân quyền cũ ⇒ vai đã thu hồi còn dùng, thuộc tính bắt được', { skip }, async () => {
  const res = await propertySI03({ seed: SEED, steps: 40, mutant: true });
  assert.ok(res.counterexample, 'đột biến lọt qua — oracle không đủ nhạy');
});

test('STAB SI-03 known-limit: đường không phiên bản giữ vai cũ trong hạn 15 giây (hạn chưa duyệt)', { skip }, async () => {
  forgetAllRoles();
  const u = await newUser();
  await grant(u, 'auditor');
  assert.deepEqual((await site(`${u}-ttl-1`, () => extraAuthz(u, db))).roles, ['auditor']);
  await revoke(u, 'auditor');
  const again = (await site(`${u}-ttl-2`, () => extraAuthz(u, db))).roles;
  assert.deepEqual(again, process.env.CACHE === 'off' ? [] : ['auditor'], 'hiện trạng: trong hạn 15 s vẫn dùng đệm — đổi hành vi thì xem lại catalog');
});
