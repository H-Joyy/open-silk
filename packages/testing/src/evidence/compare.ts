// [2026-12-16 11:49 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-06a — so lượt nền (baseline) với lượt mới (candidate) theo TỪNG ca hỏng, trong cùng sổ bizcity_verification_run@1:
//   mới hỏng (NEW) · hỏng sẵn vẫn hỏng (EXISTING, vẫn hiện, không giấu) · đã hết hỏng (FIXED). Thiếu danh sách ca (chỉ có số đếm), lượt hỏng sổ, lượt không chốt
//   hay hai lượt khác lệnh ⇒ UNKNOWN — không bao giờ so bằng số đếm rồi kết luận đạt. Không ghi gì: phép so là phép đọc.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { runDir, verifyRun, type Manifest } from './store.js';

/**
 * Verdict of comparing two runs: CLEAR (no new failure), REGRESSION (a case fails now that did not fail in the baseline) or UNKNOWN (cannot tell).
 * @bizcity-role TST CTR
 */
export interface Comparison {
  status: 'CLEAR' | 'REGRESSION' | 'UNKNOWN';
  baseline: string; candidate: string;
  /** Hai lượt có cùng đầu vào đã kiểm (commit, lock, lệnh) hay không; null = không biết. */
  input: { same_commit: boolean | null; same_lock: boolean | null; same_command: boolean };
  new: string[]; existing: string[]; fixed: string[];
  reasons: string[];
}

const unxml = (s: string): string => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const attr = (tag: string, k: string): string | null => { const m = new RegExp(`\\s${k}="([^"]*)"`).exec(tag); return m ? unxml(m[1] as string) : null; };
const base = (f: string | null): string => (f ? f.replace(/\\/g, '/').split('/').pop() ?? f : '?');

interface Walk { out: Set<string>; suites: string[]; open: string | null }
interface Tag { close: boolean; rest: string; self: boolean }
const ON_TAG = {
  testsuite: (st: Walk, t: Tag): void => { if (t.close) st.suites.pop(); else if (!t.self) st.suites.push(attr(t.rest, 'name') ?? '?'); },
  testcase: (st: Walk, t: Tag): void => {
    if (t.close) { st.open = null; return; }
    const id = [base(attr(t.rest, 'file') ?? attr(t.rest, 'classname')), ...st.suites, attr(t.rest, 'name') ?? '?'].join(' › '); // vitest: tệp nằm ở classname
    if (attr(t.rest, 'failure') !== null) st.out.add(id);
    st.open = t.self ? null : id;
  },
  failure: (st: Walk, t: Tag): void => { if (!t.close && st.open) st.out.add(st.open); },
  error: (st: Walk, t: Tag): void => { if (!t.close && st.open) st.out.add(st.open); }, // [2026-12-16 12:27 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-06b — JUnit chuẩn: <error> cũng là ca hỏng
};

/**
 * Failed case ids in a JUnit report (node:test or standard, e.g. vitest): `<file name> › <suite> › … › <case>` (file name only, so ids match across machines). null = not a JUnit report.
 * @bizcity-role TST
 */
export function failedCases(xml: string): string[] | null {
  if (!/<testsuites[\s>]/.test(xml)) return null;
  const st: Walk = { out: new Set<string>(), suites: [], open: null };
  for (const m of xml.matchAll(/<(\/?)(testsuite|testcase|failure|error)\b((?:[^>"]|"[^"]*")*?)(\/?)>/g)) {
    const [, close, tag, rest, self] = m as unknown as [string, string, string, string, string];
    ON_TAG[tag as keyof typeof ON_TAG](st, { close: !!close, rest, self: !!self });
  }
  return [...st.out].sort();
}

function load(root: string, id: string): { m?: Manifest; failed?: string[] | null; why?: string } {
  const v = verifyRun(root, id);
  if (!v.ok) return { why: `${id}: ${v.problems.map((p) => p.code).join(', ') || 'not verified'}` };
  const m = JSON.parse(readFileSync(path.join(runDir(root, id), 'manifest.json'), 'utf8')) as Manifest;
  if (!['PASS', 'FAIL'].includes(m.status)) return { m, why: `${id}: status ${m.status} — no case list to compare` };
  const junit = (m.artifacts ?? []).find((a: { path: string }) => a.path.endsWith('junit.xml'));
  const file = junit ? path.join(runDir(root, id), junit.path) : null;
  if (!file || !existsSync(file)) return { m, why: `${id}: no JUnit report — counts alone cannot tell which cases failed (record with --report-file)` };
  const failed = failedCases(readFileSync(file, 'utf8'));
  return failed ? { m, failed } : { m, why: `${id}: JUnit report unreadable` };
}

const eq = (a: unknown, b: unknown): boolean | null => (a == null || b == null ? null : a === b);

/**
 * Compare a baseline run with a candidate run of the same command. Read-only. A candidate that failed with no failed case in its report is UNKNOWN (cases may not have run).
 * @bizcity-role TST CTR
 * @bizcity-use Khi cần biết lượt kiểm mới có làm hỏng ca nào vốn đạt ở lượt nền hay không, mà vẫn thấy đủ các ca hỏng sẵn.
 */
export function compareRuns(root: string, baseline: string, candidate: string): Comparison {
  const b = load(root, baseline); const c = load(root, candidate);
  const input = inputOf(b.m, c.m);
  const reasons = reasonsOf(b, c, input.same_command, { baseline, candidate });
  const bf = new Set(b.failed ?? []); const cf = new Set(c.failed ?? []);
  const res = { baseline, candidate, input, new: [...cf].filter((x) => !bf.has(x)), existing: [...cf].filter((x) => bf.has(x)), fixed: [...bf].filter((x) => !cf.has(x)), reasons };
  if (reasons.length) return { ...res, status: 'UNKNOWN' };
  return { ...res, status: res.new.length ? 'REGRESSION' : 'CLEAR' };
}
type Loaded = ReturnType<typeof load>;
const pickInput = (m: Manifest | undefined): { commit?: string; lock?: string; command: string | null } => ({ commit: m?.source?.commit, lock: m?.source?.lock_digest, command: m ? JSON.stringify(m.recipe?.command) : null });
function inputOf(bm: Manifest | undefined, cm: Manifest | undefined): Comparison['input'] {
  const b = pickInput(bm); const c = pickInput(cm);
  return { same_commit: eq(b.commit, c.commit), same_lock: eq(b.lock, c.lock), same_command: b.command !== null && b.command === c.command };
}
// [2026-12-18 01:40 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-07b — lượt mới FAIL mà báo cáo KHÔNG có ca hỏng nào: lệnh hỏng ở chỗ báo cáo không ghi (worker test sập, lỗi ngoài ca) ⇒
//   có thể có ca chưa chạy, nên không biết ⇒ UNKNOWN, không CLEAR. Lượt NỀN như vậy thì không đổi: ca nền thiếu chỉ làm ca hỏng mới bị tính là NEW (phía an toàn).
const incomplete = (x: Loaded, id: string): string | null =>
  x.m?.status === 'FAIL' && x.failed?.length === 0 ? `${id}: the command failed (exit ${x.m.exit_code ?? '?'}) but its report has no failed case — some cases may not have run (e.g. a crashed test worker)` : null;
function reasonsOf(b: Loaded, c: Loaded, sameCommand: boolean, ids: { baseline: string; candidate: string }): string[] {
  const reasons = [b.why, c.why, incomplete(c, ids.candidate)].filter((x): x is string => !!x);
  if (b.m && c.m && !sameCommand) reasons.push('the two runs executed different commands — not comparable');
  if (ids.baseline === ids.candidate) reasons.push('baseline and candidate are the same run');
  return reasons;
}
