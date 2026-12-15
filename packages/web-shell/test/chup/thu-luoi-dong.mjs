// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 11:51 PM Johnny Chu - Chu Hoàng Anh] VFER-009…012 (#708…#711) — thử TƯƠNG TÁC THẬT (Edge headless): phím đi dòng, ô tìm giữ tiêu điểm, cây, mở chi tiết, gộp ô ở màn rộng / hẹp.
//   Không thuộc `pnpm test` (cần Edge); không có Edge ⇒ SKIP (không phải PASS).
//
//   pnpm --filter @bizcity/web-shell build && node packages/web-shell/test/chup/thu-luoi-dong.mjs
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
import { DataGrid, DataGridStyles } from '/dist/data-grid.js';
const h = React.createElement;
const log = []; const out = [];
const ok = (name, cond, got) => out.push({ name, kq: cond ? 'PASS' : 'FAIL', got: String(JSON.stringify(got)).slice(0, 120) });
const wait = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const $ = (s) => document.querySelector(s); const $$ = (s) => [...document.querySelectorAll(s)];
const click = async (el) => { el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); el.click(); await wait(); };
const key = async (k) => { const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }); document.activeElement.dispatchEvent(e); await wait(); return e; };
const activeRow = (root) => $(root + ' tr.bz-active td')?.textContent.replace(/[▸▾]/g, '') ?? null;
const PICK = Array.from({ length: 60 }, (_, i) => ({ id: 'm' + (i + 1), ten: 'Hàng ' + (i + 1) }));
const TREE = [{ id: 'a', p: null }, { id: 'a1', p: 'a' }, { id: 'a11', p: 'a1' }, { id: 'b', p: null }];
const rows = () => $$('#tree tbody tr.bz-grid-row td:first-child').map((t) => t.textContent.replace(/[▸▾]/g, ''));
let setPick;
function App() {
  const nav = React.useRef(null);
  const [pick, sp] = React.useState(PICK); setPick = sp;
  return h('div', null, h(DataGridStyles),
    h('input', { id: 'q', onKeyDown: (e) => nav.current?.(e) }),
    h('div', { id: 'pick' }, h(DataGrid, { rows: pick, columns: [{ key: 'ten', header: 'Tên' }], rowKey: (r) => r.id, maxHeight: '200px', navRef: nav, onRowActivate: (r) => log.push(r.id) })),
    h('div', { id: 'tree' }, h(DataGrid, { rows: TREE, columns: [{ key: 'id', header: 'Mã' }], rowKey: (r) => r.id, tree: { parentKey: (r) => r.p } })),
    h('div', { id: 'detail' }, h(DataGrid, { rows: [{ k: '1', n: 'một' }], columns: [{ key: 'n', header: 'Tên' }], rowKey: (r) => r.k, onRowClick: () => log.push('row'), renderDetail: () => 'vì sao' })),
    h('div', { id: 'merge' }, h(DataGrid, { rows: [{ ct: 'P1', ch: 'x' }, { ct: 'P1', ch: 'y' }], columns: [{ key: 'ct', header: 'CT', mergeSame: true }, { key: 'ch', header: 'CH' }], rowKey: (r) => r.ch })));
}
localStorage.clear();
ReactDOM.createRoot(document.getElementById('app')).render(h(App));
try {
  await wait(200);
  $('#q').focus();
  await key('ArrowDown'); await key('ArrowDown');
  ok('ô tìm giữ tiêu điểm, mũi tên đi dòng', document.activeElement.id === 'q' && activeRow('#pick') === 'Hàng 2', [document.activeElement.id, activeRow('#pick')]);
  const home = await key('Home');
  ok('ô tìm giữ phím Home cho con trỏ chữ', !home.defaultPrevented && activeRow('#pick') === 'Hàng 2', activeRow('#pick'));
  await key('Enter');
  ok('Enter chọn dòng đang đứng', log.join() === 'm2', log);
  for (let i = 0; i < 4; i++) await key('PageDown');
  const wrap = $('#pick .bz-grid-wrap'); const row = $('#pick tr.bz-active').getBoundingClientRect(); const box = wrap.getBoundingClientRect();
  ok('dòng đang chọn được cuộn vào khung', wrap.scrollTop > 0 && row.top >= box.top && row.bottom <= box.bottom + 1, [wrap.scrollTop, Math.round(row.top - box.top), Math.round(box.bottom - row.bottom)]);
  setPick(PICK.slice(0, 3)); await wait(120);
  ok('dòng đang đứng bị lọc mất ⇒ bỏ chọn', activeRow('#pick') === null, activeRow('#pick'));
  setPick(PICK); await wait(120);
  ok('dòng quay lại không tự nhảy về', activeRow('#pick') === null, activeRow('#pick'));

  const table = $('#tree table'); table.focus();
  await key('ArrowDown'); await key('ArrowRight');
  ok('cây: → mở nút', rows().join() === 'a,a1,b', rows());
  await key('ArrowRight'); await key('ArrowRight'); await key('ArrowRight');
  ok('cây: → vào con, mở tiếp, xuống cháu', rows().join() === 'a,a1,a11,b' && activeRow('#tree') === 'a11', [rows(), activeRow('#tree')]);
  ok('cây: tiêu điểm giữ ở bảng, aria-activedescendant trỏ dòng đang đứng', document.activeElement === table && $('#tree tr.bz-active').id === table.getAttribute('aria-activedescendant'), table.getAttribute('aria-activedescendant'));
  await key('ArrowLeft'); await key('ArrowLeft');
  ok('cây: ← về cha rồi đóng', rows().join() === 'a,a1,b' && activeRow('#tree') === 'a1', [rows(), activeRow('#tree')]);

  log.length = 0;
  const tg = $('#detail .bz-grid-toggle'); tg.focus(); await click(tg);
  ok('chi tiết: mở, không kích hoạt bấm dòng, tiêu điểm ở lại nút', $('#detail .bz-grid-detail')?.textContent === 'vì sao' && log.length === 0 && document.activeElement === $('#detail .bz-grid-toggle'), [log, document.activeElement.className]);

  const cells = $$('#merge td[data-col="ct"]');
  ok('gộp ô: một ô cao hai dòng, ô bị che không chiếm chỗ', cells[0].rowSpan === 2 && getComputedStyle(cells[1]).display === 'none' && cells[0].getBoundingClientRect().height > 1.5 * $('#merge td[data-col="ch"]').getBoundingClientRect().height, [cells[0].rowSpan, getComputedStyle(cells[1]).display]);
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
const tmp = mkdtempSync(path.join(tmpdir(), 'luoi-'));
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
