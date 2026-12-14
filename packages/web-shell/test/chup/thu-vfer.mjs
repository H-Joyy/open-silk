// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 06:59 PM Johnny Chu - Chu Hoàng Anh] VFER-001…008 (#699–#706) — thử TƯƠNG TÁC THẬT (Edge headless): tiêu điểm, phím, hộp lồng nhau, sửa dòng, chọn phạm vi, xem nhanh.
//   Không thuộc `pnpm test` (cần Edge); không có Edge ⇒ SKIP (không phải PASS).
//
//   pnpm --filter @bizcity/web-shell build && node packages/web-shell/test/chup/thu-vfer.mjs
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.resolve(here, '../..');
const edge = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
if (!existsSync(edge)) { console.log('SKIP: không có Edge — chưa thử tương tác'); process.exit(0); }

const PAGE = `<!doctype html><meta charset="utf-8">
<script src="/umd/react.js"></script><script src="/umd/react-dom.js"></script>
<script type="importmap">{"imports":{"react":"/shim/react.js","react/jsx-runtime":"/shim/jsx.js"}}</script>
<div id="app"></div><pre id="kq"></pre>
<script type="module">
import { DialogHost, DialogStyles, confirmDialog, promptDialog } from '/dist/dialog-host.js';
import { RowActionMenu } from '/dist/list-actions.js';
import { LineGrid } from '/dist/line-grid.js';
import { ScopeSelector } from '/dist/scope-selector.js';
import { QuickView, SplitPane } from '/dist/quick-view.js';
import { DocumentTabs, ValidationSummary } from '/dist/document-kit.js';
import { Modal } from '/dist/form-kit.js';
const h = React.createElement;
const log = []; const out = [];
const ok = (name, cond, got) => out.push({ name, kq: cond ? 'PASS' : 'FAIL', got: String(JSON.stringify(got)).slice(0, 120) });
const wait = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const $ = (s) => document.querySelector(s); const $$ = (s) => [...document.querySelectorAll(s)];
const click = async (el) => { el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); el.click(); await wait(); };
const key = async (k, o = {}) => { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...o })); await wait(); };
const type = async (el, v) => { el.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); await wait(); };
const NODES = [
  { id: 'r', code: 'VPT', name: 'Văn phòng', parentId: null, kind: 'branch', active: true },
  { id: 'a', code: 'HN', name: 'Hà Nội', parentId: 'r', kind: 'branch', active: true },
  { id: 'b', code: 'HCM', name: 'Sài Gòn', parentId: 'r', kind: 'branch', active: true },
];
const adapter = { loadTree: async () => NODES, loadWarehouses: async () => [{ id: 'k1', code: 'K1', name: 'Kho 1', parentId: 'a', kind: 'warehouse', active: true }] };
let lines = [{ k: '1', name: 'Đường', qty: 1 }]; let applied = null; let closedModal = 0; let seq = 1; let setId;
function App() {
  const [ls, setLs] = React.useState(lines); lines = ls;
  const [id, setActive] = React.useState(null); setId = setActive;
  const [modal, setModal] = React.useState(false);
  const [tab, setTab] = React.useState('a');
  return h('div', null, h(DialogStyles), h(DialogHost),
    h('button', { id: 'trigger' }, 'mở'),
    h('button', { id: 'open-modal', onClick: () => setModal(true) }, 'modal'),
    modal && h(Modal, { title: 'Phiếu', onClose: () => { closedModal++; setModal(false); } }, h('input', { id: 'in-modal' })),
    h(RowActionMenu, { row: 'PM1', actions: [{ id: 'view', label: 'Xem', run: (r) => log.push('view ' + r) }, { id: 'edit', label: 'Sửa', disabledWhen: () => true, run() {} }, { id: 'del', label: 'Huỷ', variant: 'danger', run: (r) => log.push('del ' + r) }] }),
    h('div', { id: 'grid' }, h(LineGrid, { lines: ls, onChange: setLs, rowKey: (l) => l.k, newLine: () => ({ k: String(++seq), name: '', qty: 0 }), columns: [{ key: 'name', header: 'Hàng', type: 'text' }, { key: 'qty', header: 'SL', type: 'qty' }] })),
    h(ScopeSelector, { adapter, value: { branchIds: [], warehouseIds: [], includeInactive: false }, onChange: (v) => { applied = v; } }),
    h('div', { style: { height: '300px' } }, h(SplitPane, { storageKey: 'thu', initial: 60 }, [h('div', { key: 1 }, 'trên'), h(QuickView, { key: 2, id, load: async (x) => { await wait(x === 'A' ? 250 : 20); return 'phiếu ' + x; }, render: (d) => h('p', { id: 'qv' }, d), debounce: 0 })])),
    h(ValidationSummary, { errors: { vat: 'sai' }, onShowTab: setTab }),
    h(DocumentTabs, { value: tab, onChange: setTab, tabs: [{ id: 'a', label: 'Hàng', content: h('input', { id: 'keep' }) }, { id: 'b', label: 'Thuế', content: h('input', { name: 'vat' }) }] }));
}
localStorage.clear();
ReactDOM.createRoot(document.getElementById('app')).render(h(App));
try {
  await wait(200);
  $('#trigger').focus();
  let answer; confirmDialog({ title: 'Huỷ phiếu?', danger: true }).then((v) => { answer = v; }); await wait();
  ok('hộp nguy hiểm nhận tiêu điểm ở tiêu đề', document.activeElement.hasAttribute('data-dialog-title'), document.activeElement.tagName);
  await key('Escape');
  ok('Esc không đóng xác nhận nguy hiểm', !!$('[role="alertdialog"]') && answer === undefined, answer);
  await click($$('[role="alertdialog"] button')[0]);
  ok('Huỷ ⇒ false, tiêu điểm trả về nút đã mở', answer === false && document.activeElement.id === 'trigger', [answer, document.activeElement.id]);
  await click($('#open-modal')); $('#in-modal').focus();
  let text; promptDialog({ title: 'Lý do', label: 'Lý do', required: true }).then((v) => { text = v; }); await wait();
  ok('prompt đưa con trỏ vào ô nhập', document.activeElement.closest('.bz-dlg-layer') !== null && document.activeElement.tagName === 'INPUT', document.activeElement.tagName);
  await key('Escape');
  ok('Esc đóng hộp trên, Modal phía sau còn nguyên', text === null && closedModal === 0 && !!$('.bz-modal'), [text, closedModal]);
  await click($('.bz-modal-x'));

  await click($('.bz-rowmenu-btn'));
  ok('menu dòng: tiêu điểm mục đầu', document.activeElement.textContent === 'Xem', document.activeElement.textContent);
  await key('ArrowDown');
  ok('mũi tên xuống bỏ qua mục khoá', document.activeElement.textContent === 'Huỷ', document.activeElement.textContent);
  await click(document.activeElement);
  ok('mục danger hỏi trước khi chạy', !!$('[role="alertdialog"]') && log.length === 0, log);
  await click($$('[role="alertdialog"] button')[1]);
  ok('đồng ý ⇒ chạy đúng một lần', log.join() === 'del PM1', log);

  const name = $('#grid input[aria-label="Hàng dòng 1"]'); name.focus();
  await type(name, 'Đường cát'); await key('Escape');
  ok('lưới: Esc trả ô về giá trị cũ', lines[0].name === 'Đường' && name.value === 'Đường', [lines[0].name, name.value]);
  const qty = $('#grid input[aria-label="SL dòng 1"]'); qty.focus();
  await type(qty, '7'); await key('Escape'); await wait();
  ok('lưới: Esc trả cả ô số', lines[0].qty === 1 && qty.value.trim() === '1', [lines[0].qty, qty.value]);
  name.focus(); await key('Tab');
  ok('lưới: Tab sang ô số', document.activeElement === qty, document.activeElement.getAttribute('aria-label'));
  await key('Tab'); await wait(150);
  ok('lưới: Tab ở ô cuối thêm dòng và vào ô đầu dòng mới', lines.length === 2 && document.activeElement.getAttribute('aria-label') === 'Hàng dòng 2', [lines.length, document.activeElement.getAttribute('aria-label')]);
  await click($('#grid button[aria-label="Xoá dòng 1"]'));
  ok('lưới: xoá dòng 1 giữ dòng còn lại', lines.length === 1 && lines[0].k === '2', lines);

  const trigger = $('.bz-scope-sel > button'); trigger.focus(); await click(trigger); await wait(150);
  const item = (code) => $$('[role="treeitem"]').find((r) => r.querySelector('code').textContent === code);
  await click(item('HN'));
  ok('phạm vi: chọn một con ⇒ cha mixed', item('VPT').getAttribute('aria-checked') === 'mixed', item('VPT').getAttribute('aria-checked'));
  item('HN').focus(); await key('Escape');
  ok('phạm vi: Esc bỏ nháp, không áp dụng, tiêu điểm về nút', applied === null && !$('[role="tree"]') && document.activeElement === trigger, applied);
  await click(trigger); await wait(150);
  item('VPT').focus(); await key(' '); await click($('[data-act="apply"]'));
  ok('phạm vi: phím cách ở gốc ⇒ áp dụng đủ 3 chi nhánh', applied && applied.branchIds.length === 3, applied);

  setId('A'); await wait(30); setId('B'); await wait(400);
  ok('xem nhanh: đổi dòng nhanh không hiện dữ liệu dòng cũ', $('#qv')?.textContent === 'phiếu B', $('#qv')?.textContent);
  const sep = $('[role="separator"]'); sep.focus(); await key('ArrowDown');
  ok('khung chia: phím đổi cỡ và nhớ theo máy', sep.getAttribute('aria-valuenow') === '64' && localStorage.getItem('bizcity.split.thu') === '64', sep.getAttribute('aria-valuenow'));

  $('#keep').value = 'giữ';
  await click($('[data-jump="vat"]')); await wait(100);
  ok('tóm tắt lỗi mở đúng thẻ và đưa con trỏ vào ô', document.activeElement.getAttribute('name') === 'vat', document.activeElement.outerHTML);
  ok('đổi thẻ không mất dữ liệu', $('#keep').value === 'giữ', $('#keep').value);
} catch (e) { out.push({ name: 'lỗi kịch bản', kq: 'FAIL', got: String(e && e.stack || e).slice(0, 300) }); }
document.getElementById('kq').textContent = 'KQ' + JSON.stringify(out) + 'KQ';
</script>`;

const files = {
  '/': ['text/html', () => PAGE],
  '/umd/react.js': ['text/javascript', () => readFileSync(path.join(pkg, 'node_modules/react/umd/react.development.js'))],
  '/umd/react-dom.js': ['text/javascript', () => readFileSync(path.join(pkg, 'node_modules/react-dom/umd/react-dom.development.js'))],
  '/shim/react.js': ['text/javascript', () => 'const R = window.React; export default R; export const { createElement, createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback, useId, useReducer, useSyncExternalStore, Fragment, isValidElement, Children, cloneElement, memo, forwardRef } = R;'],
  '/shim/jsx.js': ['text/javascript', () => 'const R = window.React; export const Fragment = R.Fragment; export function jsx(t, p, k) { return R.createElement(t, k === undefined ? p : { ...p, key: k }); } export const jsxs = jsx;'],
};
const server = createServer((req, res) => {
  const u = req.url.split('?')[0];
  if (u.startsWith('/dist/')) {
    const f = path.join(pkg, u);
    if (!f.startsWith(path.join(pkg, 'dist')) || !existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(readFileSync(f));
  }
  const x = files[u];
  if (!x) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': `${x[0]}; charset=utf-8` }); res.end(x[1]());
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const tmp = mkdtempSync(path.join(tmpdir(), 'vfer-'));
const dom = await new Promise((resolve) => {
  const p = spawn(edge, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${tmp}`, '--virtual-time-budget=30000', '--dump-dom', `http://127.0.0.1:${port}/`]);
  let s = ''; p.stdout.on('data', (d) => { s += d; }); p.on('close', () => resolve(s));
});
server.close();
const m = /KQ(\[.*\])KQ/s.exec(dom);
if (!m) { console.log('FAIL: không đọc được kết quả từ trình duyệt'); if (process.env.DEBUG) console.log(dom.slice(0, 3000)); process.exit(1); }
const kq = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
console.table(kq);
const fail = kq.filter((x) => x.kq !== 'PASS').length;
console.log(fail ? `FAIL: ${fail}/${kq.length}` : `PASS: ${kq.length}/${kq.length} tương tác trong Edge headless`);
process.exitCode = fail ? 1 : 0;
