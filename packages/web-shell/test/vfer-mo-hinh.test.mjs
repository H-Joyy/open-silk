// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 06:59 PM Johnny Chu - Chu Hoàng Anh] VFER-001…008 (#699–#706) — vector cho các phần thuần: máy trạng thái hộp thoại, thao tác, xem nhanh, dòng, phạm vi, tổng, bộ vẽ ô, tệp
import { test } from 'node:test';
import assert from 'node:assert/strict';

const D = await import('../dist/dialog-model.js');
const A = await import('../dist/list-actions-model.js');
const Q = await import('../dist/quick-view.js');
const L = await import('../dist/line-grid-model.js');
const S = await import('../dist/scope-model.js');
const G = await import('../dist/grid-model.js');
const K = await import('../dist/cell-kinds.js');
const Doc = await import('../dist/document-kit.js');

const run = (events, s = D.DIALOG_CLOSED) => events.reduce(D.dialogNext, s);

test('hộp thoại: nạp → sẵn sàng ⇄ bẩn → gửi → xong; gửi hai lần là một; lỗi giữ dữ liệu; xung đột là trạng thái riêng', () => {
  assert.equal(run([{ type: 'open', load: true }]).phase, 'loading');
  const dirty = run([{ type: 'open', load: true }, { type: 'loaded' }, { type: 'edit' }]);
  assert.deepEqual(dirty, { phase: 'dirty', dirty: true });
  const sending = run([{ type: 'submit' }], dirty);
  assert.equal(D.dialogNext(sending, { type: 'submit' }), sending, 'gửi đúp không đổi gì');
  assert.equal(D.dialogNext(sending, { type: 'edit' }), sending, 'đang gửi không sửa được');
  assert.deepEqual(run([{ type: 'saved' }], sending), { phase: 'success', dirty: false });
  assert.deepEqual(run([{ type: 'failed', error: { code: 'VALIDATION_ERROR' } }], sending), { phase: 'error', dirty: true });
  const conflict = run([{ type: 'failed', error: { status: 409 } }], sending);
  assert.deepEqual(conflict, { phase: 'conflict', dirty: true });
  assert.equal(D.dialogNext(conflict, { type: 'submit' }), conflict, 'xung đột: không ghi đè');
  assert.equal(run([{ type: 'reload' }], conflict).phase, 'loading');
  assert.ok(D.isConflictError({ code: 'CONFLICT' }) && !D.isConflictError(null) && !D.isConflictError(new Error('x')));
});

test('đóng: bẩn thì hỏi; Esc / nền không đóng form bẩn hay xác nhận nguy hiểm; đang gửi không đóng', () => {
  const clean = { phase: 'ready', dirty: false }; const dirty = { phase: 'dirty', dirty: true };
  assert.equal(D.closeDecision(clean, 'escape'), 'close');
  assert.equal(D.closeDecision(dirty, 'button'), 'ask');
  assert.equal(D.closeDecision(dirty, 'escape'), 'block');
  assert.equal(D.closeDecision(dirty, 'backdrop'), 'block');
  assert.equal(D.closeDecision(clean, 'escape', { destructive: true }), 'block');
  assert.equal(D.closeDecision({ phase: 'submitting', dirty: true }, 'button'), 'block');
  assert.deepEqual([D.trapIndex(2, 3, false), D.trapIndex(0, 3, true), D.trapIndex(-1, 3, false), D.trapIndex(0, 0, false)], [0, 2, 0, -1]);
});

test('thao tác: quyền ẩn hoặc khoá kèm lý do; danger luôn hỏi; nhóm cố định; báo lỗi từng dòng; bàn phím bỏ qua mục khoá', () => {
  const defs = [
    { id: 'del', label: 'Huỷ', variant: 'danger', run() {} },
    { id: 'hidden', label: 'Ẩn', permission: 'x:y', run() {} },
    { id: 'kept', label: 'Khoá', permission: 'x:y', keepWhenDenied: true, run() {} },
    { id: 'blocked', label: 'Sửa', disabledWhen: (r) => r.posted, disabledReason: 'Đã ghi sổ', run() {} },
    { id: 'new', label: 'Thêm', variant: 'primary', run() {} },
    { id: 'help', label: 'Trợ giúp', group: 'utility', visibleWhen: () => true, run() {} },
  ];
  const r = A.resolveActions(defs, { posted: true }, { can: () => false, denied: 'Chưa có quyền' });
  assert.deepEqual(r.map((a) => [a.def.id, a.disabled, a.reason]), [['del', false, undefined], ['kept', true, 'Chưa có quyền'], ['blocked', true, 'Đã ghi sổ'], ['new', false, undefined], ['help', false, undefined]]);
  assert.deepEqual(A.groupActions(r).map((g) => g.group), ['primary', 'secondary', 'utility']);
  assert.equal(A.confirmOf(defs[0], {}, { title: 'Chắc chưa?' }).danger, true);
  assert.equal(A.confirmOf(defs[4], {}, { title: 'x' }), null);
  assert.equal(A.actionFromMeta({ id: 'a.b', label: 'B', risk: 'high' }, () => {}).variant, 'danger');
  assert.deepEqual(A.bulkReport([{ id: '1', ok: true }, { id: '2', ok: false, message: 'kỳ khoá' }]), { done: 1, failed: [{ id: '2', ok: false, message: 'kỳ khoá' }], keep: ['2'] });
  const off = [false, true, false];
  assert.deepEqual([A.menuMove('ArrowDown', 0, off), A.menuMove('ArrowUp', 0, off), A.menuMove('End', 0, off), A.menuMove('a', 0, off)], [2, 2, 2, 0]);
});

test('xem nhanh: không chớp dữ liệu dòng cũ; khung chia kẹp giới hạn, phím đổi cỡ, nhớ theo máy', () => {
  const held = { id: 'A', data: 1, loading: false };
  assert.equal(Q.quickViewFor(held, 'A'), held);
  assert.deepEqual(Q.quickViewFor(held, 'B'), { id: 'B', loading: true });
  assert.deepEqual(Q.quickViewFor(held, 'B', 2), { id: 'B', data: 2, loading: false });
  assert.deepEqual(Q.quickViewFor(held, null), { id: null, loading: false });
  assert.equal(Q.splitKey('ArrowDown', 60, { vertical: true }), 64);
  assert.equal(Q.splitKey('ArrowLeft', 60, { shift: true }), 50);
  assert.equal(Q.splitKey('ArrowLeft', 60, { vertical: true }), null);
  assert.equal(Q.splitKey('End', 60, {}), 85);
  const m = new Map(); const store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  Q.saveSplit(store, 'po', 45);
  assert.equal(Q.loadSplit(store, 'po', { initial: 60 }), 45);
  assert.equal(Q.loadSplit(store, 'khac', { initial: 60 }), 60);
});

test('dòng chứng từ: đường phím, lỗi vào đúng ô, xoá giữ nguyên dòng còn lại', () => {
  const at = (row, col) => ({ row, col });
  assert.deepEqual(L.nextCell({ key: 'Tab', shift: false }, at(0, 2), { rows: 2, cols: 3 }), at(1, 0));
  assert.deepEqual(L.nextCell({ key: 'Tab', shift: false }, at(1, 2), { rows: 2, cols: 3 }), 'new-row');
  assert.deepEqual(L.nextCell({ key: 'Enter', shift: false }, at(1, 1), { rows: 2, cols: 3 }), 'new-row');
  assert.deepEqual(L.nextCell({ key: 'Enter', shift: true }, at(1, 1), { rows: 2, cols: 3 }), at(0, 1));
  assert.equal(L.nextCell({ key: 'Tab', shift: true }, at(0, 0), { rows: 2, cols: 3 }), null, 'đi lùi ra khỏi lưới');
  assert.equal(L.cellError({ 'lines[3].qty': 'âm' }, 'lines', 3, 'qty'), 'âm');
  assert.equal(L.cellError({ 'lines.3.qty': 'âm' }, 'lines', 3, 'qty'), 'âm');
  assert.equal(L.cellError({ 'lines[3].qty': 'âm' }, 'lines', 2, 'qty'), undefined);
  const lines = [{ k: 'a' }, { k: 'b' }, { k: 'c' }];
  const left = L.removeLine(lines, 1);
  assert.ok(left[0] === lines[0] && left[1] === lines[2]);
  assert.deepEqual(L.duplicateKeys([{ k: '1' }, { k: '1' }], (l) => l.k), ['1']);
});

const NODES = [
  { id: 'r', code: 'VPT', name: 'Văn phòng', parentId: null, kind: 'branch', active: true },
  { id: 'n', code: 'MB', name: 'Miền Bắc', parentId: 'r', kind: 'branch', active: true },
  { id: 'h', code: 'HN', name: 'Hà Nội', parentId: 'n', kind: 'branch', active: true },
  { id: 'p', code: 'HP', name: 'Hải Phòng', parentId: 'n', kind: 'branch', active: true },
  { id: 'c', code: 'CU', name: 'Cửa hàng cũ', parentId: 'r', kind: 'branch', active: false },
];

test('phạm vi: ba trạng thái lan cha ⇔ con; tìm không đổi lựa chọn; chỉ đang dùng không làm rơi mục đã chọn', () => {
  const tree = S.buildScopeTree(NODES);
  const hn = S.toggleNode(tree, new Set(), 'h', false);
  assert.deepEqual([S.checkState(tree, hn, 'h', false), S.checkState(tree, hn, 'n', false), S.checkState(tree, hn, 'r', false)], ['on', 'mixed', 'mixed']);
  const north = S.toggleNode(tree, hn, 'p', false);
  assert.ok(north.has('n') && north.has('r'), 'đủ con đang dùng ⇒ cha được chọn');
  assert.deepEqual([...S.toggleNode(tree, north, 'n', false)], []);
  const all = S.toggleNode(tree, new Set(), 'r', false);
  assert.ok(!all.has('c'), 'mục ngừng dùng không bị chọn lây');
  const withOld = new Set([...all, 'c']);
  assert.ok(S.toggleNode(tree, withOld, 'h', false).has('c'), 'bỏ một nhánh không làm rơi mục đã chọn đang ẩn');
  const rows = S.visibleRows(tree, { expanded: new Set(), query: 'ha noi', includeInactive: false });
  assert.deepEqual(rows.map((x) => [x.node.id, x.level]), [['r', 1], ['n', 2], ['h', 3]], 'giữ đường tới gốc');
  assert.deepEqual(S.visibleRows(tree, { expanded: new Set(), includeInactive: false }).map((x) => x.node.id), ['r']);
  // chọn "đang hiện" khi đang tìm = nút khớp, không lấy cả nút cha trên đường
  const hits = rows.filter((r) => S.matchesQuery(r.node, 'ha noi')).map((r) => r.node.id);
  assert.deepEqual([...S.selectAll(tree, new Set(), hits, { includeInactive: false })], ['h']);
  assert.deepEqual([...S.selectAll(tree, north, ['h'], { includeInactive: false, on: false })].sort(), ['p']);
  assert.deepEqual(S.scopeSummary(tree, { branchIds: [...all], warehouseIds: [], includeInactive: false }), { all: true, root: 'VPT', branches: 4, warehouses: 0 });
  const loop = S.buildScopeTree([{ ...NODES[0], id: 'x', parentId: 'y' }, { ...NODES[0], id: 'y', parentId: 'x' }]);
  assert.deepEqual(S.subtreeIds(loop, 'x').sort(), ['x', 'y'], 'vòng lặp không treo');
});

test('bộ vẽ ô: cùng một chữ cho ô, lọc và xuất; loại lạ rơi về chữ', () => {
  const status = { key: 'st', header: 'TT', kind: 'status', kindOptions: { map: { posted: { label: 'Đã ghi sổ', tone: 'success' } } } };
  const row = { st: 'posted', pct: 12.5, ref: 'PM01', name: 'Hoa Mai', flag: false, odd: 'x' };
  assert.equal(G.cellText(status, row), 'Đã ghi sổ');
  assert.equal(G.textOf(status, row), 'Đã ghi sổ');
  const cols = [status, { key: 'pct', header: '%', kind: 'percent' }, { key: 'ref', header: 'Số', kind: 'ref', kindOptions: { name: (r) => r.name } }, { key: 'flag', header: 'F', kind: 'bool' }, { key: 'odd', header: 'O', kind: 'chua-dang-ky' }];
  const sheet = G.exportSheet({ columns: cols, prefs: G.EMPTY_PREFS, view: [{ r: row, i: 0 }], dataRows: [row], today: '2026-12-14' });
  assert.deepEqual(sheet.rows[1], ['Đã ghi sổ', 12.5, 'PM01 · Hoa Mai', 'Không', 'x']);
  K.registerCellKind('tax-code', { text: (c) => `MST ${c.value}` });
  assert.equal(G.cellText({ key: 'odd', header: 'O', kind: 'tax-code' }, row), 'MST x');
});

test('tổng có phạm vi và giới hạn tệp đính kèm', () => {
  const list = [{ key: 'tien', op: 'sum', value: 9, scope: 'filtered' }];
  assert.equal(G.aggregateOf(list, 'tien', 'filtered').value, 9);
  assert.equal(G.aggregateOf(list, 'tien', 'selected'), undefined);
  const f = { name: 'A.XLSX', size: 10, type: 'application/vnd.ms-excel' };
  assert.equal(Doc.fileProblem(f, { maxBytes: 5 }), 'size');
  assert.equal(Doc.fileProblem(f, { accept: ['.xlsx'] }), null);
  assert.equal(Doc.fileProblem({ name: 'a.png', size: 1, type: 'image/png' }, { accept: ['image/*'] }), null);
  assert.equal(Doc.fileProblem(f, { accept: ['application/pdf'] }), 'type');
});
