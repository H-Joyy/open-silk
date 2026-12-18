// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-18 03:17 PM Võ Hoàng] PHASE-008 SUC-01d — móc CSS cho icon: lớp riêng từng nút thanh công cụ, mũi tên dòng nhóm trong span.bz-grid-caret (đóng góp)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const G = await import('../dist/data-grid.js');
const html = (el) => renderToStaticMarkup(el).replace(/<!-- -->/g, '');
const COLS = [
  { key: 'nhom', header: 'Nhóm' },
  { key: 'so', header: 'Số', type: 'code' },
  { key: 'tien', header: 'Số tiền', type: 'money', sum: true },
];
const ROWS = [{ nhom: 'X', so: 'A1', tien: 100 }, { nhom: 'Y', so: 'A2', tien: 200 }];
const grid = (props) => html(h(G.DataGrid, { rowKey: (r) => r.so, rows: ROWS, columns: COLS, ...props }));
const nut = (s, lop) => s.match(new RegExp(`<button[^>]*class="bz-grid-btn ${lop}"[^>]*>`, 'g')) ?? [];

test('nút Cột và Xuất mang lớp riêng, vẫn giữ bz-grid-btn', () => {
  const s = grid({ onExport: () => {} });
  assert.equal(nut(s, 'bz-grid-btn-columns').length, 1);
  assert.equal(nut(s, 'bz-grid-btn-export').length, 1);
  assert.doesNotMatch(s, /class="bz-grid-btn"/, 'không còn nút thanh công cụ nào thiếu lớp riêng');
});

test('có onExportAll: hai nút Xuất cả kỳ / Xuất trang này mang hai lớp khác nhau', () => {
  const s = grid({ onExport: () => {}, onExportAll: () => {} });
  assert.equal(nut(s, 'bz-grid-btn-export-all').length, 1);
  assert.equal(nut(s, 'bz-grid-btn-export-page').length, 1);
  assert.equal(nut(s, 'bz-grid-btn-export').length, 0);
});

test('đang lọc / nhóm (isActive): nút Bỏ lọc mang bz-grid-btn-clear — cả thanh công cụ lẫn chân bảng gọn', () => {
  assert.equal(nut(grid({ groupable: true, defaultGroups: ['nhom'] }), 'bz-grid-btn-clear').length, 1);
  assert.equal(nut(grid({ groupable: true, defaultGroups: ['nhom'], slim: true }), 'bz-grid-btn-clear').length, 1);
  assert.equal(nut(grid({}), 'bz-grid-btn-clear').length, 0, 'không lọc thì không có nút');
});

test('dạng cây: nút Mở hết / Thu hết mang lớp riêng', () => {
  const rows = [{ id: '1', ten: 'Gốc' }, { id: '2', ten: 'Con', cha: '1' }];
  const s = html(h(G.DataGrid, { rowKey: (r) => r.id, rows, columns: [{ key: 'ten', header: 'Tên' }], tree: { parentKey: (r) => r.cha ?? null } }));
  assert.equal(nut(s, 'bz-grid-btn-expand').length, 1);
  assert.equal(nut(s, 'bz-grid-btn-collapse').length, 1);
});

test('dòng nhóm: mũi tên nằm trong span.bz-grid-caret aria-hidden, chữ và số đếm giữ nguyên', () => {
  const s = grid({ groupable: true, defaultGroups: ['nhom'] });
  const carets = s.match(/<span class="bz-grid-caret" aria-hidden="true">[▾▸]<\/span> <b>Nhóm:<\/b>/g) ?? [];
  assert.equal(carets.length, 2);
  assert.doesNotMatch(s, /<td[^>]*>[▾▸] <b>/, 'không còn mũi tên trần trong ô');
});
