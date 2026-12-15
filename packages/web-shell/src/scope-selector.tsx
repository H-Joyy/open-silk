// @bizcity-layer U web-shell
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 06:59 PM Johnny Chu - Chu Hoàng Anh] VFER-002 (#699) — ScopeSelector: Cây / Danh sách / Kho, tìm giữ cây, chỉ đang dùng, nháp ⇄ Áp dụng; dữ liệu qua adapter của app
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { useT } from './i18n.js';
import { styleEl } from './style-el.js';
import { Btn, ErrorBox, Tabs } from './ui-kit.js';
import { useDialogFocus } from './dialog-host.js';
import { buildScopeTree, checkState, matchesQuery, scopeFromDraft, scopeSummary, selectAll, subtreeIds, toggleNode, visibleRows, type CheckState, type ScopeNode, type ScopeRow, type ScopeTree, type ScopeValue } from './scope-model.js';

export { buildScopeTree, checkState, matchesQuery, scopeFromDraft, scopeSummary, selectAll, subtreeIds, toggleNode, visibleRows, type CheckState, type ScopeNode, type ScopeRow, type ScopeTree, type ScopeValue } from './scope-model.js';

/**
 * How the app supplies the tree. Permission filtering stays on the server.
 * @bizcity-role CTR UIX
 */
export interface ScopeAdapter {
  loadTree: () => Promise<ScopeNode[]>;
  /** Without it there is no Warehouse tab. An empty `branchIds` means every allowed branch. */
  loadWarehouses?: (branchIds: string[]) => Promise<ScopeNode[]>;
}

const ROW_H = 30;
const VIRTUAL_FROM = 300;
const WINDOW = 40;

/**
 * Props of `ScopePanel`.
 * @bizcity-role CTR UIX
 */
// [2026-12-15 03:12 PM Võ Hoàng] PHASE-008 SUC-03 G5 — `allowNone`: Áp dụng khi không tích gì ⇒ `none: true`; không có thì nút Áp dụng khoá (đóng góp)
export interface ScopePanelProps {
  adapter: ScopeAdapter; value: ScopeValue; onApply: (v: ScopeValue) => void; onCancel: () => void; initialNodes?: ScopeNode[];
  /** Applying with nothing ticked commits `{ none: true }`. Without it Apply is disabled while nothing is ticked, so the scope never widens. */
  allowNone?: boolean;
}

const Box = ({ state }: { state: CheckState }) => <span className={`bz-scope-box bz-scope-${state}`} aria-hidden="true">{state === 'on' ? '✓' : state === 'mixed' ? '–' : ''}</span>;

type Tab = 'tree' | 'list' | 'wh';

/** Loads the branch tree once and the warehouses of the drafted branches when their tab is open. */
function useScopeData(adapter: ScopeAdapter, initialNodes: ScopeNode[] | undefined, wantHouses: boolean, branchIds: ReadonlySet<string>) {
  const [nodes, setNodes] = useState<ScopeNode[] | null>(initialNodes ?? null);
  const [houses, setHouses] = useState<ScopeNode[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => rootIds(initialNodes ?? []));
  const loadTree = () => { setError(null); adapter.loadTree().then((n) => { setNodes(n); setExpanded(rootIds(n)); }, setError); };
  useEffect(() => { if (!initialNodes) loadTree(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const branchKey = [...branchIds].sort().join(',');
  useEffect(() => {
    if (!wantHouses || !adapter.loadWarehouses) return;
    let live = true;
    setHouses(null);
    adapter.loadWarehouses([...branchIds]).then((n) => { if (live) setHouses(n); }, (e) => { if (live) setError(e); });
    return () => { live = false; };
  }, [wantHouses, branchKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const tree = useMemo(() => buildScopeTree(nodes ?? []), [nodes]);
  return { nodes, houses, error, expanded, setExpanded, loadTree, tree };
}
const rootIds = (nodes: readonly ScopeNode[]): Set<string> => new Set(nodes.filter((n) => !n.parentId).map((n) => n.id));

/** Flat rows of the warehouse tab. */
const houseRows = (houses: readonly ScopeNode[], query: string, includeInactive: boolean): ScopeRow[] => houses
  .filter((w) => (includeInactive || w.active) && matchesQuery(w, query))
  .map((node) => ({ node, level: 1, hasChildren: false, open: false }));

interface ViewArgs { tab: Tab; tree: ScopeTree; houses: ScopeNode[] | null; expanded: Set<string>; query: string; includeInactive: boolean }

/** Rows of the current tab. The list tab is the same tree, flattened. */
function rowsOf({ tab, tree, houses, expanded, query, includeInactive }: ViewArgs): ScopeRow[] {
  if (tab === 'wh') return houseRows(houses ?? [], query, includeInactive);
  if (tab === 'tree') return visibleRows(tree, { expanded, query, includeInactive });
  return visibleRows(tree, { expanded: new Set(tree.byId.keys()), query, includeInactive }).map((r) => ({ ...r, level: 1, hasChildren: false, open: false }));
}

const flip = (set: ReadonlySet<string>, id: string): Set<string> => { const x = new Set(set); if (x.has(id)) x.delete(id); else x.add(id); return x; };

/** The draft: what is ticked before Apply. */
function useScopeDraft(value: ScopeValue) {
  const [picked, setPicked] = useState<Set<string>>(() => new Set(value.branchIds));
  const [wh, setWh] = useState<Set<string>>(() => new Set(value.warehouseIds));
  const [inactive, setInactive] = useState(value.includeInactive);
  const toggleBranch = (tree: ScopeTree, houses: ScopeNode[] | null, id: string) => {
    const next = toggleNode(tree, picked, id, inactive);
    setPicked(next);
    // bỏ chi nhánh thì bỏ luôn kho đã biết của chi nhánh đó (kho.parentId = chi nhánh)
    const gone = new Set(subtreeIds(tree, id).filter((x) => picked.has(x) && !next.has(x)));
    if (gone.size && houses) setWh((s) => new Set([...s].filter((w) => !gone.has(houses.find((h) => h.id === w)?.parentId ?? ''))));
  };
  const result = (allowNone: boolean): ScopeValue | null => scopeFromDraft([...picked], [...wh], inactive, allowNone);
  return { picked, setPicked, wh, setWh, inactive, setInactive, toggleBranch, result };
}
type Draft = ReturnType<typeof useScopeDraft>;

/** "Select all" / "Clear": while searching they act on the matching rows only, not on the path kept to the root. */
function bulkPick(o: { on: boolean; tab: Tab; tree: ScopeTree; hits: string[]; searching: boolean; d: Draft }): void {
  const { on, tab, tree, hits, searching, d } = o;
  if (tab === 'wh') { d.setWh((s) => (on ? new Set([...s, ...hits]) : new Set(searching ? [...s].filter((x) => !hits.includes(x)) : []))); return; }
  if (!on && !searching) { d.setPicked(new Set()); d.setWh(new Set()); return; }
  const ids = searching ? hits : [...tree.byId.keys()];
  d.setPicked((s) => selectAll(tree, s, ids, { includeInactive: d.inactive, on }));
}

interface TreeArgs { rows: ScopeRow[]; cursor: number; move: (i: number) => void; toggle: (id: string) => void; expand: (id: string, open: boolean) => void }

/** Arrow keys of a tree: right opens or steps in, left closes or goes to the parent. */
function sideKey(key: string, r: ScopeRow, a: TreeArgs): boolean {
  if (key === 'ArrowRight' && r.hasChildren) { if (r.open) a.move(a.cursor + 1); else a.expand(r.node.id, true); return true; }
  if (key !== 'ArrowLeft') return false;
  if (r.open) { a.expand(r.node.id, false); return true; }
  const p = a.rows.findIndex((x) => x.node.id === r.node.parentId);
  if (p >= 0) a.move(p);
  return true;
}

/** Handle one key of the tree; returns true when it was used. */
function treeKey(key: string, a: TreeArgs): boolean {
  const r = a.rows[a.cursor];
  if (!r) return false;
  if (key === ' ' || key === 'Enter') { a.toggle(r.node.id); return true; }
  const to: Record<string, number> = { ArrowDown: a.cursor + 1, ArrowUp: a.cursor - 1, Home: 0, End: a.rows.length - 1 };
  if (!(key in to)) return sideKey(key, r, a);
  a.move(to[key]!);
  return true;
}

interface RowProps { r: ScopeRow; i: number; current: boolean; state: CheckState; onPick: () => void; onTwist: () => void }

function TreeRow({ r, i, current, state, onPick, onTwist }: RowProps): ReactElement {
  const { t } = useT();
  const twist = r.hasChildren ? (r.open ? '▾' : '▸') : '';
  return <div data-i={i} data-id={r.node.id} role="treeitem" tabIndex={current ? 0 : -1} aria-level={r.level} aria-checked={state === 'mixed' ? 'mixed' : state === 'on'}
    aria-expanded={r.hasChildren ? r.open : undefined} className="bz-scope-row" style={{ paddingLeft: `calc(${r.level - 1} * var(--space-4) + var(--space-1))` }} onClick={onPick}>
    <span className="bz-scope-twist" aria-hidden="true" onClick={(e) => { if (!r.hasChildren) return; e.stopPropagation(); onTwist(); }}>{twist}</span>
    <Box state={state} /><code>{r.node.code}</code><span className="bz-scope-name">{r.node.name}</span>
    {!r.node.active && <small>{t('scope.inactive')}</small>}
  </div>;
}

/** The scrolling tree; long lists render only the window in view. */
function ScopeTreeView({ a, stateOf, setAt }: { a: Omit<TreeArgs, 'move'>; stateOf: (id: string) => CheckState; setAt: (i: number) => void }): ReactElement {
  const { t } = useT();
  const list = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const { rows, cursor } = a;
  const virtual = rows.length > VIRTUAL_FROM;
  const from = virtual ? Math.max(0, Math.min(Math.floor(top / ROW_H) - 5, rows.length - WINDOW)) : 0;
  const to = virtual ? Math.min(rows.length, from + WINDOW) : rows.length;
  const move = (i: number) => {
    const n = Math.max(0, Math.min(rows.length - 1, i));
    setAt(n);
    if (virtual && list.current) list.current.scrollTop = Math.max(0, n * ROW_H - list.current.clientHeight / 2);
    setTimeout(() => list.current?.querySelector<HTMLElement>(`[data-i="${n}"]`)?.focus(), 0);
  };
  return <div ref={list} className="bz-scope-rows" role="tree" aria-multiselectable="true" aria-label={t('scope.title')}
    onKeyDown={(e) => { if (treeKey(e.key, { ...a, move })) e.preventDefault(); }} onScroll={virtual ? (e) => setTop(e.currentTarget.scrollTop) : undefined}>
    {rows.length === 0 && <p className="bz-scope-hint">{t('state.empty')}</p>}
    {virtual && <div style={{ height: from * ROW_H }} />}
    {rows.slice(from, to).map((r, k) => <TreeRow key={r.node.id} r={r} i={from + k} current={from + k === cursor} state={stateOf(r.node.id)}
      onPick={() => { setAt(from + k); a.toggle(r.node.id); }} onTwist={() => a.expand(r.node.id, !r.open)} />)}
    {virtual && <div style={{ height: (rows.length - to) * ROW_H }} />}
  </div>;
}

function ScopeTools({ q, setQ, d, hits, onPick, expand }: {
  q: string; setQ: (v: string) => void; d: Draft; hits: number; onPick: (on: boolean) => void; expand: ((all: boolean) => void) | null;
}): ReactElement {
  const { t } = useT();
  return <>
    <div className="bz-scope-tools">
      <input type="search" value={q} placeholder={t('common.search')} aria-label={t('common.search')} onChange={(e) => setQ(e.target.value)} />
      <label><input type="checkbox" checked={!d.inactive} onChange={(e) => d.setInactive(!e.target.checked)} /> {t('scope.active_only')}</label>
    </div>
    <div className="bz-scope-tools">
      <Btn size="sm" data-act="all" onClick={() => onPick(true)}>{q.trim() ? t('scope.select_shown', { count: hits }) : t('scope.select_all')}</Btn>
      <Btn size="sm" data-act="none" onClick={() => onPick(false)}>{t('scope.clear')}</Btn>
      {expand && <>
        <Btn size="sm" tone="ghost" onClick={() => expand(true)}>{t('grid.expand_all')}</Btn>
        <Btn size="sm" tone="ghost" onClick={() => expand(false)}>{t('grid.collapse_all')}</Btn>
      </>}
    </div>
  </>;
}

/**
 * The popup body. Everything edited here is a draft until Apply.
 * @bizcity-role UIX
 */
export function ScopePanel({ adapter, value, onApply, onCancel, initialNodes, allowNone = false }: ScopePanelProps): ReactElement {
  const { t } = useT();
  const d = useScopeDraft(value);
  const [tab, setTab] = useState<Tab>('tree');
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const data = useScopeData(adapter, initialNodes, tab === 'wh', d.picked);
  const root = useRef<HTMLDivElement>(null);
  const onTab = useDialogFocus(true, root);
  const rows = rowsOf({ tab, tree: data.tree, houses: data.houses, expanded: data.expanded, query: q, includeInactive: d.inactive });
  const hits = rows.filter((r) => matchesQuery(r.node, q)).map((r) => r.node.id);
  const stateOf = (id: string): CheckState => {
    if (tab === 'tree') return checkState(data.tree, d.picked, id, d.inactive);
    return (tab === 'wh' ? d.wh : d.picked).has(id) ? 'on' : 'off';
  };
  const toggle = (id: string) => (tab === 'wh' ? d.setWh((s) => flip(s, id)) : d.toggleBranch(data.tree, data.houses, id));
  const expand = (id: string, open: boolean) => data.setExpanded((s) => (s.has(id) === open ? s : flip(s, id)));
  const tabs = [{ id: 'tree', label: t('scope.tree') }, { id: 'list', label: t('scope.list') }, ...(adapter.loadWarehouses ? [{ id: 'wh', label: t('scope.warehouses'), count: d.wh.size }] : [])];
  const waiting = data.nodes === null || (tab === 'wh' && data.houses === null);
  return <div ref={root} className="bz-scope-panel" role="dialog" aria-modal="true" aria-label={t('scope.title')}
    onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel(); return; } onTab(e); }}>
    <Tabs value={tab} onChange={(id) => { setTab(id as Tab); setAt(0); }} items={tabs} />
    <ScopeTools q={q} setQ={(v) => { setQ(v); setAt(0); }} d={d} hits={hits.length}
      onPick={(on) => bulkPick({ on, tab, tree: data.tree, hits, searching: !!q.trim(), d })}
      expand={tab === 'tree' ? (all) => data.setExpanded(new Set(all ? data.tree.byId.keys() : [])) : null} />
    {data.error != null ? <ErrorBox error={data.error} action={<Btn size="sm" onClick={data.loadTree}>{t('common.retry')}</Btn>} />
      : waiting ? <p className="bz-scope-hint" role="status">{t('state.loading')}</p>
        : <ScopeTreeView key={tab} a={{ rows, cursor: Math.min(at, Math.max(0, rows.length - 1)), toggle, expand }} stateOf={stateOf} setAt={setAt} />}
    <footer><span className="bz-scope-count">{t('scope.picked', { branches: d.picked.size, warehouses: d.wh.size })}</span>
      <Btn onClick={onCancel}>{t('common.cancel')}</Btn><Btn tone="primary" data-act="apply" disabled={data.nodes === null || d.result(allowNone) === null} onClick={() => { const v = d.result(allowNone); if (v) onApply(v); }}>{t('scope.apply')}</Btn></footer>
  </div>;
}

/** Summary shown on the trigger button. */
function triggerLabel(t: (k: string, p?: Record<string, string | number>) => string, sum: ReturnType<typeof scopeSummary>): string {
  if (sum.none) return t('scope.picked_branches', { branches: 0 });
  if (sum.all) return sum.root ? t('scope.all_in', { root: sum.root }) : t('scope.all');
  if (!sum.branches && !sum.warehouses) return t('scope.title');
  return sum.warehouses ? t('scope.picked', { branches: sum.branches, warehouses: sum.warehouses }) : t('scope.picked_branches', { branches: sum.branches });
}

/**
 * Trigger button plus popup. Only Apply calls `onChange`; Cancel, Escape and an outside click drop the draft.
 * @bizcity-role UIX
 */
export function ScopeSelector({ adapter, value, onChange, nodes, disabled, allowNone }: {
  adapter: ScopeAdapter; value: ScopeValue; onChange: (v: ScopeValue) => void; /** Already loaded tree, used for the summary label. */ nodes?: ScopeNode[]; disabled?: boolean;
  /** See `ScopePanelProps.allowNone`. */ allowNone?: boolean;
}): ReactElement {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [known, setKnown] = useState<ScopeNode[] | undefined>(nodes);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (nodes) setKnown(nodes); }, [nodes]);
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', out);
    return () => document.removeEventListener('mousedown', out);
  }, [open]);
  const label = triggerLabel(t, scopeSummary(buildScopeTree(known ?? []), value));
  const cached: ScopeAdapter = { ...adapter, loadTree: () => adapter.loadTree().then((n) => { setKnown(n); return n; }) };
  return <span className="bz-scope-sel" ref={box}>
    <Btn aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={() => setOpen((v) => !v)}>{label} ▾</Btn>
    {open && <ScopePanel adapter={cached} value={value} allowNone={allowNone} onCancel={() => setOpen(false)} onApply={(v) => { setOpen(false); onChange(v); }} />}
  </span>;
}

/**
 * CSS of the scope selector.
 * @bizcity-role UIX
 */
export const SCOPE_CSS = `
.bz-scope-sel{position:relative;display:inline-block}
.bz-scope-panel{position:absolute;z-index:50;top:100%;left:0;display:flex;flex-direction:column;gap:var(--space-2);width:min(420px,92vw);padding:var(--space-2);border:1px solid var(--border);border-radius:var(--radius);background:var(--popover);color:var(--foreground);box-shadow:var(--shadow);text-align:left}
.bz-scope-tools{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-2);font-size:var(--fs-sm)}
.bz-scope-tools input[type="search"]{flex:1;min-width:0;height:var(--control-sm);padding:0 var(--space-2);border:1px solid var(--input);border-radius:var(--radius-sm);background:var(--card);color:var(--foreground);font:inherit}
.bz-scope-rows{max-height:300px;overflow:auto}
.bz-scope-row{display:flex;align-items:center;gap:var(--space-2);height:30px;border-radius:var(--radius-sm);cursor:pointer;white-space:nowrap;font-size:var(--fs-sm)}
.bz-scope-row:hover,.bz-scope-row:focus-visible{background:var(--selected);outline:none}
.bz-scope-twist{width:14px;text-align:center;color:var(--muted-foreground)}
.bz-scope-box{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);font-size:10px;line-height:1;flex:none}
.bz-scope-box.bz-scope-on,.bz-scope-box.bz-scope-mixed{background:var(--primary);border-color:var(--primary);color:var(--primary-foreground)}
.bz-scope-name{flex:1;overflow:hidden;text-overflow:ellipsis}
.bz-scope-row small{color:var(--muted-foreground)}
.bz-scope-hint{color:var(--muted-foreground);padding:var(--space-2)}
.bz-scope-panel footer{display:flex;align-items:center;justify-content:flex-end;gap:var(--space-2);border-top:1px solid var(--border);padding-top:var(--space-2)}
.bz-scope-count{margin-right:auto;font-size:var(--fs-sm);color:var(--muted-foreground)}
@media (max-width:640px){.bz-scope-panel{position:fixed;inset:var(--space-2);width:auto}.bz-scope-rows{max-height:none;flex:1}}
`;
/**
 * Inject the scope-selector CSS once per page.
 * @bizcity-role UIX
 */
export function ScopeStyles(): ReactElement { return styleEl('scope', SCOPE_CSS); }
