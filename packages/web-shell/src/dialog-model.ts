// @bizcity-layer U web-shell
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 06:59 PM Johnny Chu - Chu Hoàng Anh] VFER-007 (#701) — máy trạng thái hộp thoại, thuần (R-PLAT-6): closed → loading → ready ⇄ dirty → submitting → success | error | conflict

/**
 * State of a dialog or editable sheet.
 * @bizcity-role CTR UIX
 */
export type DialogPhase = 'closed' | 'loading' | 'ready' | 'dirty' | 'submitting' | 'success' | 'error' | 'conflict';

/**
 * Something that happens to a dialog. `dirty` says whether the form currently differs from what was loaded.
 * @bizcity-role CTR UIX
 */
export type DialogEvent =
  | { type: 'open'; load?: boolean }
  | { type: 'loaded' }
  | { type: 'load_failed' }
  | { type: 'edit'; dirty?: boolean }
  | { type: 'submit' }
  | { type: 'saved' }
  | { type: 'failed'; error?: unknown }
  | { type: 'reload' }
  | { type: 'close' };

/**
 * Dialog state: the phase plus whether unsaved input exists (kept through `error` and `conflict`).
 * @bizcity-role CTR UIX
 */
export interface DialogState { phase: DialogPhase; dirty: boolean }

/**
 * Initial (closed) dialog state.
 * @bizcity-role UIX
 */
export const DIALOG_CLOSED: DialogState = { phase: 'closed', dirty: false };

const CONFLICT_CODES: ReadonlySet<string> = new Set(['CONFLICT', 'VERSION_CONFLICT', 'STALE_VERSION', 'PRECONDITION_FAILED']);

/**
 * True when an error means the record changed under the user (stale version / ETag), so it must not be overwritten silently.
 * @bizcity-role UIX GRD
 */
export function isConflictError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const x = e as { code?: unknown; status?: unknown };
  return (typeof x.code === 'string' && CONFLICT_CODES.has(x.code)) || x.status === 409 || x.status === 412;
}

const EDITABLE: ReadonlySet<DialogPhase> = new Set(['ready', 'dirty', 'error', 'success']);

/** Which phases each event is legal in, and where it leads. Anything else leaves the state unchanged. */
const RULES: { [K in DialogEvent['type']]: { from: (p: DialogPhase) => boolean; to: (s: DialogState, e: Extract<DialogEvent, { type: K }>) => DialogState } } = {
  open: { from: (p) => p === 'closed', to: (_s, e) => ({ phase: e.load ? 'loading' : 'ready', dirty: false }) },
  loaded: { from: (p) => p === 'loading', to: () => ({ phase: 'ready', dirty: false }) },
  load_failed: { from: (p) => p === 'loading', to: () => ({ phase: 'error', dirty: false }) },
  edit: { from: (p) => EDITABLE.has(p), to: (_s, e) => ((e.dirty ?? true) ? { phase: 'dirty', dirty: true } : { phase: 'ready', dirty: false }) },
  submit: { from: (p) => EDITABLE.has(p), to: (s) => ({ phase: 'submitting', dirty: s.dirty }) },
  saved: { from: (p) => p === 'submitting', to: () => ({ phase: 'success', dirty: false }) },
  // lỗi giữ nguyên dữ liệu người dùng; xung đột là trạng thái riêng, chỉ thoát bằng `reload` hoặc `close`
  failed: { from: (p) => p === 'submitting', to: (s, e) => ({ phase: isConflictError(e.error) ? 'conflict' : 'error', dirty: s.dirty }) },
  reload: { from: (p) => p === 'conflict' || p === 'error', to: () => ({ phase: 'loading', dirty: false }) },
  close: { from: () => true, to: () => DIALOG_CLOSED },
};

/**
 * Apply one event. Events that are not legal in the current phase return the same state (a second `submit` is a no-op).
 * @bizcity-role UIX GRD
 */
export function dialogNext(s: DialogState, e: DialogEvent): DialogState {
  const rule = RULES[e.type] as { from: (p: DialogPhase) => boolean; to: (s: DialogState, e: DialogEvent) => DialogState };
  return rule.from(s.phase) ? rule.to(s, e) : s;
}

/**
 * How the user asked to leave.
 * @bizcity-role CTR UIX
 */
export type CloseVia = 'button' | 'escape' | 'backdrop';

/**
 * What to do with a close request: `close` now, `ask` to discard, or `block`.
 * Escape and backdrop never close a dirty form or a destructive confirm; nothing closes while submitting.
 * @bizcity-role UIX GRD
 */
export function closeDecision(s: DialogState, via: CloseVia, opts: { destructive?: boolean } = {}): 'close' | 'ask' | 'block' {
  if (s.phase === 'submitting') return 'block';
  if (via !== 'button' && (s.dirty || opts.destructive)) return 'block';
  return s.dirty ? 'ask' : 'close';
}

/**
 * Index of the element that Tab (or Shift+Tab) moves to inside a focus trap of `count` elements; -1 when there is nothing to focus.
 * @bizcity-role UIX FND
 */
export function trapIndex(current: number, count: number, back: boolean): number {
  if (count <= 0) return -1;
  if (current < 0) return back ? count - 1 : 0;
  return (current + (back ? -1 : 1) + count) % count;
}
