// @bizcity-layer U web-shell
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 06:59 PM Johnny Chu - Chu Hoàng Anh] VFER-003 (#702) — ListToolbar (bốn nhóm cố định), RowActionMenu (bàn phím), BulkActionBar (báo từng dòng); xác nhận qua DialogHost
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { useT } from './i18n.js';
import { styleEl } from './style-el.js';
import { Btn } from './ui-kit.js';
import { confirmDialog } from './dialog-host.js';
import { bulkReport, confirmOf, groupActions, menuMove, resolveActions, type ActionDef, type BulkRowResult, type ResolvedAction } from './list-actions-model.js';

export { actionFromMeta, bulkReport, confirmOf, groupActions, menuMove, resolveActions, type ActionConfirm, type ActionDef, type ActionGroup, type BulkRowResult, type ResolvedAction } from './list-actions-model.js';

/**
 * Hook returning `run(action, ctx)`: asks the confirm question first and ignores a second click while the action is running.
 * @bizcity-role UIX GRD
 */
export function useActionRunner<C>(): { busy: string | null; run: (def: ActionDef<C>, ctx: C) => Promise<void> } {
  const { t } = useT();
  const [busy, setBusy] = useState<string | null>(null);
  const lock = useRef(false);
  const ask = async (def: ActionDef<C>, ctx: C) => {
    const q = confirmOf(def, ctx, { title: t('act.confirm_title', { action: def.label }), body: t('act.confirm_body'), confirmLabel: def.label });
    return q ? confirmDialog(q) : true;
  };
  const run = async (def: ActionDef<C>, ctx: C) => {
    if (lock.current) return;
    lock.current = true;
    try {
      if (!(await ask(def, ctx))) return;
      setBusy(def.id);
      await def.run(ctx);
    } finally { lock.current = false; setBusy(null); }
  };
  return { busy, run };
}

const useResolve = <C,>(defs: readonly ActionDef<C>[], ctx: C, can?: (p: string) => boolean): ResolvedAction<C>[] => {
  const { t } = useT();
  return resolveActions(defs, ctx, { can, denied: t('act.denied'), unavailable: t('act.unavailable') });
};

const toneOf = (variant: ActionDef['variant']) => (!variant || variant === 'secondary' ? 'default' : variant);

function ActionButton<C>({ a, busy, onRun }: { a: ResolvedAction<C>; busy: string | null; onRun: () => void }): ReactElement {
  const { def } = a;
  const iconOnly = def.group === 'utility' && !!def.icon;
  const hint = a.reason ?? (iconOnly ? def.label : undefined);
  const locked = a.disabled || (busy !== null && busy !== def.id);
  return <span className="bz-act" title={hint}>
    <Btn tone={toneOf(def.variant)} data-act={def.id} disabled={locked} busy={busy === def.id} aria-label={iconOnly ? def.label : undefined}
      aria-description={a.reason} onClick={onRun}>
      {def.icon && <span aria-hidden="true">{def.icon}</span>}{iconOnly ? null : def.label}
    </Btn>
  </span>;
}

/**
 * List toolbar drawn from action definitions, grouped primary · secondary · view · utility.
 * @bizcity-role UIX
 */
export function ListToolbar({ actions, can, children }: { actions: readonly ActionDef[]; can?: (permission: string) => boolean; children?: ReactNode }): ReactElement {
  const { t } = useT();
  const { busy, run } = useActionRunner<void>();
  const groups = groupActions(useResolve<void>(actions, undefined, can));
  return <div className="bz-actbar" role="toolbar" aria-label={t('act.toolbar')}>
    {groups.map((g) => <div key={g.group} className={`bz-actbar-group bz-actbar-${g.group}`} data-group={g.group}>
      {g.actions.map((a) => <ActionButton key={a.def.id} a={a} busy={busy} onRun={() => void run(a.def, undefined)} />)}
    </div>)}
    {children}
  </div>;
}

/**
 * Kebab menu of one row. Arrow keys, Home / End move; Escape closes and returns focus to the button.
 * @bizcity-role UIX
 */
export function RowActionMenu<R>({ row, actions, can, label, initialOpen }: { row: R; actions: readonly ActionDef<R>[]; can?: (permission: string) => boolean; label?: string; initialOpen?: boolean }): ReactElement | null {
  const { t } = useT();
  const { busy, run } = useActionRunner<R>();
  const [pos, setPos] = useState<{ x: number; y: number } | null>(initialOpen ? { x: 0, y: 0 } : null);
  const [at, setAt] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const list = useResolve<R>(actions, row, can);
  const open = pos !== null;
  const close = (back: boolean) => { setPos(null); if (back) button.current?.focus(); };
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => { if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setPos(null); };
    const gone = () => setPos(null);
    document.addEventListener('mousedown', out); window.addEventListener('resize', gone);
    return () => { document.removeEventListener('mousedown', out); window.removeEventListener('resize', gone); };
  }, [open]);
  useEffect(() => { if (open) menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]')[at]?.focus(); }, [open, at]);
  if (!list.length) return null;
  const toggle = () => {
    if (open) return close(false);
    const b = button.current!.getBoundingClientRect();
    setAt(Math.max(0, list.findIndex((a) => !a.disabled)));
    setPos({ x: Math.max(0, Math.min(b.right - 220, window.innerWidth - 230)), y: b.bottom + 2 });
  };
  const name = label ?? t('act.row_menu');
  return <span className="bz-rowmenu" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
    <button ref={button} type="button" className="bz-rowmenu-btn" aria-haspopup="menu" aria-expanded={open} aria-label={name} title={name} onClick={toggle}>⋮</button>
    {open && <div ref={menu} className="bz-rowmenu-pop" role="menu" style={{ left: pos.x, top: pos.y }} onKeyDown={(e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; }
      if (e.key === 'Tab') { close(false); return; }
      const next = menuMove(e.key, at, list.map((a) => a.disabled));
      if (next !== at || e.key.startsWith('Arrow')) { e.preventDefault(); setAt(next); }
    }}>
      {list.map((a, i) => <button key={a.def.id} type="button" role="menuitem" data-act={a.def.id} tabIndex={i === at ? 0 : -1}
        aria-disabled={a.disabled || busy !== null || undefined} className={a.def.variant === 'danger' ? 'bz-rowmenu-danger' : undefined}
        onClick={() => { if (a.disabled || busy !== null) return; close(true); void run(a.def, row); }}>
        {a.def.label}{a.reason && <small>{a.reason}</small>}
      </button>)}
    </div>}
  </span>;
}

/**
 * Bar shown when rows are selected: the count, the bulk actions and, after a run, how many worked and why the others did not.
 * A bulk action's `run` returns one result per id; failed ids stay selected.
 * @bizcity-role UIX
 */
export function BulkActionBar({ ids, actions, can, onSelect }: { ids: string[]; actions: readonly ActionDef<string[]>[]; can?: (permission: string) => boolean; onSelect: (ids: string[]) => void }): ReactElement | null {
  const { t } = useT();
  const [report, setReport] = useState<{ done: number; failed: BulkRowResult[] } | { error: string } | null>(null);
  const wrapped = actions.map((d): ActionDef<string[]> => ({
    ...d,
    run: async (picked) => {
      setReport(null);
      try {
        const res = await d.run(picked);
        if (Array.isArray(res)) { const r = bulkReport(res as BulkRowResult[]); setReport(r); onSelect(r.keep); }
      } catch (e) { setReport({ error: String((e as { message?: string })?.message ?? e) }); }
    },
  }));
  const { busy, run } = useActionRunner<string[]>();
  const list = useResolve<string[]>(wrapped, ids, can);
  if (!ids.length && !report) return null;
  return <div className="bz-bulkbar">
    {ids.length > 0 && <div className="bz-bulkbar-row" role="toolbar" aria-label={t('act.bulk')}>
      <b>{t('act.selected', { count: ids.length })}</b>
      {list.map((a) => <ActionButton key={a.def.id} a={a} busy={busy} onRun={() => void run(a.def, ids)} />)}
      <Btn tone="ghost" size="sm" disabled={busy !== null} onClick={() => { setReport(null); onSelect([]); }}>{t('act.unselect')}</Btn>
    </div>}
    {report && ('error' in report
      ? <div className="bz-bulkbar-report bz-bulkbar-bad" role="alert">{report.error}</div>
      : <div className={report.failed.length ? 'bz-bulkbar-report bz-bulkbar-bad' : 'bz-bulkbar-report'} role={report.failed.length ? 'alert' : 'status'}>
        {t('act.result', { done: report.done, failed: report.failed.length })}
        {report.failed.length > 0 && <ul>{report.failed.map((f) => <li key={f.id}><code>{f.id}</code> {f.message}</li>)}</ul>}
      </div>)}
  </div>;
}

/**
 * CSS of the toolbar, the row menu and the bulk bar.
 * @bizcity-role UIX
 */
export const LIST_ACTIONS_CSS = `
.bz-actbar{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-3)}
.bz-actbar-group{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-1)}
.bz-actbar-view{margin-left:auto}
.bz-act{display:inline-flex}
.bz-rowmenu-btn{width:var(--control-sm);height:var(--control-sm);border:0;border-radius:var(--radius-sm);background:none;color:var(--muted-foreground);cursor:pointer;font:inherit}
.bz-rowmenu-btn:hover{background:var(--muted);color:var(--foreground)}
.bz-rowmenu-pop{position:fixed;z-index:50;display:flex;flex-direction:column;width:220px;padding:var(--space-1);border:1px solid var(--border);border-radius:var(--radius);background:var(--popover);box-shadow:var(--shadow);text-align:left}
.bz-rowmenu-pop button{display:flex;flex-direction:column;align-items:flex-start;padding:var(--space-1) var(--space-2);border:0;border-radius:var(--radius-sm);background:none;color:var(--foreground);font:inherit;cursor:pointer;text-align:left;white-space:normal}
.bz-rowmenu-pop button:hover,.bz-rowmenu-pop button:focus-visible{background:var(--selected)}
.bz-rowmenu-pop button[aria-disabled="true"]{color:var(--muted-foreground);cursor:not-allowed}
.bz-rowmenu-pop button.bz-rowmenu-danger{color:var(--destructive)}
.bz-rowmenu-pop small{font-size:var(--fs-xs);color:var(--muted-foreground)}
.bz-bulkbar{display:flex;flex-direction:column;gap:var(--space-1)}
.bz-bulkbar-row{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-2);padding:var(--space-1) var(--space-3);border:1px solid var(--border);border-radius:var(--radius);background:var(--primary-soft)}
.bz-bulkbar-report{font-size:var(--fs-sm)}
.bz-bulkbar-report ul{margin:var(--space-1) 0;padding-left:var(--space-5)}
.bz-bulkbar-bad{color:var(--destructive)}
@media print{.bz-actbar,.bz-bulkbar,.bz-rowmenu{display:none}}
`;
/**
 * Inject the list-action CSS once per page.
 * @bizcity-role UIX
 */
export function ListActionStyles(): ReactElement { return styleEl('list-actions', LIST_ACTIONS_CSS); }
