// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 01:24 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b — cổng đóng phase (chủ dự án 16/12: "No verified Native Contributor Intake → no PHASE-009 completion").
//   can_close_phase_009 = các cổng bắt buộc đã có ĐẠT (báo cáo `bizcity release check` 7/7 trên đúng commit lõi) && UIU-05b PASS (intake.gate của Platform, ghim).
//   Đóng cửa khi thiếu: không có báo cáo, khuôn lạ, digest không khớp, cohort khác bản đã đóng băng ⇒ KHÔNG đủ điều kiện. Điểm Trust cao, 7/7 kỹ thuật
//   hay 100 % test công cụ không thay được UIU-05b. Lệnh chỉ đọc: không đóng phase, không tag, không phát hành — kết quả là đầu vào cho quyết định của chủ.
import { createHash } from 'node:crypto';
import { canonical } from './upgrade.mjs';
import { REPORT_SCHEMA, RELEASE_STEPS } from './release-gate.mjs';

export const PHASE_CLOSE_SCHEMA = 'bizcity_phase_close@1';
export const INTAKE_SCHEMA = 'bizcity_native_intake_gate@1';
export const CLOSABLE_PHASES = Object.freeze(['PHASE-009']);
const ELIGIBLE_NOTE = 'eligible for the owner\'s closure decision — this command closes nothing, tags nothing and publishes nothing';

const sha = (v) => `sha256:${createHash('sha256').update(canonical(v)).digest('hex')}`;
const isObj = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const verdict = (errors, unknown) => ({ status: errors.length ? (unknown ? 'UNKNOWN' : 'FAIL') : 'PASS', errors });

/** Lõi mà báo cáo release check được làm từ (SC-UC-7 › provenance). */
const provenance = (rep) => rep.findings?.find((f) => f.id === 'SC-UC-7' && isObj(f.evidence))?.evidence ?? {};
const reportCore = (rep) => provenance(rep).core_commit ?? null;
const RELEASE_RULES = [
  (rep) => rep.schema === REPORT_SCHEMA && rep.tool === 'release-check' ? null : `not a release check report (${REPORT_SCHEMA}, tool release-check)`,
  (rep) => rep.verdict === 'ĐẠT' ? null : `release check verdict is ${JSON.stringify(rep.verdict)}, not ĐẠT`,
  (rep) => {
    const got = new Map((Array.isArray(rep.checks) ? rep.checks : []).map((c) => [c.id, c.status]));
    const open = RELEASE_STEPS.map((s) => s.id).filter((id) => got.get(id) !== 'pass');
    return open.length ? `release steps not PASS: ${open.join(', ')} (SKIP is never PASS)` : null;
  },
  (rep, core) => (reportCore(rep) && reportCore(rep) === core ? null : `release check report was made from core ${reportCore(rep) ?? '(none)'}, not ${core}`),
  (rep, _core, profile) => (provenance(rep).source_profile_digest === profile ? null : 'release check report was made with another inheritance profile than this core carries'),
];
/** Cổng bắt buộc sẵn có: báo cáo `bizcity release check` của đúng commit lõi. Không có ⇒ UNKNOWN. */
export function requiredGates(report, coreCommit, profileDigest) {
  if (!isObj(report)) return verdict(['no release check report — run bizcity release check --out <file> on this core commit'], true);
  return verdict(RELEASE_RULES.map((rule) => rule(report, coreCommit, profileDigest)).filter(Boolean), false);
}

const INTAKE_RULES = [
  (g) => (g.schema_version === INTAKE_SCHEMA ? null : `intake gate output is not ${INTAKE_SCHEMA}`),
  (g) => { const { digest, ...body } = g; return digest === sha(body) ? null : 'intake gate digest does not match its content (edited or truncated)'; },
  (g, cohort) => (g.cohort_digest === sha(cohort) ? null : 'intake gate result is for another cohort than the frozen one'),
];
const GATE_STATES = ['PASS', 'FAIL', 'BLOCKED', 'UNKNOWN'];
const unmet = (g) => { const c = (Array.isArray(g.criteria) ? g.criteria : []).filter((x) => x?.status !== 'PASS').map((x) => x?.id); return c.length ? ` (criteria not met: ${c.join(', ')})` : ''; };
/** UIU-05b: kết quả intake.gate của Platform trên cohort đã đóng băng. Không có kết quả / không có cohort ⇒ UNKNOWN. */
export function intakeVerdict(intake, cohort) {
  if (!isObj(cohort)) return verdict(['no frozen cohort'], true);
  if (!isObj(intake)) return verdict(['no UIU-05b result — the pinned intake.gate did not run or did not print JSON'], true);
  const broken = INTAKE_RULES.map((rule) => rule(intake, cohort)).filter(Boolean);
  if (broken.length) return { status: 'FAIL', errors: broken }; // kết quả không tin được: sai khuôn, sửa tay, cohort khác
  const status = GATE_STATES.includes(intake.status) ? intake.status : 'UNKNOWN';
  return { status, errors: status === 'PASS' ? [] : [`UIU-05b is ${JSON.stringify(intake.status)}, not PASS${unmet(intake)}`] };
}

/** Kết quả intake.gate tin được (đúng khuôn, digest khớp, đúng cohort) — chỉ khi đó số đo của nó mới được đọc (UIU-09). */
export const intakeTrusted = (intake, cohort) => isObj(intake) && isObj(cohort) && INTAKE_RULES.every((rule) => rule(intake, cohort) === null);
/** Dữ liệu kèm của cổng UIU-05b (để UIU-09 đọc): digest và số đo của bộ chấm, hoặc null. */
const intakeFacts = (g) => (isObj(g) ? { digest: g.digest ?? null, metrics: g.metrics ?? null } : { digest: null, metrics: null });
/** Một cổng trong kết quả: id, trạng thái, lỗi (+ dữ liệu kèm). */
const gate = (id, v, extra = {}) => ({ id, status: v.status, errors: v.errors, ...extra });
/**
 * Quyết định đủ điều kiện đóng phase. `release`: báo cáo release check (JSON). `intake`: đầu ra intake.gate. `cohort`: cohort đã đóng băng.
 * `coreCommit`, `profileDigest`: commit lõi và băm hồ sơ kế thừa đang xét (báo cáo phải cùng cả hai). Đủ điều kiện ⇔ cả hai cổng PASS; mọi chỗ thiếu / lạ ⇒ không.
 */
export function phaseClosure({ phase = 'PHASE-009', release, intake, cohort, coreCommit, profileDigest }) {
  const gates = [
    gate('required-gates', requiredGates(release, coreCommit, profileDigest), { source: 'bizcity release check' }),
    gate('UIU-05b', intakeVerdict(intake, cohort), { source: 'intake.gate (bizcity-platform, pinned)', ...intakeFacts(intake) }),
  ];
  const eligible = CLOSABLE_PHASES.includes(phase) && gates.every((g) => g.status === 'PASS');
  const reasons = gates.flatMap((g) => g.errors.map((e) => `${g.id}: ${e}`));
  if (!CLOSABLE_PHASES.includes(phase)) reasons.unshift(`${phase} has no closure gate here (known: ${CLOSABLE_PHASES.join(', ')})`);
  return { schema: PHASE_CLOSE_SCHEMA, phase, core_commit: coreCommit ?? null, cohort_digest: isObj(cohort) ? sha(cohort) : null, eligible, gates, reasons, note: eligible ? ELIGIBLE_NOTE : 'the phase stays open' };
}

const MARK = { PASS: '✓', FAIL: '✗', BLOCKED: '!', UNKNOWN: '?' };
/** In cho người. */
export function renderClosure(r) {
  const lines = [`phase close-check — ${r.phase} @ ${String(r.core_commit).slice(0, 12)}`];
  for (const g of r.gates) {
    lines.push(`  ${MARK[g.status] ?? '?'} ${g.id.padEnd(15)} ${g.status}  (${g.source})`);
    for (const e of g.errors) lines.push(`      ${e}`);
  }
  lines.push(`${r.eligible ? 'ELIGIBLE' : 'NOT ELIGIBLE'} — ${r.note}`);
  return lines.join('\n');
}
