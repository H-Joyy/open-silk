// @bizcity-layer T testing
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-13 02:19 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 ATR-03 — đọc reporter JSON CÓ SẴN của Vitest: từng tệp + số ca; không đọc được ⇒ null (không đoán)
import path from 'node:path';
import type { CaseCounts } from '../evidence/index.js';

/** Terminal outcome of one test file. */
export interface FileOutcome { file: string; failed: boolean; passed: number; failures: number; skipped: number; todo: number }

interface VitestFile { name?: unknown; status?: unknown; assertionResults?: { status?: unknown }[] }

function outcomeOf(raw: VitestFile, appDir: string): FileOutcome | null {
  if (typeof raw.name !== 'string' || !Array.isArray(raw.assertionResults)) return null;
  const n = (status: string): number => raw.assertionResults!.filter((a) => a.status === status).length;
  const passed = n('passed'); const failures = n('failed'); const todo = n('todo');
  return {
    file: path.relative(appDir, raw.name).split(path.sep).join('/'),
    failed: raw.status !== 'passed' || failures > 0,
    passed, failures, todo, skipped: raw.assertionResults.length - passed - failures - todo,
  };
}

/**
 * Per-file outcomes from a Vitest JSON report, or null when the report is not readable.
 * @bizcity-role TST
 * @bizcity-use Khi cần đọc báo cáo JSON của Vitest (vitest json reporter) để biết từng tệp test đạt hay đỏ.
 */
export function parseVitestFiles(text: string, appDir: string): FileOutcome[] | null {
  let data: { testResults?: VitestFile[] };
  try { data = JSON.parse(text) as { testResults?: VitestFile[] }; } catch { return null; }
  if (!Array.isArray(data.testResults)) return null;
  const files = data.testResults.map((f) => outcomeOf(f, appDir));
  return files.every((f) => f !== null) ? (files as FileOutcome[]) : null;
}

/**
 * Case counts over some file outcomes.
 * @bizcity-role TST
 */
export function caseCounts(files: FileOutcome[]): CaseCounts {
  const sum = (key: 'passed' | 'failures' | 'skipped' | 'todo'): number => files.reduce((a, f) => a + f[key], 0);
  const c = { passed: sum('passed'), failed: sum('failures'), skipped: sum('skipped'), todo: sum('todo'), cancelled: 0 };
  return { level: 'case', total: c.passed + c.failed + c.skipped + c.todo, ...c };
}
