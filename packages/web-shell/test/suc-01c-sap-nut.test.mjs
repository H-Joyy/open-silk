// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-18 08:58 AM Võ Hoàng] PHASE-008 SUC-01c — DataGrid sortTrigger 'button': nút ↕ riêng, chữ tiêu đề không sắp; mặc định giữ hành vi cũ (đóng góp)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const G = await import('../dist/data-grid.js');
const html = (el) => renderToStaticMarkup(el).replace(/<!-- -->/g, '');
const grid = (props) => html(h(G.DataGrid, { rowKey: (r) => r.so, rows: ROWS, columns: COLS, ...props }));

const COLS = [
  { key: 'so', header: 'Số', type: 'code' },
  { key: 'tien', header: 'Số tiền', type: 'money', sum: true },
  { key: 'tt', header: 'Chức năng', noSort: true, noFilter: true },
];
const ROWS = [{ so: 'A2', tien: 200 }, { so: 'A1', tien: 100 }];
const th = (s, chu) => s.slice(s.lastIndexOf('<th', s.indexOf(`>${chu}`)), s.indexOf('</th>', s.indexOf(`>${chu}`)));

test('mặc định (header): chữ tiêu đề nằm trong nút sắp — không đổi so với trước', () => {
  const s = grid({ sortable: true });
  assert.match(th(s, 'Số'), /<button type="button" class="bz-grid-sort"[^>]*>Số<\/button>/);
  assert.doesNotMatch(s, /bz-grid-sort-btn/);
});

test("sortTrigger 'button': chữ tiêu đề không nằm trong nút; mỗi cột sắp được có một nút ↕ riêng, có nhãn cho trình đọc màn hình", () => {
  const s = grid({ sortable: true, sortTrigger: 'button' });
  assert.doesNotMatch(s, /class="bz-grid-sort"/);
  assert.equal(s.match(/class="bz-grid-sort-btn"/g)?.length, 2);
  const so = th(s, 'Số');
  assert.match(so, /<th[^>]*>Số<button type="button" class="bz-grid-sort-btn"/);
  assert.match(so, /aria-label="[^"]+: Số"[^>]*>↕<\/button>/);
});

test("sortTrigger 'button': cột noSort không có nút; không bật sortable thì không có nút nào", () => {
  assert.doesNotMatch(th(grid({ sortable: true, sortTrigger: 'button' }), 'Chức năng'), /bz-grid-sort/);
  assert.doesNotMatch(grid({ sortTrigger: 'button' }), /bz-grid-sort/);
});

test("sortTrigger 'button': cột đang sắp — nút ghi chiều (↑ / ↓) và tô, aria-sort đúng", () => {
  const tang = th(grid({ sortable: true, sortTrigger: 'button', defaultSort: { key: 'tien', dir: 'asc' } }), 'Số tiền');
  assert.match(tang, /aria-sort="ascending"/);
  assert.match(tang, /class="bz-grid-sort-btn bz-on"[^>]*>↑<\/button>/);
  const giam = th(grid({ sortable: true, sortTrigger: 'button', defaultSort: { key: 'tien', dir: 'desc' } }), 'Số tiền');
  assert.match(giam, /class="bz-grid-sort-btn bz-on"[^>]*>↓<\/button>/);
});

test("sortTrigger 'button' ở chế độ máy chủ: nút riêng mang dấu thứ tự sắp nhiều cột", () => {
  const server = { sort: [{ key: 'so', dir: 'asc' }, { key: 'tien', dir: 'desc' }], onSort: () => {}, filters: {}, onFilter: () => {} };
  const s = grid({ server, sortTrigger: 'button' });
  assert.match(th(s, 'Số'), /<th[^>]*>Số<button type="button" class="bz-grid-sort-btn bz-on"[^>]*>↑1<\/button>/);
  assert.match(th(s, 'Số tiền'), /class="bz-grid-sort-btn bz-on"[^>]*>↓2<\/button>/);
});

test('CSS có lớp nút sắp riêng', () => {
  assert.match(G.DATA_GRID_CSS, /\.bz-grid-sort-btn\{/);
});
