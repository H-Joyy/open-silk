// @bizcity-layer T testing
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-17 09:19 AM Johnny Chu - Chu Hoàng Anh] ONE-SILK ATM-1 — Adaptive Test Memory bước (a): Trust Silk của chính repo xếp tệp test lên trước, phạm vi vẫn đủ; không cache, không bỏ tệp nào
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { canonicalJson, sha256Of } from '../evidence/index.js';
import { makeBatches, type TestPlan } from './plan.js';
import type { RunnerConfig } from './config.js';

/** One Trust Silk read from the repository, with what the ranking used from it. */
export interface TrustSilkSource {
  id: string;
  version: string;
  /** Commit the Silk is pinned to; empty when the Silk does not say. */
  commit: string;
  /** Path of the Silk file, relative to the repository root. */
  path: string;
  /** sha256 of the Silk file: the ranking is only valid for this exact text. */
  digest: string;
  /** Files the Silk names, relative to the repository root, without `#symbol`. */
  refs: string[];
  /** Known failures the Silk links (`Lỗi đã gặp` lines). */
  failures: number;
}

/** Why one test file was moved forward. */
export interface RankedFile { file: string; score: number; reasons: string[] }

/**
 * Provenance of a prioritised plan. Ordering only: every planned file still runs.
 * @bizcity-role TST CTR
 */
export interface PlanPriority {
  basis: 'trust-silk';
  silks: Omit<TrustSilkSource, 'refs'>[];
  ranked: RankedFile[];
  /** Silk refs that are not test files of this plan (tools, sources, other apps). */
  refs_outside_plan: number;
  digest: string;
}

const FRONT = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/;
const REF = /`([^`\s]+\/[^`\s]+?)(?:#[^`\s]*)?`/g;

function field(front: string, key: string): string {
  const m = new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(front);
  return m ? m[1]!.trim().replace(/^["']|["']$/g, '') : '';
}

/**
 * Trust Silks of one repository (`docs/silk/*.silk.md` with `kind: trust`). Business Silks are ignored.
 * @bizcity-role TST
 * @bizcity-use Khi cần đọc Trust Silk của repo làm bộ nhớ test (test impact, invariant, lỗi đã gặp) trước khi xếp tệp test.
 */
export function readTrustSilks(repoRoot: string, dir = 'docs/silk'): TrustSilkSource[] {
  const abs = path.join(repoRoot, dir);
  if (!existsSync(abs)) return [];
  const out: TrustSilkSource[] = [];
  for (const name of readdirSync(abs).filter((n) => n.endsWith('.silk.md')).sort()) {
    const text = readFileSync(path.join(abs, name), 'utf8');
    const front = FRONT.exec(text)?.[1];
    if (!front || field(front, 'kind') !== 'trust') continue;
    const body = text.slice(FRONT.exec(text)![0].length);
    const refs = [...new Set([...body.matchAll(REF)].map((m) => m[1]!.replace(/\\/g, '/')))].sort();
    const failures = body.split('\n').filter((l) => l.includes('Lỗi đã gặp')).length;
    out.push({ id: field(front, 'id'), version: field(front, 'version'), commit: field(front, 'commit'), path: `${dir}/${name}`, digest: sha256Of(text), refs, failures });
  }
  return out;
}

/**
 * Rank planned test files by the Trust Silks that name them: a file a Silk names scores 1, plus 2 for every known
 * failure the Silk links. Files no Silk names keep their place after the ranked ones; nothing is dropped.
 * @bizcity-role TST
 */
export function rankFiles(files: string[], silks: TrustSilkSource[], appPrefix: string): { ranked: RankedFile[]; outside: number } {
  const local = (ref: string): string | null => {
    if (!appPrefix) return ref;
    return ref.startsWith(`${appPrefix}/`) ? ref.slice(appPrefix.length + 1) : null;
  };
  const planned = new Set(files);
  const byFile = new Map<string, RankedFile>();
  let outside = 0;
  for (const s of silks) {
    for (const ref of s.refs) {
      const f = local(ref);
      if (!f || !planned.has(f)) { outside += 1; continue; }
      const r = byFile.get(f) ?? { file: f, score: 0, reasons: [] };
      r.score += 1 + 2 * s.failures;
      r.reasons.push(`${s.id}@${s.version}${s.failures ? ` (${s.failures} known failure${s.failures > 1 ? 's' : ''})` : ''}`);
      byFile.set(f, r);
    }
  }
  const ranked = [...byFile.values()].sort((a, b) => b.score - a.score || (a.file < b.file ? -1 : 1));
  return { ranked, outside };
}

/**
 * Reorder a full plan so files named by Trust Silks run first. Scope, files and digests of the tests are unchanged;
 * the plan records which Silk revision moved which file, so the order can be traced and replayed.
 * @bizcity-role TST
 * @bizcity-use Khi cần chạy trước các test có rủi ro / từng hỏng (test prioritization) mà vẫn chạy đủ phạm vi.
 */
export function prioritizePlan(plan: TestPlan, config: Pick<RunnerConfig, 'batchSize' | 'serial'>, silks: TrustSilkSource[], appPrefix: string): TestPlan {
  if (plan.scope !== 'full') throw new Error('priority: only a full plan can be prioritised');
  const { ranked, outside } = rankFiles(plan.files, silks, appPrefix);
  const first = ranked.map((r) => r.file);
  const order = [...first, ...plan.files.filter((f) => !first.includes(f))];
  const body = {
    basis: 'trust-silk' as const,
    silks: silks.map(({ refs: _refs, ...rest }) => rest),
    ranked, refs_outside_plan: outside,
  };
  const priority: PlanPriority = { ...body, digest: sha256Of(canonicalJson(body)) };
  const { plan_digest: _old, ...rest } = plan;
  const base = { ...rest, batches: makeBatches(order, config), priority };
  return { ...base, plan_digest: sha256Of(canonicalJson(base)) };
}
