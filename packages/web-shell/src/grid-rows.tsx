// @bizcity-layer U web-shell
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 11:51 PM Johnny Chu - Chu Hoàng Anh] VFER-009…012 (#708…#711) — dòng dữ liệu của DataGrid tách ra tệp riêng: chi tiết mở tại chỗ, cây, gộp ô dọc, chọn dòng bằng phím
import { useEffect, useMemo, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { useT } from './i18n.js';
import { type FormatOptions } from './format.js';
import { cellKind } from './cell-kinds.js';
import { cellText, headerTitle, isBlankMark, kindContext, valueOf, type Column, type GridWords, type RowKind } from './grid-model.js';
import { alignClass, isBlankNode, Money } from './grid-footer.js';
import { moveActive, treeKey, type TreeNode } from './grid-rows-model.js';

const cx = (...a: (string | false | null | undefined)[]): string | undefined => a.filter(Boolean).join(' ') || undefined;
type CellOptions = { words: GridWords; format?: FormatOptions };

/** Cell content: the column's own `render`, else its registered kind, else the type's default. */
function bodyCell<T>(c: Column<T>, r: T, o: CellOptions): ReactNode {
  if (c.render) { const x = c.render(r); return isBlankNode(x) ? null : x; }
  return cellKind(c.kind) ? kindCell(c, r, o) : typedCell(c, r, o);
}
function kindCell<T>(c: Column<T>, r: T, o: CellOptions): ReactNode {
  const k = cellKind(c.kind)!; const x = kindContext(c, r, o);
  return k.render ? k.render(x) : k.text(x);
}
function typedCell<T>(c: Column<T>, r: T, o: CellOptions): ReactNode {
  const v = valueOf(c, r);
  if (isBlankMark(v)) return '';
  if (c.type === 'money') return <Money value={Number(v ?? 0)} blankZero={!c.showZero} bold={typeof c.bold === 'function' ? c.bold(r) : c.bold} format={o.format} />;
  if (c.type === 'check') return <input type="checkbox" className="bz-grid-check" checked={Boolean(v)} readOnly tabIndex={-1} aria-label={v ? o.words.yes : o.words.no} />;
  return cellText(c, r, o.format);
}

/**
 * Open rows, kept by the screen (`value`) or by the grid.
 * @bizcity-role UIX
 */
export function useExpanded(value?: readonly string[], onChange?: (keys: string[]) => void): { keys: ReadonlySet<string>; toggle: (key: string) => void; set: (keys: string[]) => void } {
  const [own, setOwn] = useState<readonly string[]>([]);
  const list = value ?? own;
  const keys = useMemo(() => new Set(list), [list]);
  const set = (next: string[]) => { if (value === undefined) setOwn(next); onChange?.(next); };
  return { keys, set, toggle: (k) => set(keys.has(k) ? list.filter((x) => x !== k) : [...list, k]) };
}

/**
 * What keyboard row navigation needs from the grid.
 * @bizcity-role CTR UIX
 */
export interface RowNavInput {
  enabled: boolean;
  /** Keys of the data rows, in the order shown. */ keys: string[];
  activeKey?: string | null;
  onActiveChange?: (key: string | null) => void;
  onActivate: (key: string) => void;
  nodes?: readonly TreeNode[];
  toggleNode: (key: string) => void;
}
type NavEvent = { key: string; preventDefault(): void };

/** The key pressed, turned into "open or close this node" and / or "move to this row"; `undefined` when the grid has no use for it. */
function navStep(i: RowNavInput, active: string | null, key: string, outside: boolean): { toggle?: string; move?: string | null } | undefined {
  const side = !outside && i.nodes ? treeKey(i.nodes, active, key) : undefined;
  if (side) return side;
  if (outside && (key === 'Home' || key === 'End')) return undefined;
  const next = moveActive(i.keys, active, key);
  return next === undefined ? undefined : { move: next };
}

/**
 * Keyboard row navigation. `handle(e, outside)` returns true when it used the key; from an outside input only the vertical keys and Enter are taken.
 * @bizcity-role UIX
 */
export function useRowNav(i: RowNavInput): { active: string | null; setActive: (key: string | null) => void; handle: (e: NavEvent, outside?: boolean) => boolean } {
  const [own, setOwn] = useState<string | null>(null);
  const controlled = i.activeKey !== undefined;
  const raw = controlled ? i.activeKey! : own;
  const gone = i.enabled && raw !== null && !i.keys.includes(raw);
  const active = i.enabled && !gone ? raw : null;
  const setActive = (k: string | null) => { if (!controlled) setOwn(k); i.onActiveChange?.(k); };
  // the active row left the list: start again, so it does not jump back when the row returns
  useEffect(() => { if (gone) setActive(null); });
  const handle = (e: NavEvent, outside = false): boolean => {
    if (!i.enabled) return false;
    if (e.key === 'Enter') { if (active === null) return false; e.preventDefault(); i.onActivate(active); return true; }
    const step = navStep(i, active, e.key, outside);
    if (!step) return false;
    e.preventDefault();
    if (step.toggle) i.toggleNode(step.toggle);
    if (step.move !== undefined) setActive(step.move);
    return true;
  };
  return { active, setActive, handle };
}

/**
 * What one data row of the grid needs.
 * @bizcity-role CTR UIX
 */
export interface DataRowProps<T> {
  r: T;
  rowKey: string;
  id: string;
  kind: RowKind;
  cols: Column<T>[];
  className?: string;
  selected: boolean;
  /** Row span of a column at this row; 0 = covered by the cell above. */ span: (key: string) => number;
  node?: TreeNode;
  detail?: { open: boolean; has: boolean; render: (row: T) => ReactNode };
  selection?: { ids: string[]; onChange: (ids: string[]) => void; label: (id: string) => string };
  columnCount: number;
  groupLabel?: (row: T) => ReactNode;
  words: GridWords;
  format?: FormatOptions;
  tdClass: (c: Column<T>) => string | undefined;
  tdStyle: (c: Column<T>) => CSSProperties | undefined;
  onPick: () => void;
  onDouble: () => void;
  onToggle: () => void;
}

/** Open / close button in the lead cell, for a tree node or a row with details; a blank of the same width otherwise, so text lines up. */
function Toggle<T>({ p }: { p: DataRowProps<T> }): ReactElement {
  const { t } = useT();
  const s = toggleState(p);
  if (!s) return <span className="bz-grid-toggle" />;
  return <button type="button" className="bz-grid-toggle" aria-expanded={s.open} aria-controls={s.controls} aria-label={t(s.label)}
    onClick={(e) => { e.stopPropagation(); p.onToggle(); }} onDoubleClick={(e) => e.stopPropagation()}>{s.open ? '▾' : '▸'}</button>;
}

/** What the toggle of a row shows, or `null` when there is nothing to open. */
function toggleState<T>({ node, detail, id }: DataRowProps<T>) {
  if (node) return node.hasChildren ? { open: node.open, controls: undefined, label: 'grid.toggle_node' as const } : null;
  if (!detail?.has) return null;
  return { open: detail.open, controls: detail.open ? `${id}-d` : undefined, label: 'grid.toggle_detail' as const };
}

const indented = (style: CSSProperties | undefined, node: TreeNode | undefined): CSSProperties | undefined =>
  (node ? { ...style, paddingLeft: `calc(var(--space-2) + ${node.depth} * var(--space-5))` } : style);

function cellClass<T>(p: DataRowProps<T>, c: Column<T>, n: number): string | undefined {
  const bold = typeof c.bold === 'function' ? c.bold(p.r) : c.bold;
  // a covered cell stays in the DOM, hidden on a table and shown again on the one-card-per-row phone layout
  return cx(p.tdClass(c), alignClass(cellKind(c.kind)?.align, c.type), bold && 'bz-strong', n === 0 && 'bz-grid-merged', n > 1 && 'bz-grid-span');
}

function Cell<T>({ p, c, leads }: { p: DataRowProps<T>; c: Column<T>; leads: boolean }): ReactElement {
  const n = p.span(c.key);
  const lead = leads && !!(p.node || p.detail);
  return <td data-col={c.key} rowSpan={n > 1 ? n : undefined} className={cellClass(p, c, n)} style={indented(p.tdStyle(c), lead ? p.node : undefined)} data-l={headerTitle(c)}>
    {lead ? <Toggle p={p} /> : null}{bodyCell(c, p.r, { words: p.words, format: p.format })}</td>;
}

function TickCell<T>({ p }: { p: DataRowProps<T> }): ReactElement | null {
  const sel = p.selection;
  if (!sel) return null;
  return <td className="bz-grid-sel"><input type="checkbox" aria-label={sel.label(p.rowKey)} checked={sel.ids.includes(p.rowKey)} onClick={(e) => e.stopPropagation()}
    onChange={(e) => sel.onChange(e.target.checked ? [...sel.ids, p.rowKey] : sel.ids.filter((x) => x !== p.rowKey))} /></td>;
}

// nút mở nằm ở cột đầu KHÔNG gộp ô: ô gộp bị che thì nút trong đó mất theo
const leadKeyOf = <T,>(cols: Column<T>[]): string | undefined => (cols.find((c) => !c.mergeSame) ?? cols[0])?.key;

/** Level and open state of a tree row, for assistive technology. */
const treeAria = (node?: TreeNode) => (node ? { 'aria-level': node.depth + 1, 'aria-expanded': node.hasChildren ? node.open : undefined } : {});

function DetailRow<T>({ p }: { p: DataRowProps<T> }): ReactElement | null {
  const d = p.detail;
  if (!d?.open || !d.has) return null;
  return <tr id={`${p.id}-d`} className="bz-grid-detail"><td colSpan={p.columnCount}>{d.render(p.r)}</td></tr>;
}

function Cells<T>({ p }: { p: DataRowProps<T> }): ReactElement {
  if (p.kind === 'group' && p.groupLabel) return <td colSpan={p.cols.length}>{p.groupLabel(p.r)}</td>;
  const lead = leadKeyOf(p.cols);
  return <>{p.cols.map((c) => <Cell key={c.key} p={p} c={c} leads={c.key === lead} />)}</>;
}

/**
 * One data row of `DataGrid`, with its detail row when open.
 * @bizcity-role UIX
 */
export function DataRow<T>(p: DataRowProps<T>): ReactElement {
  return <>
    <tr id={p.id} className={p.className} aria-selected={p.selected || undefined} {...treeAria(p.node)} onClick={p.onPick} onDoubleClick={p.onDouble}>
      <TickCell p={p} />
      <Cells p={p} />
    </tr>
    <DetailRow p={p} />
  </>;
}
