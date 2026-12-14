// @bizcity-layer U web-shell
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 11:51 PM Johnny Chu - Chu Hoàng Anh] VFER-011 (#710) — gộp ô dọc theo giá trị liền nhau: phép tính thuần cho màn hình và tệp xuất
/** The part of a grid column that merging reads. */
type MergeColumn<T> = { key: string; mergeSame?: boolean | ((a: T, b: T) => boolean) };
type Value<T, C> = (c: C, r: T) => unknown;

/** Whether two neighbouring rows share one cell in this column. Blank values never merge. */
function same<T, C extends MergeColumn<T>>(c: C, a: T, b: T, value: Value<T, C>): boolean {
  if (typeof c.mergeSame === 'function') return c.mergeSame(a, b);
  const x = value(c, a);
  return x !== null && x !== undefined && x !== '' && x === value(c, b);
}

/**
 * Row spans of each `mergeSame` column over rows in display order: the run length on the first row of a run, 0 on the rows it covers.
 * A `null` item is never merged and ends the run; `cutAfter` ends the run after a row (an open detail row).
 * @bizcity-role UIX
 */
export function mergeSpans<T, C extends MergeColumn<T>>(cols: C[], items: (T | null)[], value: Value<T, C>, cutAfter?: (index: number) => boolean): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const c of cols.filter((x) => x.mergeSame)) {
    const spans = items.map(() => 1);
    let start = 0;
    for (let i = 1; i < items.length; i++) {
      const a = items[i - 1], b = items[i];
      if (a != null && b != null && !cutAfter?.(i - 1) && same(c, a, b, value)) { spans[start]! += 1; spans[i] = 0; }
      else start = i;
    }
    out.set(c.key, spans);
  }
  return out;
}

/**
 * Write the data rows of an export: one sheet row per item, covered `mergeSame` cells left blank and their ranges added to `merges`.
 * @bizcity-role UIX
 */
export function pushExportRows<T, C extends MergeColumn<T>, V>(a: { cols: C[]; items: T[]; value: Value<T, C>; cell: (c: C, r: T) => V; rows: (V | string)[][]; merges: [number, number, number, number][] }): void {
  const first = a.rows.length;
  for (const r of a.items) a.rows.push(a.cols.map((c) => a.cell(c, r)));
  const spans = mergeSpans(a.cols, a.items, a.value);
  a.cols.forEach((c, col) => spans.get(c.key)?.forEach((n, i) => {
    if (n === 0) a.rows[first + i]![col] = '';
    else if (n > 1) a.merges.push([first + i, col, first + i + n - 1, col]);
  }));
}
