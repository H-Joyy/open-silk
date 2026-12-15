// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-15 04:13 PM Võ Hoàng] PHASE-008 SUC-01a — DataGrid: sắp phía máy khách, vừa chiều cao không giật, chỗ cắm khi trống, nhãn tổng khi xuất bảng gọn (đóng góp)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const G = await import('../dist/data-grid.js');
const M = await import('../dist/grid-model.js');
const html = (el) => renderToStaticMarkup(el).replace(/<!-- -->/g, '');
const grid = (props) => html(h(G.DataGrid, { rowKey: (r) => r.so, ...props }));

const COLS = [
  { key: 'so', header: 'Số', type: 'code' },
  { key: 'ten', header: 'Tên' },
  { key: 'tien', header: 'Số tiền', type: 'money', sum: true },
  { key: 'tt', header: 'Chức năng', noSort: true, noFilter: true },
];
const ROWS = [
  { so: 'A2', ten: 'Bút', tien: 200 },
  { so: 'A1', ten: 'Ánh', tien: 100 },
  { so: 'A3', ten: 'bút', tien: 200 },
  { so: 'A10', ten: 'Cặp', tien: 50 },
];

test('nextSort: tăng → giảm → bỏ; cột khác bắt đầu lại từ tăng', () => {
  let s = null;
  s = M.nextSort(s, 'tien'); assert.deepEqual(s, { key: 'tien', dir: 1 });
  s = M.nextSort(s, 'tien'); assert.deepEqual(s, { key: 'tien', dir: -1 });
  s = M.nextSort(s, 'tien'); assert.equal(s, null);
  assert.deepEqual(M.nextSort({ key: 'tien', dir: -1 }, 'so'), { key: 'so', dir: 1 });
});

test('sắp máy khách: số theo giá trị, mã theo số tự nhiên, bằng nhau giữ thứ tự gốc; tổng không đổi', () => {
  const view = (sort) => M.applyView(ROWS, COLS, { ...M.EMPTY_GRID_STATE, sort });
  assert.deepEqual(view({ key: 'tien', dir: 1 }).dataRows.map((r) => r.so), ['A10', 'A1', 'A2', 'A3']);
  assert.deepEqual(view({ key: 'tien', dir: -1 }).dataRows.map((r) => r.so), ['A2', 'A3', 'A1', 'A10']);
  assert.deepEqual(view({ key: 'so', dir: 1 }).dataRows.map((r) => r.so), ['A1', 'A2', 'A3', 'A10']);
  const sum = (rows) => rows.reduce((t, r) => t + r.tien, 0);
  assert.equal(sum(view({ key: 'tien', dir: -1 }).dataRows), sum(ROWS));
});

test('sắp máy khách: lọc rồi sắp, chỉ các dòng còn lại', () => {
  const v = M.applyView(ROWS, COLS, { ...M.EMPTY_GRID_STATE, filters: { ten: 'bút' }, sort: { key: 'so', dir: -1 } });
  assert.deepEqual(v.dataRows.map((r) => r.so), ['A3', 'A2']);
});

test('sortable bật: nút sắp ở tiêu đề, trừ cột noSort; mặc định (không bật) không đổi markup', () => {
  const on = grid({ rows: ROWS, columns: COLS, sortable: true });
  assert.equal((on.match(/class="bz-grid-sort"/g) ?? []).length, 3);
  assert.match(on, /title="Bấm để sắp: tăng → giảm → bỏ sắp"/);
  assert.doesNotMatch(grid({ rows: ROWS, columns: COLS }), /bz-grid-sort/);
});

test('defaultSort: mở bảng đã sắp, tiêu đề có aria-sort và dấu ↓', () => {
  const out = grid({ rows: ROWS, columns: COLS, sortable: true, defaultSort: { key: 'tien', dir: 'desc' } });
  assert.match(out, /aria-sort="descending"[^>]*>(?:(?!<\/th>).)*Số tiền ↓/);
  assert.ok(out.indexOf('>A2<') < out.indexOf('>A1<') && out.indexOf('>A1<') < out.indexOf('>A10<'));
});

test('chế độ máy chủ: sortable không thêm nút sắp máy khách, defaultSort bị bỏ qua', () => {
  const server = { sort: [], onSort: () => {}, filters: {}, onFilter: () => {} };
  const out = grid({ rows: ROWS, columns: COLS, sortable: true, defaultSort: { key: 'tien', dir: 'desc' }, server });
  assert.doesNotMatch(out, /aria-sort/);
  assert.doesNotMatch(out, /Bấm để sắp: tăng/);
});

test('chỗ cắm khi trống: empty thay chữ; không có thì vẫn emptyText', () => {
  const pic = h('figure', { className: 'trong' }, 'Chưa có phiếu');
  assert.match(grid({ rows: [], columns: COLS, empty: pic, emptyText: 'x' }), /<td[^>]*class="bz-grid-empty"><figure class="trong">Chưa có phiếu<\/figure><\/td>/);
  assert.match(grid({ rows: [], columns: COLS, emptyText: 'Không có dữ liệu' }), /class="bz-grid-empty">Không có dữ liệu</);
});

test('xuất bảng gọn: dòng tổng ghi "Cộng" như trên màn; bảng thường "Tổng cộng"; footerLabel vẫn thắng', () => {
  const base = { columns: COLS, prefs: M.EMPTY_PREFS, view: ROWS.map((r, i) => ({ r, i })), dataRows: ROWS, words: M.GRID_WORDS_VI };
  const last = (s) => s.rows[s.rows.length - 1][0];
  assert.equal(last(M.exportSheet({ ...base, slim: true })), 'Cộng');
  assert.equal(last(M.exportSheet(base)), 'Tổng cộng');
  assert.equal(last(M.exportSheet({ ...base, slim: true, footerLabel: 'Cộng phát sinh' })), 'Cộng phát sinh');
  assert.equal(M.exportSheet(base).rows[M.exportSheet(base).rows.length - 1][2], 550);
});

test('vừa chiều cao: không tràn thì lấy hết chỗ còn lại, không nhỏ hơn min', () => {
  assert.deepEqual(M.fitGridHeight({ bottom: 900, top: 200, after: 60, min: 240, shrink: 0, overflow: 0, wrapHeight: 500 }), { height: 640, shrink: 0 });
  assert.deepEqual(M.fitGridHeight({ bottom: 400, top: 200, after: 60, min: 240, shrink: 0, overflow: 0, wrapHeight: 240 }), { height: 240, shrink: 0 });
});

test('vừa chiều cao không giật: khung tràn thì thu đúng phần tràn, nhớ lại; các lượt sau đứng yên', () => {
  // Khung có 30px đệm ngoài mà phép đo không thấy: cao 640 ⇒ tràn 30.
  const hidden = 30; const frame = (h) => Math.max(0, h + hidden - 640);
  let shrink = 0; let height = 640; const seen = [];
  for (let i = 0; i < 6; i++) {
    const r = M.fitGridHeight({ bottom: 900, top: 200, after: 60, min: 240, shrink, overflow: frame(height), wrapHeight: height });
    shrink = r.shrink; height = r.height; seen.push(height);
  }
  assert.deepEqual(seen, [610, 610, 610, 610, 610, 610]);
  // Không nhớ phần đã thu (cách cũ) thì cao / thấp xen kẽ:
  let old = 640; const swing = [];
  for (let i = 0; i < 4; i++) { const tran = frame(old); old = tran > 0 ? old - tran : 640; swing.push(old); }
  assert.deepEqual(swing, [610, 640, 610, 640]);
});
