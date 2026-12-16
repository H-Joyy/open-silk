// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 08:09 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-06b — một bộ chuyển cho hook của app: so lượt nền (điểm rẽ nhánh với --base) với lượt mới
//   theo từng ca, trong cùng sổ bizcity_verification_run@1. Lượt nền: dùng lại lượt đã chốt ở đúng commit đó, cây sạch, cùng tên, cùng lệnh; chưa có thì
//   chạy trong worktree tách (không đụng thư mục đang làm), rồi gỡ worktree. Không so được ⇒ UNKNOWN, không bao giờ CLEAR. Không đổi cấu hình git nào.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { compareRuns, type Comparison } from './compare.js';
import { recordCommand, type RecordOptions } from './record.js';
import { redactCommand } from './redact.js';
import { listRuns, type Manifest } from './store.js';

/**
 * Options of {@link gateRun}: the recording options of the candidate run (the baseline uses the same), the git ref to compare against and an optional
 * setup command (e.g. `pnpm install --frozen-lockfile --prefer-offline`) run in the baseline worktree before the baseline; its output goes to stderr so `--json` stdout stays clean.
 * @bizcity-role TST CTR
 */
export interface GateOptions {
  record: Omit<RecordOptions, 'comparisonRunId' | 'cwd'>;
  base: string;
  cwd?: string;
  setup?: string;
}

/**
 * Verdict of {@link gateRun}. `baseline_reused` is true when a committed baseline at the same commit and command already existed.
 * @bizcity-role TST CTR
 */
export interface GateResult {
  status: Comparison['status'];
  base_commit: string | null;
  baseline: string | null;
  baseline_reused: boolean;
  candidate: string | null;
  comparison: Comparison | null;
  reasons: string[];
}

const git = (cwd: string, args: string[]): string | null => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
  return r.status === 0 ? r.stdout.trim() : null;
};
/** Thư mục chứa báo cáo JUnit phải có trước khi chạy (reporter của node:test không tự tạo). */
const record = (o: GateOptions, cwd: string, comparisonRunId?: string): ReturnType<typeof recordCommand> => {
  if (o.record.reportFile) mkdirSync(path.dirname(path.resolve(cwd, o.record.reportFile)), { recursive: true });
  return recordCommand({ ...o.record, cwd, ...(comparisonRunId ? { comparisonRunId } : {}) });
};
const unknown = (base_commit: string | null, reasons: string[], extra: Partial<GateResult> = {}): GateResult =>
  ({ status: 'UNKNOWN', base_commit, baseline: null, baseline_reused: false, candidate: null, comparison: null, reasons, ...extra });

/** Lệnh như sổ sẽ ghi (đã che đường dẫn theo cùng gốc với recordCommand) — để chỉ dùng lại lượt nền chạy đúng lệnh này. */
function commandKey(o: GateOptions, cwd: string): string {
  const gitRoot = git(cwd, ['rev-parse', '--show-toplevel']);
  return JSON.stringify(redactCommand(o.record.argv, { roots: [cwd, ...(gitRoot ? [gitRoot] : []), o.record.root] }));
}

/** Lượt nền đã chốt mới nhất ở đúng commit, cây sạch, cùng loại / tên / lệnh, kết quả PASS hoặc FAIL. */
export function findBaseline(o: GateOptions, commit: string, cwd: string): string | null {
  const want = { kind: o.record.kind, name: o.record.scope?.name, commit, command: commandKey(o, cwd) };
  const hit = listRuns(o.record.root).filter(({ manifest: m, status }) => (status === 'PASS' || status === 'FAIL') && !!m && sameInput(m, want));
  return hit.at(-1)?.run_id ?? null;
}
type Want = { kind: string; name: string | undefined; commit: string; command: string };
/** Cùng loại, tên, commit (cây sạch) và lệnh đã che đường dẫn. */
function sameInput(m: Manifest, w: Want): boolean {
  const src = m.source;
  return m.kind === w.kind && m.scope?.name === w.name && src?.commit === w.commit && src?.dirty === false && JSON.stringify(m.recipe?.command) === w.command;
}

/** Chạy lượt nền trong worktree tách ở `commit`; luôn gỡ worktree. Trả run_id, hoặc lý do không có lượt nền. */
async function buildBaseline(o: GateOptions, commit: string, cwd: string): Promise<{ id: string | null; why: string | null }> {
  const wt = mkdtempSync(path.join(tmpdir(), 'bizcity-gate-'));
  if (git(cwd, ['worktree', 'add', '--detach', wt, commit]) === null) { rmSync(wt, { recursive: true, force: true }); return { id: null, why: `cannot create a worktree at ${commit.slice(0, 12)}` }; }
  try {
    if (o.setup && spawnSync(o.setup, { cwd: wt, shell: true, stdio: ['ignore', 2, 2], windowsHide: true }).status !== 0) return { id: null, why: `baseline setup failed: ${o.setup}` };
    const r = await record(o, wt);
    return r.status === 'PASS' || r.status === 'FAIL' ? { id: r.run_id, why: null } : { id: null, why: `baseline run ${r.run_id} is ${r.status}, not PASS / FAIL` };
  } finally {
    git(cwd, ['worktree', 'remove', '--force', wt]);
    rmSync(wt, { recursive: true, force: true });
  }
}

/**
 * Baseline vs candidate for an app's dev hook: finds or runs the baseline at the merge-base with `base`, runs the candidate with
 * `relations.comparison_run_id`, and compares failed cases. CLEAR / REGRESSION / UNKNOWN as in compareRuns.
 * @bizcity-role TST CTR
 */
export async function gateRun(o: GateOptions): Promise<GateResult> {
  const cwd = path.resolve(o.cwd ?? process.cwd());
  const baseCommit = git(cwd, ['merge-base', 'HEAD', o.base]);
  if (!baseCommit) return unknown(null, [`no merge-base between HEAD and ${o.base}`]);
  const found = findBaseline(o, baseCommit, cwd);
  const built = found ? { id: found, why: null } : await buildBaseline(o, baseCommit, cwd);
  if (!built.id) return unknown(baseCommit, [built.why ?? 'no baseline']);
  const cand = await record(o, cwd, built.id);
  const comparison = compareRuns(o.record.root, built.id, cand.run_id);
  return { status: comparison.status, base_commit: baseCommit, baseline: built.id, baseline_reused: !!found, candidate: cand.run_id, comparison, reasons: comparison.reasons };
}
