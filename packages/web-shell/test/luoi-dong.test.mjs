// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 11:51 PM Johnny Chu - Chu Hoàng Anh] VFER-009…012 (#708…#711) — mô hình thuần + vẽ máy chủ: chi tiết dòng, cây, gộp ô, chọn dòng bằng phím
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const R = await import('../dist/grid-rows-model.js');
const M = await import('../dist/grid-merge.js');
const G = await import('../dist/data-grid.js');
const GM = await import('../dist/grid-model.js');
const html = (el) => renderToStaticMarkup(el).replace(/<!-- -->/g, '');

const TREE = [
  { id: 'a', p: null, n: 'A' }, { id: 'a1', p: 'a', n: 'A1' }, { id: 'a11', p: 'a1', n: 'A11' }, { id: 'a111', p: 'a11', n: 'A111' },
  { id: 'b', p: null, n: 'B' }, { id: 'a2', p: 'a', n: 'A2' },
];
const key = (r) => r.id;
const shape = R.treeShape(TREE, key, { parentKey: (r) => r.p });
const keys = TREE.map(key);
const order = (x = {}) => R.treeOrder(shape.parent, { keys, expanded: new Set(), ...x });
const ids = (list) => list.map((i) => TREE[typeof i === 'number' ? i : i.i].id);

test('#709: cây đóng sẵn, chỉ vẽ dòng dưới nút đang mở; thứ tự vào giữ nguyên trong từng cấp', () => {
  assert.deepEqual(ids(order().shown), ['a', 'b']);
  assert.deepEqual(ids(order({ expanded: new Set(['a']) }).shown), ['a', 'a1', 'a2', 'b']);
  assert.deepEqual(ids(order({ expanded: new Set(['a', 'a1', 'a11']) }).shown), ['a', 'a1', 'a11', 'a111', 'a2', 'b']);
  assert.deepEqual(ids(order().all), ['a', 'a1', 'a11', 'a111', 'a2', 'b'], 'mọi dòng, kể cả đang đóng');
  assert.deepEqual(order({ expanded: new Set(['a', 'a1', 'a11']) }).shown.map((n) => n.depth), [0, 1, 2, 3, 1, 0]);
});

test('#709: lọc giữ đường tới dòng khớp và mở sẵn; vòng cha không làm mất dòng; getChildren cho cùng kết quả', () => {
  assert.deepEqual(ids(order({ matched: new Set([3]) }).shown), ['a', 'a1', 'a11', 'a111']);
  const loop = R.treeShape([{ id: 'x', p: 'y' }, { id: 'y', p: 'x' }], key, { parentKey: (r) => r.p });
  assert.equal(R.treeOrder(loop.parent, { keys: ['x', 'y'], expanded: new Set() }).all.length, 2);
  const kids = { a: ['a1'], a1: [] };
  const byChildren = R.treeShape([{ id: 'a' }], key, { getChildren: (r) => (kids[r.id] ?? []).map((id) => ({ id })) });
  assert.deepEqual(byChildren.rows.map(key), ['a', 'a1']);
  assert.deepEqual(byChildren.parent, [-1, 0]);
});

test('#711: phím đi dòng — chưa chọn thì xuống là dòng đầu; chặn ở hai đầu; PageDown', () => {
  const k = ['1', '2', '3', '4', '5'];
  assert.equal(R.moveActive(k, null, 'ArrowDown'), '1');
  assert.equal(R.moveActive(k, null, 'ArrowUp'), '1');
  assert.equal(R.moveActive(k, '5', 'ArrowDown'), '5');
  assert.equal(R.moveActive(k, '1', 'PageDown', 3), '4');
  assert.equal(R.moveActive(k, '3', 'End'), '5');
  assert.equal(R.moveActive(k, '3', 'Tab'), undefined);
  assert.equal(R.moveActive([], null, 'ArrowDown'), null);
});

test('#709: ← / → trên cây — mở, vào con, đóng, về cha', () => {
  const closed = order().shown;
  assert.deepEqual(R.treeKey(closed, 'a', 'ArrowRight'), { toggle: 'a' });
  assert.deepEqual(R.treeKey(closed, 'b', 'ArrowRight'), {});
  const open = order({ expanded: new Set(['a']) }).shown;
  assert.deepEqual(R.treeKey(open, 'a', 'ArrowRight'), { move: 'a1' });
  assert.deepEqual(R.treeKey(open, 'a', 'ArrowLeft'), { toggle: 'a' });
  assert.deepEqual(R.treeKey(open, 'a2', 'ArrowLeft'), { move: 'a' });
});

const COLS = [{ key: 'ct', header: 'Chương trình', mergeSame: true }, { key: 'ch', header: 'Cửa hàng' }, { key: 'tien', header: 'Tiền', type: 'money', sum: true }];
const ROWS = [{ ct: 'P1', ch: 'x', tien: 1 }, { ct: 'P1', ch: 'y', tien: 2 }, { ct: 'P2', ch: 'z', tien: 3 }, { ct: '', ch: 'u', tien: 4 }, { ct: '', ch: 'v', tien: 5 }];
const rk = (r) => r.ch;

test('#710: gộp dòng liền nhau cùng giá trị; ô trống không gộp; dòng rỗng và điểm cắt ngắt đoạn gộp', () => {
  const span = (items, cut) => M.mergeSpans(COLS, items, GM.valueOf, cut).get('ct');
  assert.deepEqual(span(ROWS), [2, 0, 1, 1, 1]);
  assert.deepEqual(span([ROWS[0], null, ROWS[1]]), [1, 1, 1]);
  assert.deepEqual(span(ROWS, (i) => i === 0), [1, 1, 1, 1, 1]);
});

test('#710: tính lại theo thứ tự đang hiện; tệp xuất gộp đúng ô và không lặp giá trị', () => {
  const view = [2, 0, 1].map((i) => ({ r: ROWS[i], i }));
  const s = GM.exportSheet({ columns: COLS, prefs: { widths: {}, hidden: [] }, view, dataRows: view.map((v) => v.r), today: '2026-12-15' });
  assert.deepEqual(s.rows.slice(1, 4).map((r) => r[0]), ['P2', 'P1', '']);
  assert.deepEqual(s.merges, [[2, 0, 3, 0]]);
});

const grid = (x) => html(h(G.DataGrid, { rows: ROWS, columns: COLS, rowKey: rk, ...x }));

test('#710: trên bảng — rowSpan ở ô đầu, ô bị che ẩn (hiện lại ở giao diện điện thoại)', () => {
  const out = grid({});
  assert.match(out, /<td data-col="ct" rowspan="2" class="bz-grid-span"/i);
  assert.match(out, /<td data-col="ct" class="bz-grid-merged"/);
  assert.match(G.DATA_GRID_CSS, /td\.bz-grid-merged\{display:none\}[\s\S]*td\.bz-grid-merged\{display:block\}/);
});

test('#710: dòng cuối bảng gộp ngang', () => {
  const out = grid({ bottomRows: [{ key: 'ss', label: 'Theo sổ', spans: { ct: 2 }, cells: { tien: '15' } }] });
  assert.match(out, /<td colspan="2">Theo sổ<\/td><td class="bz-num">15<\/td>/i);
});

test('#708: chi tiết đóng sẵn, mở theo khoá; không vào tổng và tệp xuất; dòng không có chi tiết không có nút', () => {
  const shut = grid({ renderDetail: (r) => `vì sao ${r.ch}` });
  assert.doesNotMatch(shut, /vì sao/);
  assert.equal(shut.match(/class="bz-grid-toggle" aria-expanded="false"/g).length, 5);
  assert.match(shut, /<td data-col="ch"[^>]*><button type="button" class="bz-grid-toggle"/, 'nút ở cột không gộp');
  const open = grid({ renderDetail: (r) => `vì sao ${r.ch}`, expandedKeys: ['x'], hasDetail: (r) => r.ch !== 'y' });
  assert.match(open, /<tr id="[^"]+-d" class="bz-grid-detail"><td colspan="3">vì sao x<\/td><\/tr>/i);
  assert.equal(open.match(/<button type="button" class="bz-grid-toggle"/g).length, 4);
  assert.match(open, /aria-expanded="true" aria-controls="[^"]+-d"/);
  assert.doesNotMatch(open, /rowspan/i, 'chi tiết đang mở ngắt đoạn gộp');
  const ref = { current: null };
  let sheet;
  grid({ renderDetail: () => 'CHI-TIET', expandedKeys: ['x'], exportRef: ref, onExport: (s) => { sheet = s; } });
  ref.current();
  assert.equal(sheet.rows.length, 1 + 5 + 1);
  assert.doesNotMatch(JSON.stringify(sheet.rows), /CHI-TIET/);
});

test('#709 + #711: cây là treegrid có cấp; bảng không khai gì thì giữ nguyên như cũ', () => {
  const out = html(h(G.DataGrid, { rows: TREE, columns: [{ key: 'n', header: 'Tên' }], rowKey: key, tree: { parentKey: (r) => r.p, expandedKeys: ['a'] } }));
  assert.match(out, /role="treegrid" tabindex="0"/i);
  assert.match(out, /aria-level="2"/);
  assert.match(out, /aria-label="Mở \/ đóng nhánh"/);
  assert.match(out, /Mở hết/);
  const plain = grid({});
  assert.doesNotMatch(plain, /role="(tree)?grid"|tabindex="0"|bz-grid-toggle/i);
});
