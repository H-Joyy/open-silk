// [2026-12-14 10:24 PM Johnny Chu - Chu Hoàng Anh] LINT-06 — chỗ dựa thật của LINT-004 (OpenSilk Lint bỏ qua bảng có FORCE ROW LEVEL SECURITY): câu sửa / xoá
//   CHỈ theo khoá, do đơn vị khác chạy, phải trúng 0 dòng và dữ liệu không đổi. Đối chứng: cùng câu đó ở đúng đơn vị thì trúng 1 dòng, và bỏ RLS thì lọt.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { csdlMoi, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_lint004');
const pg = createRequire(import.meta.url)('pg');
const c = url && new pg.Client({ connectionString: url });
if (c) await c.connect();
after(() => c?.end());

const A = '7401'; const B = '7402';
/** Chạy `sql` bằng vai ứng dụng, gắn đơn vị `tenant`, trong giao dịch rồi lùi lại; trả số dòng trúng và dữ liệu nhìn từ chủ bảng trước khi lùi. */
async function as(tenant, sql) {
  await c.query('BEGIN');
  try {
    await c.query('SET LOCAL ROLE oc_app'); await c.query("SELECT set_config('bizcity.tenant_id', $1, true)", [tenant]);
    const hit = (await c.query(sql)).rowCount;
    await c.query('RESET ROLE'); await c.query("SELECT set_config('bizcity.tenant_id', '', true)");
    return { hit, rows: (await c.query("SELECT id::text, tenant_id::text, action FROM lint004_ghi_chu ORDER BY id")).rows };
  } finally { await c.query('ROLLBACK'); }
}

test('LINT-004: sửa / xoá theo khoá của đơn vị khác ⇒ 0 dòng, dữ liệu không đổi', { skip }, async () => {
  // Bảng kiểu bảng nghiệp vụ của app, RLS theo đúng hàm của lõi (nhật ký của lõi có trigger chỉ-được-thêm nên không đo được riêng RLS).
  await c.query(`CREATE TABLE lint004_ghi_chu (id bigint PRIMARY KEY, tenant_id bigint NOT NULL REFERENCES tenants(id), action text NOT NULL);
    ALTER TABLE lint004_ghi_chu ENABLE ROW LEVEL SECURITY; ALTER TABLE lint004_ghi_chu FORCE ROW LEVEL SECURITY;
    CREATE POLICY don_vi ON lint004_ghi_chu USING (bizcity_tenant_visible(tenant_id)) WITH CHECK (bizcity_tenant_visible(tenant_id));
    GRANT SELECT, UPDATE, DELETE ON lint004_ghi_chu TO oc_app`);
  for (const t of [A, B]) {
    await c.query('INSERT INTO tenants (id, code, name) VALUES ($1, $2, $2)', [t, `lint004-${t}`]);
    await c.query("INSERT INTO lint004_ghi_chu (id, tenant_id, action) VALUES ($1, $2, 'goc')", [`90${t}`, t]);
  }
  const before = [{ id: `90${A}`, tenant_id: A, action: 'goc' }, { id: `90${B}`, tenant_id: B, action: 'goc' }];
  const update = `UPDATE lint004_ghi_chu SET action = 'sua' WHERE id = 90${A}`; const remove = `DELETE FROM lint004_ghi_chu WHERE id = 90${A}`;
  for (const sql of [update, remove]) {
    assert.deepEqual(await as(B, sql), { hit: 0, rows: before }, `đơn vị khác: ${sql}`);
    assert.equal((await as(A, sql)).hit, 1, `đúng đơn vị: ${sql}`);
  }
  // Đối chứng: không còn RLS thì chính câu đó sửa được dữ liệu của đơn vị khác ⇒ phép kiểm trên thật sự đo RLS.
  await c.query('ALTER TABLE lint004_ghi_chu DISABLE ROW LEVEL SECURITY');
  assert.equal((await as(B, update)).hit, 1, 'đối chứng: bỏ RLS thì lọt');
});
