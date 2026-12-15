// @bizcity-layer U web-shell
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 11:51 PM Johnny Chu - Chu Hoàng Anh] VFER-010 (#709) cây cha / con · VFER-012 (#711) chọn dòng bằng phím — mô hình thuần, không React

/**
 * Tree mode of a grid: rows either name their parent (`parentKey`, a row key) or hand over their children (`getChildren`, `rows` are the roots).
 * @bizcity-role CTR UIX
 */
export interface TreeOptions<T> {
  parentKey?: (row: T) => string | null | undefined;
  getChildren?: (row: T) => readonly T[] | null | undefined;
  /** Open nodes, when the screen keeps them; omit to let the grid keep them. */ expandedKeys?: readonly string[];
  onExpandedChange?: (keys: string[]) => void;
}
/**
 * A tree as one flat list: `parent[i]` is the index of row `i`'s parent, -1 for a root.
 * @bizcity-role CTR UIX
 */
export interface TreeShape<T> { rows: T[]; parent: number[] }
/**
 * One visible tree row.
 * @bizcity-role CTR UIX
 */
export interface TreeNode { i: number; key: string; depth: number; hasChildren: boolean; open: boolean }

function fromChildren<T>(roots: T[], children: NonNullable<TreeOptions<T>['getChildren']>): TreeShape<T> {
  const out: TreeShape<T> = { rows: [], parent: [] };
  const seen = new Set<T>();
  const walk = (list: readonly T[], parent: number) => {
    for (const r of list) {
      if (seen.has(r)) continue;
      seen.add(r);
      const at = out.rows.push(r) - 1;
      out.parent.push(parent);
      walk(children(r) ?? [], at);
    }
  };
  walk(roots, -1);
  return out;
}

/**
 * Flatten the rows of a tree and find each row's parent; a parent that is not in the list makes the row a root.
 * @bizcity-role UIX
 */
export function treeShape<T>(rows: T[], rowKey: (row: T, index: number) => string, tree: TreeOptions<T>): TreeShape<T> {
  if (tree.getChildren) return fromChildren(rows, tree.getChildren);
  const at = new Map(rows.map((r, i) => [rowKey(r, i), i]));
  return { rows, parent: rows.map((r, i) => { const p = at.get(tree.parentKey?.(r) ?? ''); return p === undefined || p === i ? -1 : p; }) };
}

/** Matching rows plus every ancestor of a match. */
function withAncestors(parent: number[], matched: ReadonlySet<number>): Set<number> {
  const keep = new Set<number>();
  for (const m of matched) for (let i = m; i >= 0 && !keep.has(i); i = parent[i]!) keep.add(i);
  return keep;
}

/**
 * Tree order of the rows. `all` holds every kept row (export does not depend on what is open); `shown` only the rows under open nodes.
 * Rows keep their given order inside each level. With `matched` set, ancestors of a match stay and are open.
 * @bizcity-role UIX
 */
export function treeOrder(parent: number[], o: { keys: string[]; expanded: ReadonlySet<string>; matched?: ReadonlySet<number> | null }): { all: number[]; shown: TreeNode[] } {
  const keep = o.matched ? withAncestors(parent, o.matched) : null;
  const kept = (i: number) => !keep || keep.has(i);
  const kids = new Map<number, number[]>();
  parent.forEach((p, i) => { if (kept(i)) { const list = kids.get(p); if (list) list.push(i); else kids.set(p, [i]); } });
  const all: number[] = [];
  const shown: TreeNode[] = [];
  const seen = new Set<number>();
  const walk = (i: number, depth: number, visible: boolean) => {
    if (seen.has(i)) return;
    seen.add(i);
    const below = kids.get(i) ?? [];
    const key = o.keys[i]!;
    const open = below.length > 0 && (!!keep || o.expanded.has(key));
    all.push(i);
    if (visible) shown.push({ i, key, depth, hasChildren: below.length > 0, open });
    for (const c of below) walk(c, depth + 1, visible && open);
  };
  for (const i of kids.get(-1) ?? []) walk(i, 0, true);
  // a parent loop has no root: show those rows as roots rather than lose them
  parent.forEach((_, i) => { if (!seen.has(i) && kept(i)) walk(i, 0, true); });
  return { all, shown };
}

const STEP: Record<string, (at: number, last: number, page: number) => number> = {
  ArrowDown: (at, last) => Math.min(last, at + 1),
  ArrowUp: (at) => Math.max(0, at - 1),
  PageDown: (at, last, page) => Math.min(last, Math.max(0, at) + page),
  PageUp: (at, _last, page) => Math.max(0, at - page),
  Home: () => 0,
  End: (_at, last) => last,
};

/**
 * Next active row for a navigation key; `undefined` when the key does not move the row.
 * @bizcity-role UIX
 */
export function moveActive(keys: readonly string[], current: string | null, key: string, page = 10): string | null | undefined {
  const step = STEP[key];
  if (!step) return undefined;
  return keys.length ? keys[step(current === null ? -1 : keys.indexOf(current), keys.length - 1, page)]! : null;
}

const parentOf = (nodes: readonly TreeNode[], at: number): string | undefined => {
  for (let i = at - 1; i >= 0; i--) if (nodes[i]!.depth < nodes[at]!.depth) return nodes[i]!.key;
  return undefined;
};

/**
 * Left / right on a tree row: open or close the node, else step to the parent or the first child. `{}` means the key is used but nothing changes.
 * @bizcity-role UIX
 */
export function treeKey(nodes: readonly TreeNode[], current: string | null, key: string): { toggle?: string; move?: string } | undefined {
  const at = nodes.findIndex((n) => n.key === current);
  const n = nodes[at];
  if (!n) return undefined;
  if (key === 'ArrowRight') {
    if (!n.hasChildren) return {};
    return n.open ? { move: nodes[at + 1]?.key } : { toggle: n.key };
  }
  if (key === 'ArrowLeft') return n.open ? { toggle: n.key } : { move: parentOf(nodes, at) };
  return undefined;
}
