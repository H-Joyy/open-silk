// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 11:31 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-09b — biên nhận theo app cho bảng chỉ số: kế hoạch `bizcity upgrade plan --out`.
//   Chỉ nhận kế hoạch tin được: đúng khuôn, digest tính lại khớp (sửa tay ⇒ loại), cây git sạch ở một commit, một kế hoạch cho mỗi app.
//   Kế hoạch bị loại không bao giờ thành số đo; lý do loại được in ra. Không có biên nhận nào ⇒ chỉ số vẫn UNKNOWN có lý do.
import { PLAN_FORMAT, planDigest } from './upgrade.mjs';

export const PLAN_SOURCE = '`bizcity upgrade plan --out` receipts (digest re-checked)';
const INSTRUCTION_CODES = new Set(['UIU_AGENTS_MISSING', 'UIU_BLOCK_MISSING', 'UIU_BLOCK_BROKEN', 'UIU_BLOCK_DRIFT']);

/** Luật nhận kế hoạch theo thứ tự: [hỏng khi, lý do]. */
const REJECT_RULES = [
  [(p) => !p || typeof p !== 'object', () => 'not a JSON object'],
  [(p) => p.format !== PLAN_FORMAT, (p) => `format ${JSON.stringify(p.format)} ≠ ${PLAN_FORMAT}`],
  [(p) => p.digest !== planDigest(p), () => 'digest does not match the content (edited after it was written)'],
  [(p) => !p.git?.available || !p.git.head, () => 'not planned in a git work tree'],
  [(p) => !p.git.clean, (p) => `planned on a dirty tree (${p.git.changed} uncommitted) — not a commit`],
  [(p) => !p.dimensions || typeof p.dimensions !== 'object', () => 'no dimensions'],
];
/** Vì sao một kế hoạch không dùng được; null khi dùng được. */
function rejectWhy(p) {
  const hit = REJECT_RULES.find(([bad]) => bad(p));
  return hit ? hit[1](p) : null;
}
const appKey = (p) => `${p.app?.name ?? '?'}${p.git?.subfolder && p.git.subfolder !== '.' ? `/${p.git.subfolder}` : ''}`;

/** `items` = [{ file, plan }] (plan = JSON đã đọc, hoặc null). Trả { accepted: [{ file, app, head, target, digest, plan }], rejected: [{ file, reason }] }. */
export function planReceipts(items = []) {
  const accepted = []; const rejected = [];
  for (const { file, plan } of items) {
    const why = rejectWhy(plan);
    if (why) { rejected.push({ file, reason: why }); continue; }
    accepted.push({ file, app: appKey(plan), head: plan.git.head, target: plan.target ?? null, digest: plan.digest, plan });
  }
  const seen = new Map();
  for (const a of accepted) seen.set(a.app, (seen.get(a.app) ?? 0) + 1);
  const dup = accepted.filter((a) => seen.get(a.app) > 1);
  for (const a of dup) rejected.push({ file: a.file, reason: `more than one plan for app ${a.app} — give one per app` });
  return { accepted: accepted.filter((a) => seen.get(a.app) === 1), rejected };
}

const measured = (value, extra) => ({ status: 'MEASURED', value, source: PLAN_SOURCE, ...extra });
const unknown = (reason) => ({ status: 'UNKNOWN', value: null, source: PLAN_SOURCE, reason });
const perApp = (acc, fn) => acc.map((a) => ({ app: a.app, head: a.head.slice(0, 12), ...fn(a.plan) }));
const pctOf = (num, den) => Math.round((num / den) * 1000) / 10;

/** Core/Tool Pin Drift: số phát hiện ghim của chiều software_runtime; app không có ghim lõi (BLOCKED) ⇒ UNKNOWN. */
function pinDrift(acc) {
  const blocked = acc.filter((a) => a.plan.dimensions.software_runtime?.state !== 'CONFIGURED' && a.plan.dimensions.software_runtime?.state !== 'DRIFT');
  if (blocked.length) return unknown(`software_runtime not assessed for ${blocked.map((a) => a.app).join(', ')}`);
  const apps = perApp(acc, (p) => ({ findings: p.dimensions.software_runtime.findings.length }));
  return measured(apps.reduce((n, a) => n + a.findings, 0), { apps });
}
/** Managed Instruction Drift: khối quản lý thiếu / hỏng / lệch mẫu ĐÃ GHIM. Không so được (không hồ sơ, checkout trôi) ⇒ UNKNOWN. */
function instructionDrift(acc) {
  const unpinned = acc.filter((a) => { const r = a.plan.dimensions.agent_runtime?.reference; return !r || r.error || !r.pinned; });
  if (unpinned.length) return unknown(`managed block not compared with the pinned template for ${unpinned.map((a) => a.app).join(', ')} (plan with --release or the pinned Platform)`);
  const apps = perApp(acc, (p) => ({ findings: p.dimensions.agent_runtime.findings.filter((f) => INSTRUCTION_CODES.has(f.code)).length }));
  return measured(apps.reduce((n, a) => n + a.findings, 0), { apps });
}
/** Verified Inheritance Coverage: chiều áp dụng (≠ NOT_APPLICABLE); CONFIGURED và VERIFIED báo riêng (README §12). */
function coverage(acc) {
  let den = 0; let configured = 0; let verified = 0;
  for (const a of acc) for (const d of Object.values(a.plan.dimensions)) {
    if (d.state === 'NOT_APPLICABLE') continue;
    den += 1; if (d.state === 'CONFIGURED') configured += 1; if (d.state === 'VERIFIED') verified += 1;
  }
  if (!den) return unknown('no applicable dimension in the receipts — denominator is zero');
  return measured({ num: verified, den, pct: pctOf(verified, den) }, { configured: { num: configured, den, pct: pctOf(configured, den) }, note: 'a read-only plan never says VERIFIED; verified needs apply + verify receipts' });
}

/** Ba chỉ số README §12 tính từ kế hoạch nhận được; không có kế hoạch nào ⇒ null (giữ lý do "chưa nối"). */
export function planMetrics(receipts) {
  if (!receipts.accepted.length) return null;
  return { verified_inheritance_coverage: coverage(receipts.accepted), pin_drift: pinDrift(receipts.accepted), managed_instruction_drift: instructionDrift(receipts.accepted) };
}
