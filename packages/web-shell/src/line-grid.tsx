// @bizcity-layer U web-shell
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 06:59 PM Johnny Chu - Chu Hoàng Anh] VFER-005 (#704) — LineGrid: sửa tại chỗ, thêm / bớt dòng, Enter / Tab / Esc, lỗi theo ô từ error.fields, chỉ đọc; giá trị tính do app đưa vào
import { useEffect, useRef, useState, type FocusEvent as ReactFocusEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactElement, type ReactNode } from 'react';
import { useT } from './i18n.js';
import { styleEl } from './style-el.js';
import { money, num, qty, type FormatOptions } from './format.js';
import { NumInput } from './form-kit.js';
import { Btn } from './ui-kit.js';
import { cellError, cellPath, nextCell, patchLine, removeLine, rowError } from './line-grid-model.js';

export { cellError, cellPath, duplicateKeys, nextCell, patchLine, removeLine, rowError, type CellMove } from './line-grid-model.js';

/**
 * Editor of a column. `custom` renders the app's own control (item or account picker) through `edit`; no `type` and no `edit` means a computed, read-only cell.
 * @bizcity-role CTR UIX
 */
export type LineCellType = 'text' | 'number' | 'money' | 'qty' | 'check' | 'custom' | 'computed';

/**
 * Arguments of a custom editor.
 * @bizcity-role CTR UIX
 */
export interface LineEditArgs<L> { line: L; index: number; value: unknown; set: (patch: Partial<L>) => void; inputProps: { 'aria-label': string; 'data-field': string; 'aria-invalid'?: true } }

/**
 * One column of the line grid.
 * @bizcity-role CTR UIX
 */
export interface LineColumn<L> {
  key: string & keyof L | string;
  header: string;
  type?: LineCellType;
  /** Value shown by computed cells; defaults to `line[key]`. */ value?: (line: L, index: number) => unknown;
  edit?: (a: LineEditArgs<L>) => ReactNode;
  readOnly?: boolean | ((line: L) => boolean);
  width?: number;
  decimals?: number;
  /** Footer content, computed by the app's domain layer. */ footer?: ReactNode;
}

/**
 * Props of `LineGrid`.
 * @bizcity-role CTR UIX
 */
export interface LineGridProps<L> {
  lines: L[];
  columns: LineColumn<L>[];
  /** Stable identity of a line — never its index. */ rowKey: (line: L) => string;
  onChange: (lines: L[]) => void;
  /** Creates an empty line (with a new key). Without it lines cannot be added. */ newLine?: () => L;
  canRemove?: boolean;
  /** `error.fields` of the last save; paths look like `lines[3].qty`. */ errors?: Record<string, string>;
  name?: string;
  readOnly?: boolean;
  format?: FormatOptions;
  label?: string;
}

const NUMERIC: ReadonlySet<LineCellType | undefined> = new Set(['number', 'money', 'qty']);
const isNum = (t?: LineCellType) => NUMERIC.has(t);

/** Text of a read-only cell. */
function shown<L>(c: LineColumn<L>, v: unknown, f?: FormatOptions): ReactNode {
  if (v === null || v === undefined || v === '') return '';
  if (c.type === 'money') return money(Number(v), f);
  if (c.type === 'qty') return qty(Number(v), f);
  if (c.type === 'check') return v ? '✓' : '';
  return typeof v === 'number' || c.type === 'number' ? num(Number(v), f) : String(v);
}

const hasEditor = <L,>(c: LineColumn<L>): boolean => !!c.edit || (!!c.type && c.type !== 'computed');
const lockedFor = <L,>(c: LineColumn<L>, l: L): boolean => (typeof c.readOnly === 'function' ? c.readOnly(l) : !!c.readOnly);
const valueIn = <L,>(c: LineColumn<L>, l: L, row: number): unknown => (c.value ? c.value(l, row) : (l as Record<string, unknown>)[String(c.key)]);

interface CellInput<L> { c: LineColumn<L>; line: L; row: number; value: unknown; set: (patch: Partial<L>) => void; inputProps: LineEditArgs<L>['inputProps']; format?: FormatOptions }

/** The control of an editable cell. */
function Editor<L>({ c, line, row, value, set, inputProps, format }: CellInput<L>): ReactElement {
  const setOne = (v: unknown) => set({ [String(c.key)]: v } as Partial<L>);
  if (c.edit) return <>{c.edit({ line, index: row, value, set, inputProps })}</>;
  if (c.type === 'check') return <input type="checkbox" checked={!!value} onChange={(e) => setOne(e.target.checked)} {...inputProps} />;
  if (isNum(c.type)) return <NumInput value={(value ?? null) as number | null} onChange={setOne} decimals={c.decimals ?? (c.type === 'money' ? 2 : 4)} blankZero={false} format={format} {...inputProps} />;
  return <input className="bz-lines-input" value={String(value ?? '')} onChange={(e) => setOne(e.target.value)} autoComplete="off" {...inputProps} />;
}

/** What every row needs from the grid. */
interface Ctx<L> {
  p: LineGridProps<L>; name: string; editable: boolean; rowWord: (row: number) => string;
  onKey: (e: ReactKeyboardEvent, row: number, key: string) => void; remember: (row: number, key: string, value: unknown) => void;
}

function Cell<L>({ c, line, row, ctx }: { c: LineColumn<L>; line: L; row: number; ctx: Ctx<L> }): ReactElement {
  const key = String(c.key);
  const value = valueIn(c, line, row);
  const err = cellError(ctx.p.errors, ctx.name, row, key);
  const canEdit = ctx.editable && hasEditor(c) && !lockedFor(c, line);
  const field = cellPath(ctx.name, row, key);
  const inputProps = { 'aria-label': `${c.header} ${ctx.rowWord(row)}`, 'data-field': field, ...(err ? { 'aria-invalid': true as const } : {}) };
  const set = (patch: Partial<L>) => ctx.p.onChange(patchLine(ctx.p.lines, row, patch));
  const focus = (e: ReactFocusEvent<HTMLTableCellElement>) => {
    if (canEdit && !e.currentTarget.contains(e.relatedTarget as Node | null)) ctx.remember(row, key, (line as Record<string, unknown>)[key]);
  };
  const className = [isNum(c.type) ? 'bz-lines-num' : '', err ? 'bz-lines-bad' : ''].join(' ').trim() || undefined;
  return <td data-cell={`${row}:${key}`} data-l={c.header} className={className} onFocus={focus} onKeyDown={canEdit ? (e) => ctx.onKey(e, row, key) : undefined}>
    {canEdit ? <Editor c={c} line={line} row={row} value={value} set={set} inputProps={inputProps} format={ctx.p.format} />
      : <span data-field={field}>{shown(c, value, ctx.p.format)}</span>}
    {err && <span className="bz-lines-err" role="alert">{err}</span>}
  </td>;
}

function Line<L>({ line, row, ctx, removable }: { line: L; row: number; ctx: Ctx<L>; removable: boolean }): ReactElement {
  const { t } = useT();
  const bad = rowError(ctx.p.errors, ctx.name, row);
  return <tr aria-invalid={bad ? true : undefined} title={bad}>
    <th scope="row" className="bz-lines-no">{row + 1}{bad && <span className="bz-lines-err" role="alert">{bad}</span>}</th>
    {ctx.p.columns.map((c) => <Cell key={String(c.key)} c={c} line={line} row={row} ctx={ctx} />)}
    {removable && <td className="bz-lines-act"><button type="button" className="bz-lines-x" aria-label={`${t('lines.remove')} ${row + 1}`} title={t('lines.remove')} onClick={() => ctx.p.onChange(removeLine(ctx.p.lines, row))}>✕</button></td>}
  </tr>;
}

function Head<L>({ columns, removable }: { columns: LineColumn<L>[]; removable: boolean }): ReactElement {
  const { t } = useT();
  return <thead><tr><th scope="col" className="bz-lines-no">#</th>
    {columns.map((c) => <th key={String(c.key)} scope="col" className={isNum(c.type) ? 'bz-lines-num' : undefined} style={c.width ? { width: c.width, minWidth: c.width } : undefined}>{c.header}</th>)}
    {removable && <th scope="col" className="bz-lines-act" aria-label={t('lines.remove')} />}</tr></thead>;
}

function Foot<L>({ columns, removable }: { columns: LineColumn<L>[]; removable: boolean }): ReactElement | null {
  if (!columns.some((c) => c.footer !== undefined)) return null;
  return <tfoot><tr><td className="bz-lines-no" />
    {columns.map((c) => <td key={String(c.key)} data-l={c.footer !== undefined ? c.header : undefined} className={isNum(c.type) ? 'bz-lines-num' : undefined}>{c.footer}</td>)}
    {removable && <td />}</tr></tfoot>;
}

/** Keyboard behaviour: cell to cell, new row past the last cell, Escape gives the cell back its value on entry. */
function useLineKeys<L>(p: LineGridProps<L>, editable: boolean) {
  const root = useRef<HTMLDivElement>(null);
  const [wantRow, setWantRow] = useState<number | null>(null);
  // giá trị lúc ô nhận tiêu điểm: Esc trả lại đúng giá trị đó
  const before = useRef<{ row: number; key: string; value: unknown } | null>(null);
  const cols = p.columns.filter((c) => hasEditor(c) && c.readOnly !== true);
  const focusCell = (row: number, col: number) => {
    const el = root.current?.querySelector<HTMLElement>(`[data-cell="${row}:${String(cols[col]?.key)}"] :is(input,select,textarea,button)`);
    el?.focus(); (el as HTMLInputElement | null)?.select?.();
  };
  useEffect(() => { if (wantRow !== null && p.lines.length > wantRow) { focusCell(wantRow, 0); setWantRow(null); } }); // eslint-disable-line react-hooks/exhaustive-deps
  const canAdd = editable && !!p.newLine;
  const add = () => { if (!p.newLine) return; setWantRow(p.lines.length); p.onChange([...p.lines, p.newLine()]); };
  const revert = (e: ReactKeyboardEvent, row: number, key: string) => {
    const b = before.current;
    if (!b || b.row !== row || b.key !== key || (p.lines[row] as Record<string, unknown>)[key] === b.value) return;
    e.preventDefault(); e.stopPropagation(); // Esc đầu tiên trả ô, không đóng hộp thoại chứa lưới
    p.onChange(patchLine(p.lines, row, { [key]: b.value } as Partial<L>));
    // ô số giữ bản nháp chữ khi đang có tiêu điểm: rời rồi vào lại để hiện đúng giá trị vừa trả
    const el = e.target as HTMLInputElement;
    el.blur(); setTimeout(() => { el.focus(); el.select?.(); }, 0);
  };
  const step = (e: ReactKeyboardEvent, row: number, col: number) => {
    const move = nextCell({ key: e.key, shift: e.shiftKey }, { row, col }, { rows: p.lines.length, cols: cols.length });
    // Tab ở ô cuối mà không thêm được dòng ⇒ để trình duyệt đi tiếp ra ngoài lưới
    if (move === null || (move === 'new-row' && !canAdd)) return;
    e.preventDefault();
    if (move === 'new-row') add(); else focusCell(move.row, move.col);
  };
  const onKey = (e: ReactKeyboardEvent, row: number, key: string) => {
    if (e.defaultPrevented || e.nativeEvent.isComposing) return;
    if (e.key === 'Escape') return revert(e, row, key);
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'TEXTAREA') return;
    const col = cols.findIndex((c) => c.key === key);
    if (col >= 0) step(e, row, col);
  };
  const remember = (row: number, key: string, value: unknown) => { before.current = { row, key, value }; };
  return { root, add, canAdd, onKey, remember };
}

/**
 * Editable document lines. The grid keeps no business state: it shows `lines` and reports the next array through `onChange`.
 * @bizcity-role UIX
 */
export function LineGrid<L>(p: LineGridProps<L>): ReactElement {
  const { t } = useT();
  const editable = !p.readOnly;
  const k = useLineKeys(p, editable);
  const removable = editable && p.canRemove !== false;
  const ctx: Ctx<L> = { p, name: p.name ?? 'lines', editable, rowWord: (row) => t('lines.row', { n: row + 1 }), onKey: k.onKey, remember: k.remember };
  return <div className="bz-lines" ref={k.root}>
    <div className="bz-lines-wrap">
      <table className="bz-lines-table" aria-label={p.label ?? t('lines.label')}>
        <Head columns={p.columns} removable={removable} />
        <tbody>
          {p.lines.length === 0 && <tr><td className="bz-lines-empty" colSpan={p.columns.length + (removable ? 2 : 1)}>{t('lines.empty')}</td></tr>}
          {p.lines.map((line, row) => <Line key={p.rowKey(line)} line={line} row={row} ctx={ctx} removable={removable} />)}
        </tbody>
        <Foot columns={p.columns} removable={removable} />
      </table>
    </div>
    {k.canAdd && <div className="bz-lines-foot"><Btn size="sm" data-act="add-line" onClick={k.add}>+ {t('lines.add')}</Btn></div>}
  </div>;
}

/**
 * CSS of the line grid: sticky header, horizontal scroll, per-cell error.
 * @bizcity-role UIX
 */
export const LINE_GRID_CSS = `
.bz-lines{display:flex;flex-direction:column;gap:var(--space-1);min-width:0}
.bz-lines-wrap{overflow:auto;max-height:60vh;border:1px solid var(--border);border-radius:var(--radius)}
.bz-lines-table{width:100%;min-width:max-content;border-collapse:separate;border-spacing:0;font-size:var(--fs-sm);background:var(--card)}
.bz-lines-table thead th{position:sticky;top:0;z-index:2;padding:var(--space-1) var(--space-2);background:var(--muted);border-bottom:1px solid var(--border);text-align:left;white-space:nowrap}
.bz-lines-table td,.bz-lines-table tbody th{padding:2px var(--space-1);border-bottom:1px solid var(--border);vertical-align:top;text-align:left}
.bz-lines-table tfoot td{padding:var(--space-1) var(--space-2);background:var(--muted);font-weight:700}
.bz-lines-table .bz-lines-num{text-align:right;font-variant-numeric:tabular-nums}
.bz-lines-no{width:36px;color:var(--muted-foreground);font-weight:400}
.bz-lines-act{width:36px;text-align:center}
.bz-lines-input{width:100%;height:var(--control-sm);padding:0 var(--space-2);border:1px solid var(--input);border-radius:var(--radius-sm);background:var(--card);color:var(--foreground);font:inherit}
.bz-lines-table [aria-invalid="true"]{border-color:var(--destructive)}
.bz-lines-bad{background:var(--muted)}
.bz-lines-err{display:block;color:var(--destructive);font-size:var(--fs-xs);white-space:normal}
.bz-lines-empty{padding:var(--space-4);text-align:center;color:var(--muted-foreground)}
.bz-lines-x{border:0;background:none;color:var(--muted-foreground);cursor:pointer;height:var(--control-sm)}
.bz-lines-x:hover{color:var(--destructive)}
@media print{.bz-lines-wrap{max-height:none;overflow:visible}.bz-lines-foot,.bz-lines-act{display:none}}
`;
/**
 * Inject the line-grid CSS once per page.
 * @bizcity-role UIX
 */
export function LineGridStyles(): ReactElement { return styleEl('line-grid', LINE_GRID_CSS); }
