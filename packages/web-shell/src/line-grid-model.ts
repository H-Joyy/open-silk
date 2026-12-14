// @bizcity-layer U web-shell
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 06:59 PM Johnny Chu - Chu Hoàng Anh] VFER-005 (#704) — dòng chứng từ sửa tại chỗ: phần thuần (khoá dòng, đường bàn phím, lỗi theo ô). Phép tính nghiệp vụ ở app

/**
 * Where the keyboard goes after a key inside a line grid.
 * @bizcity-role CTR UIX
 */
export type CellMove = { row: number; col: number } | 'new-row' | null;

type At = { row: number; col: number };
interface GridSize { rows: number; cols: number }

const enterMove = (shift: boolean, at: At, size: GridSize): CellMove => {
  const row = at.row + (shift ? -1 : 1);
  if (row < 0) return null;
  return row >= size.rows ? 'new-row' : { row, col: at.col };
};
const tabBack = (at: At, size: GridSize): CellMove => {
  if (at.col > 0) return { row: at.row, col: at.col - 1 };
  return at.row > 0 ? { row: at.row - 1, col: size.cols - 1 } : null;
};
const tabForward = (at: At, size: GridSize): CellMove => {
  if (at.col < size.cols - 1) return { row: at.row, col: at.col + 1 };
  return at.row < size.rows - 1 ? { row: at.row + 1, col: 0 } : 'new-row';
};

/**
 * Enter / Shift+Enter move down / up, Tab / Shift+Tab move across and wrap. Tab or Enter past the last cell asks for a new row.
 * `null` leaves the key to the browser (leaving the grid backwards, or any other key).
 * @bizcity-role UIX FND
 */
export function nextCell(press: { key: string; shift: boolean }, at: At, size: GridSize): CellMove {
  if (!size.rows || !size.cols) return null;
  if (press.key === 'Enter') return enterMove(press.shift, at, size);
  if (press.key !== 'Tab') return null;
  return press.shift ? tabBack(at, size) : tabForward(at, size);
}

/**
 * Field path of one cell, the same shape the server uses in `error.fields`: `lines[3].qty`.
 * @bizcity-role UIX FND
 */
export const cellPath = (name: string, row: number, key: string): string => `${name}[${row}].${key}`;

/**
 * Error of one cell from `error.fields` (accepts `lines[3].qty` and `lines.3.qty`).
 * @bizcity-role UIX
 */
export function cellError(fields: Record<string, string> | undefined, name: string, row: number, key: string): string | undefined {
  return fields?.[cellPath(name, row, key)] ?? fields?.[`${name}.${row}.${key}`];
}

/**
 * Error of a whole line (`lines[3]`).
 * @bizcity-role UIX
 */
export const rowError = (fields: Record<string, string> | undefined, name: string, row: number): string | undefined =>
  fields?.[`${name}[${row}]`] ?? fields?.[`${name}.${row}`];

/**
 * Remove line `index`, keeping the other line objects (and their keys) untouched.
 * @bizcity-role UIX
 */
export const removeLine = <L>(lines: readonly L[], index: number): L[] => lines.filter((_, i) => i !== index);

/**
 * Replace some values of line `index`.
 * @bizcity-role UIX
 */
export const patchLine = <L>(lines: readonly L[], index: number, patch: Partial<L>): L[] => lines.map((l, i) => (i === index ? { ...l, ...patch } : l));

/**
 * Keys that appear more than once — line keys must be stable and unique, never the index.
 * @bizcity-role UIX GRD
 */
export function duplicateKeys<L>(lines: readonly L[], rowKey: (l: L) => string): string[] {
  const seen = new Set<string>(); const dup = new Set<string>();
  for (const l of lines) { const k = rowKey(l); if (seen.has(k)) dup.add(k); seen.add(k); }
  return [...dup];
}
