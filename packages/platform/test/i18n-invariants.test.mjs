// [2026-12-14 08:27 PM Johnny Chu - Chu Hoàng Anh] KHUNG-I18N-4 — bất biến I18N-INV (bizcity_i18n@1 §6): đổi ngôn ngữ chỉ đổi chữ. Cùng một nghiệp vụ chạy ở
//   đơn vị tiếng Việt và đơn vị tiếng Anh trên Postgres thật phải để lại CÙNG dữ liệu: số chứng từ, tiền, trạng thái, hoạt động, nhật ký, từ chối quyền.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { csdlMoi, themDonVi, nguoi, ma, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_i18n_inv');
if (url) {
  const c0 = new pg.Client({ connectionString: url }); await c0.connect();
  try { await c0.query(readFileSync(new URL('./golden/0001_golden.sql', import.meta.url), 'utf8')); } finally { await c0.end(); }
}
const I = await import('../dist/core/i18n.js');
const ST = await import('../dist/core/settings.js');
const { runAction } = await import('../dist/core/actions.js');
const { documentSpine } = await import('../dist/core/document-spine.js');
const py = await import('./golden/phieu-yeu-cau.mjs');
const { db } = await import('../dist/db/client.js');

let c; const dv = {};
before(async () => {
  if (!url) return; c = new pg.Client({ connectionString: url }); await c.connect();
  for (const [i, loc] of ['vi', 'en'].entries()) {
    dv[loc] = await themDonVi(url, `i18n-${loc}`);
    await c.query("INSERT INTO users (id, tenant_id, email, full_name, password_hash, role, is_active) VALUES ($1, $2, $3, 'An', 'x', 'staff', true)", [i + 1, dv[loc], `u${i}@i18n.vn`]);
    await ST.setSetting(db, { tenantId: dv[loc], actor: 'user:9', can: () => true }, I.LOCALE_KEY, { value: loc });
  }
});
after(async () => { await c?.end(); await db.destroy(); });

// `hash` của nhật ký băm cả đơn vị, giờ và mã yêu cầu nên luôn khác giữa hai đơn vị; mọi trường còn lại phải giống
const SKIP_COLS = /^(id|tenant_id|request_id|trace_id|span_id|correlation_id|idempotency_key|duration_ms|ip|user_agent|hash)$|_at$|_hash$/;
/** Mọi cột của một bảng ở một đơn vị, bỏ định danh / thời điểm; tên đơn vị và số người dùng đổi về dạng chung. */
async function rows(table, t, uid) {
  const r = (await c.query(`SELECT to_jsonb(x) j FROM ${table} x WHERE tenant_id = $1 ORDER BY id`, [t])).rows.map((x) => x.j);
  const clean = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !SKIP_COLS.test(k)));
  return JSON.parse(JSON.stringify(r.map(clean)).replaceAll(`user:${uid}`, 'user:N').replace(/"\d{4}-\d{2}-\d{2}T[^"]+"/g, '"T"'));
}

test('I18N-INV-1…5: cùng nghiệp vụ ở vi và en ⇒ cùng chứng từ, tiền, trạng thái, hoạt động, nhật ký; quyền từ chối như nhau', { skip }, async () => {
  const seen = {};
  for (const [i, loc] of ['vi', 'en'].entries()) {
    const uid = i + 1; let k = 0;
    const go = (def, input, ...perms) => runAction(def, input, { auth: nguoi(dv[loc], uid, ...perms), requestId: `r-${loc}-${++k}`, idempotencyKey: `inv-${loc}-${String(k).padStart(6, '0')}` });
    const cat = (await go(I.i18nCatalogAction, { ns: 'core' }, 'documents:read')).data;
    assert.equal(cat.locale, loc, 'đơn vị thật sự đang dùng ngôn ngữ này');
    const doc = (await go(py.createPhieu, { date: '2026-12-14', title: 'Phiếu chị Thu', total: 1234567, meta: { nhomKhach: 'VIP', kenh: 'zalo' } }, 'documents:read', 'documents:write')).data;
    const denied = await ma(go(py.createPhieu, { date: '2026-12-14', title: 'x', total: 1, meta: { nhomKhach: 'VIP', kenh: 'zalo' } }, 'documents:read'));
    const invalid = await ma(go(py.createPhieu, { date: '2026-12-14', title: 'x', total: '1,234,567', meta: { nhomKhach: 'VIP', kenh: 'zalo' } }, 'documents:read', 'documents:write'));
    await db.transaction().execute((trx) => documentSpine.update(trx, dv[loc], doc.docRef, { total: 2345678 }, `user:${uid}`));
    const sent = (await go(py.transitionPhieu, { docRef: doc.docRef, verb: 'submit' }, 'documents:read', 'documents:write')).data;
    seen[loc] = { docRef: doc.docRef, status: sent.status, denied, invalid };
    for (const tb of ['business_documents', 'document_activities', 'audit_logs']) seen[loc][tb] = await rows(tb, dv[loc], uid);
    seen[loc].audit_logs = seen[loc].audit_logs.filter((x) => JSON.stringify(x).includes('golden.')); // bỏ dòng ghi chính cài đặt ngôn ngữ
  }
  assert.equal(seen.vi.denied, 'FORBIDDEN'); assert.equal(seen.vi.invalid, 'ZOD', 'số định dạng kiểu en không được nhận ở API');
  assert.equal(seen.vi.business_documents.length, 1); assert.equal(Number(seen.vi.business_documents[0].total), 2345678);
  assert.ok(seen.vi.document_activities.length >= 2 && seen.vi.audit_logs.length >= 2, 'có hoạt động và nhật ký để so');
  assert.deepEqual(seen.en, seen.vi);
});

test('I18N-INV-6: action bộ chuỗi chỉ đọc; đổi ngôn ngữ chỉ ghi khoá cài đặt ngôn ngữ, không chạm chứng từ', { skip }, async () => {
  assert.equal(I.i18nCatalogAction.effect, 'read');
  const t = dv.en; const before = await rows('business_documents', t, 2); const acts = await rows('document_activities', t, 2);
  await ST.setSetting(db, { tenantId: t, actor: 'user:9', can: () => true }, I.LOCALE_KEY, { value: 'vi' });
  assert.deepEqual(await rows('business_documents', t, 2), before); assert.deepEqual(await rows('document_activities', t, 2), acts);
});

test('I18N-INV-7: định dạng máy chủ giữ nguyên từng chữ số ở cả hai ngôn ngữ', () => {
  for (const v of ['0', '1', '999', '1000', '-1234567.50', '9007199254740993', '123456789012345678.0001']) {
    const back = { vi: (s) => s.replaceAll('.', '').replace(',', '.'), en: (s) => s.replaceAll(',', '') };
    for (const loc of I.LOCALES) assert.equal(back[loc](I.formatDecimal(loc, v)), v, `${loc} ${v}`);
  }
});
