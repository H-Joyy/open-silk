// @bizcity-layer U web-shell
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 06:59 PM Johnny Chu - Chu Hoàng Anh] VFER-002 (#699) — chọn phạm vi chi nhánh / kho: cây, ba trạng thái tích, nháp ⇄ áp dụng; lọc quyền ở máy chủ

/**
 * One node of the organisation tree as the app's adapter returns it (already filtered by permission on the server).
 * @bizcity-role CTR UIX
 */
export interface ScopeNode { id: string; code: string; name: string; parentId?: string | null; kind: 'branch' | 'warehouse'; active: boolean }

// [2026-12-15 03:12 PM Võ Hoàng] PHASE-008 SUC-03 G5 — "không chọn" tường minh: rỗng = mọi chi nhánh được phép, `none` = không chi nhánh nào; phạm vi không bao giờ tự nới (đóng góp)
/**
 * What Apply commits. Empty `branchIds` means every allowed branch; `none: true` means nothing is selected
 * (`branchIds` / `warehouseIds` are then empty) — the two must never be confused, or a cleared filter widens the scope.
 * @bizcity-role CTR UIX
 */
export interface ScopeValue { branchIds: string[]; warehouseIds: string[]; includeInactive: boolean; none?: boolean }

/**
 * The value Apply commits from a draft. Nothing ticked: `none: true` when the caller allows it, otherwise `null`
 * (Apply must stay disabled — committing an empty draft would read as "every allowed branch").
 * @bizcity-role UIX GRD
 */
export function scopeFromDraft(branchIds: readonly string[], warehouseIds: readonly string[], includeInactive: boolean, allowNone: boolean): ScopeValue | null {
  if (branchIds.length || warehouseIds.length) return { branchIds: [...branchIds], warehouseIds: [...warehouseIds], includeInactive };
  return allowNone ? { branchIds: [], warehouseIds: [], includeInactive, none: true } : null;
}

/**
 * Tri-state of a node.
 * @bizcity-role CTR UIX
 */
export type CheckState = 'on' | 'off' | 'mixed';

/**
 * Tree indexed by parent. A node whose parent is not in the list is a root.
 * @bizcity-role CTR UIX
 */
export interface ScopeTree { byId: Map<string, ScopeNode>; children: Map<string | null, ScopeNode[]> }

/**
 * Index branch nodes (warehouses are a separate list).
 * @bizcity-role UIX
 */
export function buildScopeTree(nodes: readonly ScopeNode[]): ScopeTree {
  const byId = new Map(nodes.filter((n) => n.kind === 'branch').map((n) => [n.id, n]));
  const children = new Map<string | null, ScopeNode[]>();
  for (const n of byId.values()) {
    const p = n.parentId && byId.has(n.parentId) && n.parentId !== n.id ? n.parentId : null;
    (children.get(p) ?? children.set(p, []).get(p)!).push(n);
  }
  return { byId, children };
}

/**
 * A node and everything below it (cycle-safe).
 * @bizcity-role UIX FND
 */
export function subtreeIds(tree: ScopeTree, id: string): string[] {
  const out: string[] = []; const seen = new Set<string>(); const stack = [id];
  while (stack.length) {
    const x = stack.pop()!;
    if (seen.has(x)) continue;
    seen.add(x); out.push(x);
    for (const c of tree.children.get(x) ?? []) stack.push(c.id);
  }
  return out;
}

const eligible = (n: ScopeNode | undefined, includeInactive: boolean) => !!n && (includeInactive || n.active);

/**
 * `on` when the node and all its eligible descendants are selected, `off` when none is, `mixed` otherwise.
 * @bizcity-role UIX
 */
export function checkState(tree: ScopeTree, selected: ReadonlySet<string>, id: string, includeInactive: boolean): CheckState {
  const ids = subtreeIds(tree, id).filter((x) => x === id || eligible(tree.byId.get(x), includeInactive));
  const on = ids.filter((x) => selected.has(x)).length;
  return on === 0 ? 'off' : on === ids.length ? 'on' : 'mixed';
}

/** Recompute every ancestor of `id` inside `next`: selected exactly when all its eligible (or already selected) children are. */
function syncAncestors(tree: ScopeTree, next: Set<string>, id: string, includeInactive: boolean): void {
  const seen = new Set<string>([id]);
  for (let p = tree.byId.get(id)?.parentId; p && tree.byId.has(p) && !seen.has(p); p = tree.byId.get(p)?.parentId) {
    seen.add(p);
    const kids = (tree.children.get(p) ?? []).filter((c) => eligible(c, includeInactive) || next.has(c.id));
    if (kids.length && kids.every((c) => next.has(c.id))) next.add(p); else next.delete(p);
  }
}

/**
 * Parent ⇔ children rule. Checking a node checks its eligible subtree; unchecking removes the whole subtree (inactive included).
 * An ancestor is selected exactly when all its eligible children are selected.
 * @bizcity-role UIX GRD
 */
export function toggleNode(tree: ScopeTree, selected: ReadonlySet<string>, id: string, includeInactive: boolean): Set<string> {
  const next = new Set(selected);
  const turnOn = checkState(tree, selected, id, includeInactive) !== 'on';
  for (const x of subtreeIds(tree, id)) {
    if (!turnOn) next.delete(x);
    else if (x === id || eligible(tree.byId.get(x), includeInactive)) next.add(x);
  }
  syncAncestors(tree, next, id, includeInactive);
  return next;
}

/**
 * One visible row of the tree.
 * @bizcity-role CTR UIX
 */
export interface ScopeRow { node: ScopeNode; level: number; open: boolean; hasChildren: boolean }

const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

/**
 * Rows to draw. Searching keeps the ancestor path and opens it; "active only" hides inactive nodes unless an active one is below.
 * Neither searching nor expanding changes the selection.
 * @bizcity-role UIX
 */
export function visibleRows(tree: ScopeTree, o: { expanded: ReadonlySet<string>; query?: string; includeInactive: boolean }): ScopeRow[] {
  const q = plain((o.query ?? '').trim());
  const keep = new Set<string>();
  const walk = (n: ScopeNode, seen: Set<string>): boolean => {
    if (seen.has(n.id)) return false;
    seen.add(n.id);
    let below = false;
    for (const c of tree.children.get(n.id) ?? []) below = walk(c, seen) || below;
    const self = eligible(n, o.includeInactive) && (!q || plain(`${n.code} ${n.name}`).includes(q));
    if (self || below) keep.add(n.id);
    return self || below;
  };
  const seen = new Set<string>();
  for (const r of tree.children.get(null) ?? []) walk(r, seen);
  const out: ScopeRow[] = [];
  const add = (n: ScopeNode, level: number) => {
    if (!keep.has(n.id)) return;
    const kids = (tree.children.get(n.id) ?? []).filter((c) => keep.has(c.id));
    const open = !!q || o.expanded.has(n.id);
    out.push({ node: n, level, open: kids.length > 0 && open, hasChildren: kids.length > 0 });
    if (open) for (const c of kids) add(c, level + 1);
  };
  for (const r of tree.children.get(null) ?? []) add(r, 1);
  return out;
}

/**
 * True when a node's code or name contains the query (accent-insensitive).
 * @bizcity-role UIX FND
 */
export const matchesQuery = (n: ScopeNode, query: string): boolean => plain(`${n.code} ${n.name}`).includes(plain(query.trim()));

/** One node brought to the wanted state by clicks (a mixed node needs two to end up unchecked). */
function setNode(tree: ScopeTree, selected: Set<string>, id: string, o: { includeInactive: boolean; on: boolean }): Set<string> {
  const n = tree.byId.get(id);
  if (!n || (o.on && !eligible(n, o.includeInactive))) return selected;
  let next = selected;
  for (let click = 0; click < 2 && checkState(tree, next, id, o.includeInactive) !== (o.on ? 'on' : 'off'); click++) next = toggleNode(tree, next, id, o.includeInactive);
  return next;
}

/**
 * Select (or with `on: false` unselect) every node in `ids`, by the same parent ⇔ children rule as a click.
 * The caller says what "all" means: the nodes matching the search, or everything allowed.
 * @bizcity-role UIX
 */
export function selectAll(tree: ScopeTree, selected: ReadonlySet<string>, ids: readonly string[], o: { includeInactive: boolean; on?: boolean }): Set<string> {
  const want = { includeInactive: o.includeInactive, on: o.on ?? true };
  return ids.reduce((set, id) => setNode(tree, set, id, want), new Set(selected));
}

/**
 * Trigger label parts: `all` when every eligible branch is selected (name of the single root when there is one), else counts.
 * @bizcity-role UIX
 */
export function scopeSummary(tree: ScopeTree, v: ScopeValue): { all: boolean; none?: true; root?: string; branches: number; warehouses: number } {
  if (v.none) return { all: false, none: true, branches: 0, warehouses: 0 }; // chỉ có khoá none khi không chọn — kết quả cũ giữ nguyên hình
  const ids = [...tree.byId.values()].filter((n) => eligible(n, v.includeInactive)).map((n) => n.id);
  const picked = new Set(v.branchIds);
  const roots = tree.children.get(null) ?? [];
  return {
    all: ids.length > 0 && ids.every((i) => picked.has(i)),
    root: roots.length === 1 ? roots[0]!.code : undefined,
    branches: v.branchIds.length, warehouses: v.warehouseIds.length,
  };
}
