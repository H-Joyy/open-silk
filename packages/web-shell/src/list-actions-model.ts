// @bizcity-layer U web-shell
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 06:59 PM Johnny Chu - Chu Hoàng Anh] VFER-003 (#702) — thao tác danh sách khai từ metadata; ẩn / khoá chỉ là gợi ý, máy chủ vẫn quyết

/**
 * Toolbar group of an action.
 * @bizcity-role CTR UIX
 */
export type ActionGroup = 'primary' | 'secondary' | 'view' | 'utility';

/**
 * Question asked before an action runs.
 * @bizcity-role CTR UIX
 */
export interface ActionConfirm { title: string; body?: string; confirmLabel?: string; danger?: boolean }

/**
 * One action of a list. `C` is the context it runs on (a row, the selection, or nothing for the toolbar).
 * `permission` hides the action, or disables it with `deniedReason` when `keepWhenDenied` is set.
 * A disabled action always says why (`disabledReason`).
 * @bizcity-role CTR UIX
 */
export interface ActionDef<C = void> {
  id: string; label: string; icon?: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  group?: ActionGroup;
  permission?: string; keepWhenDenied?: boolean; deniedReason?: string;
  visibleWhen?: (ctx: C) => boolean;
  disabledWhen?: (ctx: C) => boolean;
  disabledReason?: string | ((ctx: C) => string);
  confirm?: ActionConfirm | ((ctx: C) => ActionConfirm | null);
  run: (ctx: C) => unknown;
}

/**
 * An action ready to draw: whether it is disabled and why.
 * @bizcity-role CTR UIX
 */
export interface ResolvedAction<C = void> { def: ActionDef<C>; disabled: boolean; reason?: string }

type ResolveOptions = { can?: (permission: string) => boolean; denied?: string; unavailable?: string };

const denied = <C>(def: ActionDef<C>, opts: ResolveOptions): boolean => !!def.permission && !!opts.can && !opts.can(def.permission);
const reasonOf = <C>(def: ActionDef<C>, ctx: C): string | undefined => (typeof def.disabledReason === 'function' ? def.disabledReason(ctx) : def.disabledReason);

function resolveOne<C>(def: ActionDef<C>, ctx: C, opts: ResolveOptions): ResolvedAction<C> | null {
  if (def.visibleWhen && !def.visibleWhen(ctx)) return null;
  if (denied(def, opts)) return def.keepWhenDenied ? { def, disabled: true, reason: def.deniedReason ?? opts.denied } : null;
  if (!def.disabledWhen?.(ctx)) return { def, disabled: false };
  return { def, disabled: true, reason: reasonOf(def, ctx) ?? opts.unavailable };
}

/**
 * Filter and annotate actions for one context. `can` answers permission checks; `denied` and `unavailable` are the fallback reasons.
 * @bizcity-role UIX GRD
 */
export function resolveActions<C>(defs: readonly ActionDef<C>[], ctx: C, opts: ResolveOptions = {}): ResolvedAction<C>[] {
  return defs.map((def) => resolveOne(def, ctx, opts)).filter((a): a is ResolvedAction<C> => a !== null);
}

/**
 * The confirm question of an action for a context. A `danger` action without one gets `fallback`, so it never runs unasked.
 * @bizcity-role UIX GRD
 */
export function confirmOf<C>(def: ActionDef<C>, ctx: C, fallback: ActionConfirm): ActionConfirm | null {
  const c = typeof def.confirm === 'function' ? def.confirm(ctx) : def.confirm;
  if (def.variant === 'danger') return { ...fallback, ...(c ?? {}), danger: true };
  return c ?? null;
}

/**
 * Build an `ActionDef` from `defineAction` metadata: label and permission come from the server, `risk: 'high'` becomes a danger action.
 * @bizcity-role UIX ADP
 */
export function actionFromMeta<C>(meta: { id: string; label: string; permission?: string; risk?: string }, run: (ctx: C) => unknown, extra: Partial<ActionDef<C>> = {}): ActionDef<C> {
  return { id: meta.id, label: meta.label, permission: meta.permission, variant: meta.risk === 'high' || meta.risk === 'critical' ? 'danger' : 'secondary', run, ...extra };
}

/**
 * Toolbar actions by group, in the fixed order primary, secondary, view, utility; empty groups are dropped.
 * The default group of a `primary` variant is `primary`, of anything else `secondary`.
 * @bizcity-role UIX
 */
export function groupActions<C>(list: readonly ResolvedAction<C>[]): { group: ActionGroup; actions: ResolvedAction<C>[] }[] {
  const order: ActionGroup[] = ['primary', 'secondary', 'view', 'utility'];
  const of = (a: ResolvedAction<C>): ActionGroup => a.def.group ?? (a.def.variant === 'primary' ? 'primary' : 'secondary');
  return order.map((group) => ({ group, actions: list.filter((a) => of(a) === group) })).filter((g) => g.actions.length);
}

/**
 * Result of a bulk action for one row.
 * @bizcity-role CTR UIX
 */
export interface BulkRowResult { id: string; ok: boolean; message?: string }

/**
 * Split bulk results: how many worked and which failed (the failed ids stay selected).
 * @bizcity-role UIX
 */
export function bulkReport(results: readonly BulkRowResult[]): { done: number; failed: BulkRowResult[]; keep: string[] } {
  const failed = results.filter((r) => !r.ok);
  return { done: results.length - failed.length, failed, keep: failed.map((r) => r.id) };
}

const MENU_STEP: Record<string, 1 | -1> = { ArrowDown: 1, Home: 1, ArrowUp: -1, End: -1 };
const menuStart = (key: string, at: number, n: number): number => (key === 'Home' ? 0 : key === 'End' ? n - 1 : (at + (MENU_STEP[key] ?? 0) + n) % n);

/**
 * Menu keyboard movement: next enabled index for arrow keys, Home and End; returns `at` for other keys.
 * @bizcity-role UIX FND
 */
export function menuMove(key: string, at: number, disabled: readonly boolean[]): number {
  const n = disabled.length;
  const step = MENU_STEP[key];
  if (!step || !n) return at;
  let i = menuStart(key, at, n);
  for (let k = 0; k < n; k++, i = (i + step + n) % n) if (!disabled[i]) return i;
  return at;
}
