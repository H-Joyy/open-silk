// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 06:59 PM Johnny Chu - Chu Hoàng Anh] VFER-001…008 (#699–#706) — vẽ máy chủ của các thành phần mới + nhãn phạm vi dòng tổng
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const G = await import('../dist/data-grid.js');
const H = await import('../dist/dialog-host.js');
const A = await import('../dist/list-actions.js');
const L = await import('../dist/line-grid.js');
const S = await import('../dist/scope-selector.js');
const Doc = await import('../dist/document-kit.js');
const Q = await import('../dist/quick-view.js');
const html = (el) => renderToStaticMarkup(el).replace(/<!-- -->/g, '');

const COLS = [{ key: 'so', header: 'Số', type: 'code' }, { key: 'tien', header: 'Tiền', type: 'money', sum: true }];
const ROWS = [{ so: 'A', tien: 100 }, { so: 'B', tien: 250 }];
const server = { sort: [], onSort() {}, filters: {}, onFilter() {} };
const grid = (x) => html(h(G.DataGrid, { rows: ROWS, columns: COLS, rowKey: (r) => r.so, ...x }));

test('#700: máy chủ không có tổng theo bộ lọc ⇒ ghi "Trang này"; có thì không ghi; chọn dòng ⇒ dòng "Đã chọn"', () => {
  const page = grid({ server });
  assert.match(page, /350<\/span> <small class="bz-grid-scope" data-scope="page">Trang này<\/small>/);
  const full = grid({ server, aggregates: [{ key: 'tien', op: 'sum', value: 9000, scope: 'filtered' }] });
  assert.match(full, /9\.000/); assert.doesNotMatch(full, /Trang này/);
  assert.doesNotMatch(grid({}), /Trang này|Đã chọn/, 'chế độ trên máy: tổng là tổng');
  const picked = grid({ server, selection: { ids: ['B'], onChange() {}, label: (i) => i } });
  assert.match(picked, /<tr class="bz-grid-selected-sum">.*Đã chọn \(1\).*250/);
});

test('#705: cột kind vẽ nhãn trạng thái, phần trăm canh phải', () => {
  const out = html(h(G.DataGrid, { rowKey: (r) => r.so, rows: [{ so: 'A', st: 'p', pc: 8 }],
    columns: [{ key: 'st', header: 'TT', kind: 'status', kindOptions: { map: { p: { label: 'Đã ghi sổ', tone: 'success' } } } }, { key: 'pc', header: '%', kind: 'percent' }] }));
  assert.match(out, /<span class="bz-badge bz-badge-success">Đã ghi sổ<\/span>/);
  assert.match(out, /<td data-col="pc" class="bz-num" data-l="%">8%<\/td>/);
});

test('#701: hộp hỏi nguy hiểm — nút đỏ không phải nút gửi mặc định; prompt bắt buộc khoá nút khi trống; đóng cha thì con huỷ trước', async () => {
  const order = [];
  const a = H.confirmDialog({ title: 'Huỷ phiếu?', danger: true, confirmLabel: 'Huỷ phiếu' }).then((v) => order.push(['cha', v]));
  const b = H.promptDialog({ title: 'Lý do', label: 'Lý do', required: true }).then((v) => order.push(['con', v]));
  const [parent, child] = H.openDialogs();
  const p = html(h(H.DialogView, { req: parent, top: false }));
  assert.match(p, /role="alertdialog"/); assert.match(p, /aria-hidden="true"/);
  assert.match(p, /<button type="button" class="bz-btn bz-btn-danger[^"]*"[^>]*>Huỷ phiếu<\/button>/);
  assert.match(html(h(H.DialogView, { req: child, top: true })), /disabled=""[^>]*>Đồng ý<\/button>/);
  H.settleDialog(parent.id, false);
  await Promise.all([a, b]);
  assert.deepEqual(order, [['con', null], ['cha', false]]);
  assert.equal(H.openDialogs().length, 0);
});

test('#702: thanh công cụ theo nhóm, nút khoá nói lý do; menu dòng có role; thanh hàng loạt đếm dòng', () => {
  const bar = html(h(A.ListToolbar, { can: () => false, actions: [
    { id: 'new', label: 'Thêm', variant: 'primary', run() {} },
    { id: 'imp', label: 'Nhập', permission: 'p', keepWhenDenied: true, deniedReason: 'Cần quyền nhập', run() {} },
    { id: 'help', label: 'Hướng dẫn', icon: '?', group: 'utility', run() {} }] }));
  assert.match(bar, /data-group="primary".*data-group="secondary".*data-group="utility"/);
  assert.match(bar, /title="Cần quyền nhập"/);
  assert.match(bar, /aria-label="Hướng dẫn"/);
  const menu = html(h(A.RowActionMenu, { row: {}, initialOpen: true, actions: [{ id: 'e', label: 'Sửa', disabledWhen: () => true, disabledReason: 'Đã ghi sổ', run() {} }] }));
  assert.match(menu, /role="menu"/); assert.match(menu, /aria-disabled="true"/); assert.match(menu, /<small>Đã ghi sổ<\/small>/);
  assert.match(html(h(A.BulkActionBar, { ids: ['1', '2'], actions: [], onSelect() {} })), /2 dòng đã chọn/);
});

test('#704: lưới dòng đặt lỗi đúng ô, ô tính chỉ đọc, chế độ chỉ đọc không còn ô nhập hay nút', () => {
  const columns = [{ key: 'name', header: 'Hàng', type: 'text' }, { key: 'qty', header: 'SL', type: 'qty' }, { key: 'amount', header: 'Thành tiền', type: 'computed', value: (l) => l.qty * 1000, footer: '3.000' }];
  const props = { lines: [{ k: 'a', name: 'Đường', qty: 1 }, { k: 'b', name: 'Bột', qty: 2 }], columns, rowKey: (l) => l.k, onChange() {}, newLine: () => ({}), errors: { 'lines[1].qty': 'Vượt tồn' } };
  const out = html(h(L.LineGrid, props));
  assert.match(out, /aria-label="SL dòng 2" data-field="lines\[1\]\.qty" aria-invalid="true"/);
  assert.equal((out.match(/Vượt tồn/g) ?? []).length, 1);
  assert.match(out, /<span data-field="lines\[0\]\.amount">1\.000<\/span>/);
  assert.match(out, /<tfoot>.*3\.000/);
  assert.match(out, /data-act="add-line"/);
  const ro = html(h(L.LineGrid, { ...props, readOnly: true }));
  assert.doesNotMatch(ro, /<input|<button/);
  assert.match(ro, /Đường/);
});

test('#699: cây chọn phạm vi có role tree, aria-checked mixed; nút mở ghi tóm tắt', () => {
  const nodes = [
    { id: 'r', code: 'VPT', name: 'Văn phòng', parentId: null, kind: 'branch', active: true },
    { id: 'a', code: 'A', name: 'A', parentId: 'r', kind: 'branch', active: true },
    { id: 'b', code: 'B', name: 'B', parentId: 'r', kind: 'branch', active: true },
  ];
  const adapter = { loadTree: async () => nodes, loadWarehouses: async () => [] };
  const panel = html(h(S.ScopePanel, { adapter, initialNodes: nodes, value: { branchIds: ['a'], warehouseIds: [], includeInactive: false }, onApply() {}, onCancel() {} }));
  assert.match(panel, /role="tree"/); assert.match(panel, /aria-checked="mixed"/); assert.match(panel, /Kho/);
  const trigger = html(h(S.ScopeSelector, { adapter, nodes, value: { branchIds: ['r', 'a', 'b'], warehouseIds: [], includeInactive: false }, onChange() {} }));
  assert.match(trigger, /Tất cả trong VPT/);
});

test('#706: thẻ giữ mọi ngăn, tóm tắt in số app đưa, lỗi thành nút nhảy, thanh lệnh chỉ có lệnh được cấp; #703 chưa chọn dòng', () => {
  const tabs = html(h(Doc.DocumentTabs, { tabs: [{ id: 'a', label: 'Hàng', content: 'x' }, { id: 'b', label: 'Thuế', content: h('input', { name: 'vat' }) }] }));
  assert.match(tabs, /data-panel="b"[^>]*hidden=""[^>]*><input name="vat"\/>/);
  assert.match(html(h(Doc.DocumentSummary, { lines: [{ key: 'total', label: 'Tổng', value: 1500000, strong: true }], currency: 'VND' })), /1\.500\.000 VND/);
  assert.match(html(h(Doc.ValidationSummary, { errors: { 'lines[0].qty': 'âm' }, labels: () => 'Số lượng dòng 1' })), /data-jump="lines\[0\]\.qty">Số lượng dòng 1: âm/);
  const bar = html(h(Doc.DocumentActionBar, { actions: [{ id: 'reverse', label: 'Đảo bút toán', variant: 'danger', run() {} }] }));
  assert.equal((bar.match(/<button/g) ?? []).length, 1);
  assert.equal(html(h(Doc.DocumentActionBar, { actions: [] })), '');
  assert.match(html(h(Q.QuickView, { id: null, load: async () => 1, render: () => null })), /Bấm một dòng để xem nhanh/);
});
