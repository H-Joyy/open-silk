// @bizcity-layer U web-shell
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-18 03:17 PM Võ Hoàng] PHASE-008 SUC-01d — mũi tên dòng nhóm bọc trong span.bz-grid-caret (aria-hidden) để app thay icon bằng CSS; không đổi hình mặc định (đóng góp)
// [2026-12-14 11:51 PM Johnny Chu - Chu Hoàng Anh] VFER-009…012 (#708…#711) — phần "dòng nào hiện, đi thế nào, vẽ ra sao" của DataGrid: tách khỏi data-grid.tsx
import { useEffect, useId, useMemo, type KeyboardEvent, type ReactElement, type ReactNode, type CSSProperties } from 'react';
import { useT } from './i18n.js';
import { type FormatOptions } from './format.js';
import {
  applyView, EMPTY_GRID_STATE, groupRows, isActive, valueOf,
  type Column, type DisplayRow, type GridState, type GridWords, type RowKind, type ViewRow,
} from './grid-model.js';
import { mergeSpans } from './grid-merge.js';
import { treeOrder, treeShape, type TreeNode, type TreeOptions } from './grid-rows-model.js';
import { DataRow, useExpanded, useRowNav } from './grid-rows.js';

const cx = (...a: (string | false | null | undefined)[]): string | undefined => a.filter(Boolean).join(' ') || undefined;
type Shown<T> = DisplayRow<T> & { node?: TreeNode };
type KeyLike = { key: string; preventDefault(): void };

/**
 * The grid props that decide which rows exist, how they move and how each one is drawn.
 * @bizcity-role CTR UIX
 */
export interface GridRowProps<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T, index: number) => string;
  rowKind?: (row: T) => RowKind;
  rowClassName?: (row: T) => string;
  groupLabel?: (row: T) => ReactNode;
  format?: FormatOptions;
  server?: unknown;
  selection?: { ids: string[]; onChange: (ids: string[]) => void; label: (id: string) => string };
  onRowClick?: (row: T) => void;
  onRowDoubleClick?: (row: T) => void;
  onSelect?: (row: T | null) => void;
  renderDetail?: (row: T) => ReactNode;
  hasDetail?: (row: T) => boolean;
  expandedKeys?: readonly string[];
  onExpandedChange?: (keys: string[]) => void;
  tree?: TreeOptions<T>;
  activeKey?: string | null;
  onActiveChange?: (key: string | null) => void;
  onRowActivate?: (row: T) => void;
  navRef?: { current: ((e: KeyLike) => boolean) | null };
}

const kindIn = <T,>(p: GridRowProps<T>, r: T): RowKind => p.rowKind?.(r) ?? 'data';

/**
 * Filtered rows in the order they are drawn: a tree (parents before children) or groups.
 * @bizcity-role UIX
 */
export function useGridView<T>(p: GridRowProps<T>, o: { state: GridState; closed: ReadonlySet<string>; words: GridWords }) {
  const { state, closed, words } = o;
  const tree = p.tree; const fmt = p.format; const server = !!p.server;
  const shape = useMemo(() => (tree ? treeShape(p.rows, p.rowKey, tree) : null), [p.rows, p.rowKey, tree]);
  const rows = shape?.rows ?? p.rows;
  const exp = useExpanded(tree ? tree.expandedKeys : p.expandedKeys, tree ? tree.onExpandedChange : p.onExpandedChange);
  const found = useMemo(() => applyView(rows, p.columns, server ? EMPTY_GRID_STATE : state, p.rowKind, words, fmt),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, p.columns, state, words, fmt, server]);
  // cây: thứ tự theo cha / con, lọc giữ tổ tiên của dòng khớp. Không cây: nhóm như trước.
  const order = useMemo(() => shape && treeOrder(shape.parent, { keys: rows.map((r, i) => p.rowKey(r, i)), expanded: exp.keys, matched: !server && isActive(state) ? new Set(found.view.map((v) => v.i)) : null }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shape, found.view, exp.keys]);
  const ordered: ViewRow<T>[] = useMemo(() => (order ? order.all.map((i) => ({ r: rows[i]!, i })) : found.view), [order, rows, found.view]);
  const display: Shown<T>[] = useMemo(() => (order ? order.shown.map((node) => ({ kind: 'r' as const, r: rows[node.i]!, i: node.i, level: node.depth, node }))
    : groupRows(found.view, p.columns, state.groups, closed, state.sort, words, fmt)), [order, rows, found.view, p.columns, state.groups, closed, state.sort, words, fmt]);
  // gộp ô và dòng chi tiết làm chiều cao không đều: bảng phải vẽ đủ dòng
  const uneven = p.columns.some((c) => c.mergeSame) || !!(p.renderDetail && exp.keys.size);
  const expandAll = () => exp.set(rows.map((r, i) => p.rowKey(r, i)));
  return { ...found, rows, ordered, display, exp, nodes: order?.shown, uneven, expandAll };
}

type View<T> = ReturnType<typeof useGridView<T>>;

const wantsNav = <T,>(p: GridRowProps<T>): boolean => [p.tree, p.onRowActivate, p.onActiveChange, p.navRef].some(Boolean) || p.activeKey !== undefined;

/** Data rows that can be active, by key, with their position among the drawn rows. */
function dataRowsByKey<T>(p: GridRowProps<T>, display: Shown<T>[]): Map<string, { r: T; at: number }> {
  return new Map(display.flatMap((d, at) => (d.kind === 'r' && kindIn(p, d.r) === 'data' ? [[p.rowKey(d.r, d.i), { r: d.r, at }] as const] : [])));
}

/**
 * Keyboard navigation of the grid: the active row, scrolling it into view and the attributes of the table.
 * @bizcity-role UIX
 */
export function useGridNav<T>(p: GridRowProps<T>, v: View<T>, o: { onSelected: (key: string) => void; wrap: { current: HTMLDivElement | null }; rowHeight: number }) {
  const uid = useId();
  const on = wantsNav(p);
  const found = dataRowsByKey(p, v.display);
  const activate = (k: string) => { const hit = found.get(k); if (!hit) return; o.onSelected(k); p.onSelect?.(hit.r); (p.onRowActivate ?? p.onRowClick)?.(hit.r); };
  const nav = useRowNav({ enabled: on, keys: [...found.keys()], activeKey: p.activeKey, onActiveChange: p.onActiveChange, onActivate: activate, nodes: v.nodes, toggleNode: v.exp.toggle });
  if (p.navRef) p.navRef.current = (e) => nav.handle(e, true);
  const rowId = (at: number) => `${uid}r${at}`;
  const at = nav.active === null ? undefined : found.get(nav.active)?.at;
  useEffect(() => {
    if (at === undefined) return;
    const cell = document.getElementById(rowId(at))?.querySelector('td');
    if (cell) cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    else if (o.wrap.current) o.wrap.current.scrollTop = at * o.rowHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav.active]);
  const table = on ? {
    role: p.tree ? 'treegrid' : 'grid', tabIndex: 0, 'aria-activedescendant': at === undefined ? undefined : rowId(at),
    onKeyDown: (e: KeyboardEvent<HTMLTableElement>) => { if (e.target === e.currentTarget) nav.handle(e); },
  } : {};
  return { on, active: nav.active, setActive: nav.setActive, rowId, table };
}

/**
 * What `GridRows` needs besides the grid props.
 * @bizcity-role CTR UIX
 */
export interface GridRowsProps<T> {
  p: GridRowProps<T>;
  view: View<T>;
  nav: ReturnType<typeof useGridNav<T>>;
  cols: Column<T>[];
  /** First and one-past-last drawn row (virtual scrolling). */ from: number;
  to: number;
  columnCount: number;
  selected: string | null;
  setSelected: (key: string) => void;
  toggleGroup: (key: string) => void;
  words: GridWords;
  /** The grid's own number format (row counts). */ count: (n: number) => string;
  tdClass: (c: Column<T>) => string | undefined;
  tdStyle: (c: Column<T>) => CSSProperties | undefined;
}

const openDetail = <T,>(x: GridRowsProps<T>, d: Shown<T>): boolean =>
  d.kind === 'r' && !x.p.tree && !!x.p.renderDetail && (x.p.hasDetail?.(d.r) ?? true) && x.view.exp.keys.has(x.p.rowKey(d.r, d.i));

/** Row spans of the merged columns over every drawn row. */
function spansOf<T>(x: GridRowsProps<T>): Map<string, number[]> {
  const items = x.view.display.map((d) => (d.kind === 'r' && kindIn(x.p, d.r) === 'data' ? d.r : null));
  return mergeSpans(x.cols, items, valueOf, (i) => openDetail(x, x.view.display[i]!));
}

function GroupRow<T>({ x, d }: { x: GridRowsProps<T>; d: Extract<DisplayRow<T>, { kind: 'g' }> }): ReactElement {
  return <tr className="bz-grid-grouprow" aria-expanded={d.open} onClick={() => x.toggleGroup(d.key)}>
    <td colSpan={x.columnCount} style={{ paddingLeft: `calc(var(--space-2) + ${d.level} * var(--space-5))` }}><span className="bz-grid-caret" aria-hidden="true">{d.open ? '▾' : '▸'}</span> <b>{d.title}:</b> {d.value} <span className="bz-grid-muted">({x.count(d.count)})</span></td></tr>;
}

function rowClass<T>(x: GridRowsProps<T>, r: T, key: string, kind: RowKind): string | undefined {
  return cx('bz-grid-row', x.p.onRowClick && kind === 'data' && 'bz-click', kind === 'group' && 'bz-grid-grouped', kind === 'subtotal' && 'bz-strong',
    x.selected === key && 'bz-selected', x.nav.active === key && 'bz-active', x.p.rowClassName?.(r));
}

function pickRow<T>(x: GridRowsProps<T>, r: T, key: string, kind: RowKind): void {
  const data = kind === 'data';
  x.setSelected(key);
  if (x.nav.on && data) x.nav.setActive(key);
  x.p.onSelect?.(data ? r : null);
  if (data) x.p.onRowClick?.(r);
}

function detailOf<T>(x: GridRowsProps<T>, d: Shown<T> & { kind: 'r' }, key: string) {
  const render = x.p.renderDetail;
  if (!render || x.p.tree) return undefined;
  const has = kindIn(x.p, d.r) === 'data' && (x.p.hasDetail?.(d.r) ?? true);
  return { open: x.view.exp.keys.has(key), has, render };
}

/**
 * The drawn rows of the grid body: group headers and data rows.
 * @bizcity-role UIX
 */
export function GridRows<T>(x: GridRowsProps<T>): ReactElement {
  const spans = spansOf(x);
  return <>{x.view.display.slice(x.from, x.to).map((d, pos) => {
    if (d.kind === 'g') return <GroupRow key={`g${d.key}`} x={x} d={d} />;
    const k = x.p.rowKey(d.r, d.i);
    const kind = kindIn(x.p, d.r);
    const at = x.from + pos;
    return <DataRow key={k} r={d.r} rowKey={k} id={x.nav.rowId(at)} kind={kind} cols={x.cols} className={rowClass(x, d.r, k, kind)} selected={x.selected === k}
      span={(col) => spans.get(col)?.[at] ?? 1} node={d.node} detail={detailOf(x, d, k)} selection={x.p.selection} columnCount={x.columnCount} groupLabel={x.p.groupLabel}
      words={x.words} format={x.p.format} tdClass={x.tdClass} tdStyle={x.tdStyle} onToggle={() => x.view.exp.toggle(k)} onPick={() => pickRow(x, d.r, k, kind)}
      onDouble={() => { if (kind === 'data') x.p.onRowDoubleClick?.(d.r); }} />;
  })}</>;
}
