// @bizcity-layer T testing
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-18 01:29 PM Johnny Chu - Chu Hoàng Anh] ONE-SILK ATM-2 — Adaptive Test Memory bước (b): chọn bóng — Trust Silk đề xuất tệp bị ảnh hưởng / có thể hoãn, nhưng lượt vẫn chạy đủ để đối chiếu; không bỏ tệp nào
import { spawnSync } from 'node:child_process';
import { canonicalJson, sha256Of } from '../evidence/index.js';
import type { FileOutcome } from './report.js';
import type { ImpactedFile, PlanShadow, TrustSilkSource } from './plan-memory.js';

export type { ImpactedFile, PlanShadow } from './plan-memory.js';

/**
 * Files changed between the merge base of `since` and HEAD, plus uncommitted changes, relative to the repo root.
 * @bizcity-role TST
 */
export function changedFiles(repoRoot: string, since: string): { commit: string; files: string[] } {
  const git = (...args: string[]): string => {
    const p = spawnSync('git', ['-C', repoRoot, ...args], { encoding: 'utf8', windowsHide: true });
    if (p.status !== 0) throw new Error(`shadow: git ${args[0]} failed: ${(p.stderr || '').trim().slice(0, 200)}`);
    return p.stdout;
  };
  const commit = git('merge-base', since, 'HEAD').trim();
  const lines = [git('diff', '--name-only', commit), git('ls-files', '--others', '--exclude-standard')].join('\n');
  const files = [...new Set(lines.split(/\r?\n/).map((l) => l.trim().replace(/\\/g, '/')).filter(Boolean))].sort();
  return { commit, files };
}

/**
 * Propose which planned test files a change touches. A test file is impacted when it changed itself, or when a
 * Trust Silk names both it and a changed file (or the Silk file itself changed). Everything else is deferred.
 * Changed files that are neither test files nor named by any Silk are `unmapped`: then the proposal is not confident.
 * @bizcity-role TST
 * @bizcity-use Khi cần đề xuất tệp test bị ảnh hưởng bởi một thay đổi (test impact analysis, shadow selection) mà vẫn chạy đủ để kiểm đề xuất.
 */
export function shadowSelect(files: string[], silks: TrustSilkSource[], appPrefix: string, change: { since: string; commit: string; files: string[] }): PlanShadow {
  const local = (ref: string): string | null => (!appPrefix ? ref : ref.startsWith(`${appPrefix}/`) ? ref.slice(appPrefix.length + 1) : null);
  const planned = new Set(files);
  const inPlan = (ref: string): string | null => { const f = local(ref); return f && planned.has(f) ? f : null; };
  const impacted = new Map<string, ImpactedFile>();
  const hit = (file: string, reason: string): void => {
    const r = impacted.get(file) ?? { file, reasons: [] };
    if (!r.reasons.includes(reason)) r.reasons.push(reason);
    impacted.set(file, r);
  };
  for (const c of change.files) { const f = inPlan(c); if (f) hit(f, 'changed'); }
  const mapped = new Set<string>();
  for (const s of silks) {
    const why = silkReason(s, new Set(change.files), mapped);
    if (!why) continue;
    for (const f of s.refs.map(inPlan)) if (f) hit(f, why);
  }
  const unmapped = change.files.filter((c) => !mapped.has(c) && !inPlan(c));
  const list = [...impacted.values()].sort((a, b) => (a.file < b.file ? -1 : 1));
  const body = {
    basis: 'trust-silk' as const, since: change.since, since_commit: change.commit, changed: change.files,
    impacted: list, deferred: files.length - list.length, unmapped, confident: unmapped.length === 0,
  };
  return { ...body, digest: sha256Of(canonicalJson(body)) };
}

// một Silk chạm thay đổi khi chính nó đổi hoặc nó nêu một tệp đổi; ghi lại tệp đổi nào đã có Silk nêu
function silkReason(s: TrustSilkSource, changed: Set<string>, mapped: Set<string>): string | null {
  const silkChanged = changed.has(s.path);
  const touched = s.refs.filter((r) => changed.has(r));
  if (silkChanged) mapped.add(s.path);
  for (const r of touched) mapped.add(r);
  if (!silkChanged && !touched.length) return null;
  return `${s.id}@${s.version} (${silkChanged ? 'Silk changed' : touched.slice(0, 3).join(', ')})`;
}

/**
 * Add a shadow selection to a full plan. Files, order and batches are unchanged; only the proposal is recorded.
 * @bizcity-role TST
 */
export function shadowPlan<P extends { scope: string; plan_digest: string }>(plan: P, shadow: PlanShadow): P & { shadow: PlanShadow } {
  if (plan.scope !== 'full') throw new Error('shadow: only a full plan can carry a shadow selection');
  const { plan_digest: _old, ...rest } = plan;
  const base = { ...rest, shadow };
  return { ...base, plan_digest: sha256Of(canonicalJson(base)) } as unknown as P & { shadow: PlanShadow };
}

/** What the full run says about the proposal: failing files the proposal would have deferred are misses. */
export interface ShadowOutcome { impacted: number; deferred: number; failed: number; caught: string[]; missed: string[] }

/**
 * Compare the proposal with the files that failed in the full run.
 * @bizcity-role TST
 */
export function shadowOutcome(shadow: PlanShadow, outcomes: FileOutcome[]): ShadowOutcome {
  const impacted = new Set(shadow.impacted.map((i) => i.file));
  const failed = [...new Set(outcomes.filter((o) => o.failed).map((o) => o.file))].sort();
  return {
    impacted: impacted.size, deferred: shadow.deferred, failed: failed.length,
    caught: failed.filter((f) => impacted.has(f)), missed: failed.filter((f) => !impacted.has(f)),
  };
}
