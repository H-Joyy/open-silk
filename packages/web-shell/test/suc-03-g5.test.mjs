// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-15 03:12 PM Võ Hoàng] PHASE-008 SUC-03 G5 — vector phạm vi: không chọn ≠ tất cả, Áp dụng rỗng không nới phạm vi, Bỏ lọc chỉ đặt lại nháp (đóng góp)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const M = await import('../dist/scope-model.js');
const S = await import('../dist/scope-selector.js');
const C = await import('../dist/components.js');
const html = (el) => renderToStaticMarkup(el).replace(/<!-- -->/g, '');

const nodes = [
  { id: 'r', code: 'R', name: 'Công ty', parentId: null, kind: 'branch', active: true },
  { id: 'a', code: 'A', name: 'Cửa hàng A', parentId: 'r', kind: 'branch', active: true },
  { id: 'b', code: 'B', name: 'Cửa hàng B', parentId: 'r', kind: 'branch', active: true },
];
const adapter = { loadTree: async () => nodes };
const V = (x) => ({ branchIds: [], warehouseIds: [], includeInactive: false, ...x });
const applyBtn = (s) => s.match(/<button[^>]*data-act="apply"[^>]*>/)?.[0] ?? '';

test('scopeFromDraft: có tích ⇒ giữ nguyên mã; không tích ⇒ none khi cho phép, null khi không (không bao giờ thành "tất cả")', () => {
  assert.deepEqual(M.scopeFromDraft(['a'], ['k1'], false, false), V({ branchIds: ['a'], warehouseIds: ['k1'] }));
  assert.deepEqual(M.scopeFromDraft([], [], true, true), V({ includeInactive: true, none: true }));
  assert.equal(M.scopeFromDraft([], [], false, false), null);
});

test('scopeSummary: none ≠ rỗng — rỗng là chưa đủ để gọi "tất cả", none là không chọn; kết quả cũ không đổi hình', () => {
  const tree = M.buildScopeTree(nodes);
  assert.deepEqual(M.scopeSummary(tree, V({ none: true })), { all: false, none: true, branches: 0, warehouses: 0 });
  assert.equal('none' in M.scopeSummary(tree, V({ branchIds: ['a'] })), false);
  assert.equal(M.scopeSummary(tree, V({ branchIds: ['r', 'a', 'b'] })).all, true);
});

test('ScopePanel: nháp rỗng — không allowNone thì nút Áp dụng khoá; có allowNone thì bấm được (cho ra none)', () => {
  const none = html(h(S.ScopePanel, { adapter, initialNodes: nodes, value: V({ none: true }), onApply() {}, onCancel() {} }));
  assert.match(applyBtn(none), /disabled/);
  const cho = html(h(S.ScopePanel, { adapter, initialNodes: nodes, value: V({ none: true }), allowNone: true, onApply() {}, onCancel() {} }));
  assert.doesNotMatch(applyBtn(cho), /disabled/);
  const coTich = html(h(S.ScopePanel, { adapter, initialNodes: nodes, value: V({ branchIds: ['a'] }), onApply() {}, onCancel() {} }));
  assert.doesNotMatch(applyBtn(coTich), /disabled/);
});

test('ScopeSelector: nhãn của none là "0 chi nhánh", không phải "Tất cả"', () => {
  const s = html(h(S.ScopeSelector, { adapter, nodes, value: V({ none: true }), onChange() {} }));
  assert.doesNotMatch(s, /Tất cả|All/);
  assert.match(s, /0/);
});

test('FilterSheet: có nút Bỏ hết lọc ở cả hai chế độ, markup không đổi; resetDraftOnly là tham số tuỳ chọn', () => {
  const meta = { fields: [{ name: 'ma', label: 'Mã', type: 'text', filterable: true }] };
  const st = { filters: [], sort: [], page: 1 };
  for (const resetDraftOnly of [false, true]) {
    let s = '';
    try { s = html(h(C.FilterSheet, { meta, st, onApply() {}, onClose() {}, pinned: true, resetDraftOnly })); } catch (e) { assert.fail(`FilterSheet không vẽ được: ${e.message}`); }
    assert.match(s, /<footer><button type="button" class="bz-btn">Bỏ hết lọc<\/button>/);
  }
});
