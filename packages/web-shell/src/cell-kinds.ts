// @bizcity-layer U web-shell
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 06:59 PM Johnny Chu - Chu Hoàng Anh] VFER-006 (#705) — sổ bộ vẽ ô của DataGrid: chỉ định dạng, không tính nghiệp vụ; chữ lọc / nhóm / xuất cùng một nguồn với ô vẽ
import { createElement, type ReactNode } from 'react';
import { num, type FormatOptions } from './format.js';

/**
 * What a kind receives: the raw value, the row, the column's `kindOptions`, display format and the yes / no words.
 * @bizcity-role CTR UIX
 */
export interface CellContext { value: unknown; row: unknown; options: unknown; format: FormatOptions; words: { yes: string; no: string } }

/**
 * A cell kind. `text` drives filtering, grouping and export; `render` only formats it. `value` overrides what is sorted and summed.
 * @bizcity-role CTR UIX
 */
export interface CellKind {
  text: (c: CellContext) => string;
  render?: (c: CellContext) => ReactNode;
  value?: (c: CellContext) => string | number | null | undefined;
  exportValue?: (c: CellContext) => string | number;
  align?: 'left' | 'center' | 'right';
}

/**
 * Options of the `status` kind: value to label and tone.
 * @bizcity-role CTR UIX
 */
export interface StatusKindOptions { map: Record<string, { label: string; tone?: 'success' | 'warning' | 'danger' | 'info' }> }
/**
 * Options of the `ref` kind: where the code and name come from, and how to open it.
 * @bizcity-role CTR UIX
 */
export interface RefKindOptions { name?: (row: unknown) => string | null | undefined; href?: (row: unknown) => string | null | undefined; onNavigate?: (row: unknown) => void }

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const statusOf = (c: CellContext) => (c.options as StatusKindOptions | undefined)?.map?.[str(c.value)];

const kinds = new Map<string, CellKind>([
  ['status', {
    text: (c) => statusOf(c)?.label ?? str(c.value),
    render: (c) => { const s = statusOf(c); const x = s?.label ?? str(c.value); return x ? createElement('span', { className: `bz-badge${s?.tone ? ` bz-badge-${s.tone}` : ''}` }, x) : ''; },
  }],
  ['ref', {
    text: (c) => [str(c.value), (c.options as RefKindOptions | undefined)?.name?.(c.row) ?? ''].filter(Boolean).join(' · '),
    render: (c) => {
      const o = (c.options ?? {}) as RefKindOptions; const code = str(c.value);
      if (!code) return '';
      const href = o.href?.(c.row); const name = o.name?.(c.row);
      const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
      const link = href
        ? createElement('a', { className: 'bz-cell-ref', href, onClick: (e: { stopPropagation: () => void; preventDefault: () => void; ctrlKey?: boolean; metaKey?: boolean }) => { stop(e); if (o.onNavigate && !e.ctrlKey && !e.metaKey) { e.preventDefault(); o.onNavigate(c.row); } } }, code)
        : o.onNavigate ? createElement('button', { type: 'button', className: 'bz-cell-ref', onClick: (e: { stopPropagation: () => void }) => { stop(e); o.onNavigate!(c.row); } }, code)
          : createElement('span', null, code);
      return name ? createElement('span', null, link, createElement('span', { className: 'bz-cell-sub' }, ` · ${name}`)) : link;
    },
  }],
  ['percent', {
    align: 'right',
    text: (c) => (c.value === null || c.value === undefined || c.value === '' ? '' : `${num(Number(c.value), c.format) || '0'}%`),
    value: (c) => (c.value === null || c.value === undefined || c.value === '' ? null : Number(c.value)),
    exportValue: (c) => (c.value === null || c.value === undefined || c.value === '' ? '' : Number(c.value)),
  }],
  ['bool', {
    align: 'center',
    text: (c) => (c.value ? c.words.yes : c.words.no),
    value: (c) => (c.value ? 1 : 0),
    render: (c) => createElement('input', { type: 'checkbox', className: 'bz-grid-check', checked: !!c.value, readOnly: true, tabIndex: -1, 'aria-label': c.value ? c.words.yes : c.words.no }),
  }],
]);

/**
 * Register an app's own cell kind once at boot; registering an existing name replaces it.
 * @bizcity-role UIX
 */
export function registerCellKind(name: string, kind: CellKind): void { kinds.set(name, kind); }

/**
 * Look a kind up; unknown names return `undefined` and the cell falls back to plain text.
 * @bizcity-role UIX
 */
export const cellKind = (name: string | undefined): CellKind | undefined => (name ? kinds.get(name) : undefined);
