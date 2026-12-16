// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 09:16 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-01a (ADR-0019 D2, D3, Q009-11) — hồ sơ kế thừa của một bản phát hành:
//   trường TUỲ CHỌN `inheritance` trong release-manifest.json (bizcity_release_manifest@1 không đổi nghĩa; bộ đọc cũ bỏ qua trường lạ — đã kiểm ở ADR-0019 D2).
//   Ghim Platform tooling / AgentLess bằng commit đầy đủ, mẫu khối chỉ dẫn bằng sha256, và liệt kê năng lực theo sáu chiều. Năng lực chỉ trỏ tới MÃ THAO TÁC
//   trong danh sách cho phép dưới đây (CLI tin cậy tự giữ) — hồ sơ không bao giờ mang chuỗi lệnh shell. Tệp này không phụ thuộc gì (release-check.mjs và upgrade.mjs cùng dùng).
//   Băm sha256 chỉ là toàn vẹn; nguồn gốc là liên kết thẻ ↔ commit (Q009-9) cho tới khi có chữ ký.

export const INHERITANCE_SCHEMA = 'bizcity_inheritance_profile@0';
/** ADR-0019 — sáu chiều kế thừa. */
export const DIMENSIONS = Object.freeze(['software_runtime', 'agent_runtime', 'neuralese', 'knowledge', 'trust', 'compatibility']);
/** Repo được phép làm nguồn của từng ghim. Thêm repo = sửa CLI qua PR, không phải sửa hồ sơ. */
export const TRUSTED_REPOS = Object.freeze({ platform_tooling: 'hoanganh8389/bizcity-platform', agentless: 'hoanganh8389/agentless-skill' });
export const APPLICABILITY = Object.freeze(['app', 'dev', 'release']);

/**
 * Danh sách thao tác cho phép (ADR-0019 D3, §4.1 "allowlisted operation registry"): mã → công cụ ở repo nào, đối số cố định. `<app>` là thư mục app do CLI điền.
 * Lát này chỉ KHAI BÁO; gọi thật (ở commit đã ghim, sau khi kiểm nguồn) là UIU-04 / UIU-06.
 */
export const OPERATIONS = Object.freeze({
  'release.check': { repo: 'open-silk', tool: 'bizcity upgrade plan --release', args: [] },
  'agents-block.preview': { repo: 'platform_tooling', tool: 'tools/agents-block.mjs', args: ['--repo', '<app>'] },
  'agents-block.write': { repo: 'platform_tooling', tool: 'tools/agents-block.mjs', args: ['--repo', '<app>', '--write'] },
  'silk.check': { repo: 'platform_tooling', tool: 'tools/silk.mjs', args: ['check'] },
  'silk.index': { repo: 'platform_tooling', tool: 'tools/silk.mjs', args: ['index'] },
  'silk.find': { repo: 'platform_tooling', tool: 'tools/silk.mjs', args: ['find', '<query>'] },
  'silk.dupes': { repo: 'platform_tooling', tool: 'tools/silk.mjs', args: ['dupes', '<query>'] },
  'silk.project': { repo: 'platform_tooling', tool: 'tools/silk.mjs', args: ['project', '<id>'] },
  'silk.reconcile': { repo: 'platform_tooling', tool: 'tools/silk.mjs', args: ['reconcile'] },
  'silk.stale': { repo: 'platform_tooling', tool: 'tools/silk.mjs', args: ['stale'] },
  'silk.gate': { repo: 'platform_tooling', tool: 'tools/silk.mjs', args: ['gate'] },
  'lint.check': { repo: 'platform_tooling', tool: 'tools/lint.mjs', args: ['check', '--repo', '<app>'] },
  'code-quality.check': { repo: 'platform_tooling', tool: 'tools/code-quality-check.mjs', args: ['check', '--repo', '<app>'] },
});

const HEX40 = /^[0-9a-f]{40}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;
const CAP_ID = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/;
const STANDARD = /^[a-z][a-z0-9_]*@\d+$/;
const isObj = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** So sánh semver (bản -beta đứng trước bản chính). null khi một bên sai khuôn. */
const sign = (d) => (d < 0 ? -1 : d > 0 ? 1 : 0);
/** [major, minor, patch, hạng bản (0 = tiền phát hành, 1 = chính), nhãn] */
const versionKey = (v) => { const m = SEMVER.exec(v ?? ''); return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] ? 0 : 1, m[4] ?? ''] : null; };
export function compareVersions(a, b) {
  const x = versionKey(a); const y = versionKey(b);
  if (!x || !y) return null;
  const i = x.findIndex((v, k) => v !== y[k]);
  return i < 0 ? 0 : i === 4 ? sign(x[4].localeCompare(y[4])) : sign(x[i] - y[i]);
}
/** `version` nằm trong [min, below) — dải lõi đã thử của Platform tooling. */
export const inTestedRange = (version, r) => compareVersions(version, r.min) >= 0 && compareVersions(version, r.below) < 0;

/** Đường dẫn tương đối kiểu posix, không `..`, không tuyệt đối, không ký tự lạ. */
export const safeRelPath = (p) => typeof p === 'string' && /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(p) && !p.split('/').includes('..');

function pinErrors(key, pin, { tag = false } = {}) {
  const at = `inheritance.${key}`;
  if (!isObj(pin)) return [`${at}: missing`];
  return [
    ...(pin.repo === TRUSTED_REPOS[key] ? [] : [`${at}.repo: ${pin.repo} is not the trusted source ${TRUSTED_REPOS[key]}`]),
    ...(HEX40.test(pin.commit ?? '') ? [] : [`${at}.commit: not a full 40-character commit`]),
    ...(!tag || /^v\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(pin.release ?? '') ? [] : [`${at}.release: not a release tag (vX.Y.Z)`]),
  ];
}
function rangeErrors(r) {
  const at = 'inheritance.platform_tooling.tested_core';
  if (!isObj(r)) return [`${at}: missing`];
  if (compareVersions(r.min, r.below) === null) return [`${at}: min / below must be versions`];
  return compareVersions(r.min, r.below) < 0 ? [] : [`${at}: min ${r.min} is not below ${r.below}`];
}
function templateErrors(t) {
  const at = 'inheritance.managed_templates';
  if (!isObj(t) || !isObj(t.agents_block)) return [`${at}.agents_block: missing`];
  const b = t.agents_block;
  return [
    ...(b.repo === 'platform_tooling' ? [] : [`${at}.agents_block.repo: must be platform_tooling`]),
    ...(safeRelPath(b.path) ? [] : [`${at}.agents_block.path: untrusted path ${JSON.stringify(b.path)}`]),
    ...(HEX64.test(b.sha256 ?? '') ? [] : [`${at}.agents_block.sha256: not a sha256`]),
  ];
}
const opErrors = (at, ops) => (Array.isArray(ops) ? ops : [ops]).filter((o) => !Object.hasOwn(OPERATIONS, o)).map((o) => `${at}: operation ${JSON.stringify(o)} is not in the CLI allowlist`);
/** Luật cho một năng lực: (năng lực, tiền tố) ⇒ lỗi. Thêm luật = thêm một dòng. */
const CAPABILITY_RULES = [
  (c, at) => (CAP_ID.test(c.id ?? '') ? [] : [`${at}.id: invalid ${JSON.stringify(c.id)}`]),
  (c, at) => (DIMENSIONS.includes(c.dimension) ? [] : [`${at}.dimension: ${c.dimension} is not one of the six dimensions`]),
  (c, at) => (APPLICABILITY.includes(c.applicability) ? [] : [`${at}.applicability: must be ${APPLICABILITY.join(' | ')}`]),
  (c, at) => (c.standard === null || STANDARD.test(c.standard ?? '') ? [] : [`${at}.standard: invalid ${JSON.stringify(c.standard)}`]),
  (c, at) => (c.entrypoint === null ? [] : opErrors(`${at}.entrypoint`, c.entrypoint)),
  (c, at) => (Array.isArray(c.checks) ? opErrors(`${at}.checks`, c.checks) : [`${at}.checks: must be an array`]),
];
function capabilityErrors(c, i) {
  const at = `inheritance.capabilities[${i}]`;
  return isObj(c) ? CAPABILITY_RULES.flatMap((rule) => rule(c, at)) : [`${at}: not an object`];
}
/** Mỗi chiều: có ít nhất một năng lực, hoặc NOT_APPLICABLE kèm lý do — không cả hai, không bỏ trống (ADR-0019 D5). */
function coverageErrors(caps, na) {
  const covered = new Set(caps.map((c) => c?.dimension));
  const naMap = isObj(na) ? na : {};
  return [
    ...Object.keys(naMap).filter((d) => !DIMENSIONS.includes(d)).map((d) => `inheritance.not_applicable.${d}: not a dimension`),
    ...DIMENSIONS.flatMap((d) => {
      const reason = naMap[d];
      if (covered.has(d) && reason !== undefined) return [`inheritance: ${d} has capabilities and is also not_applicable`];
      if (!covered.has(d) && !(typeof reason === 'string' && reason.trim())) return [`inheritance: dimension ${d} has no capability and no not_applicable reason`];
      return [];
    }),
  ];
}
const duplicateIds = (caps) => [...new Set(caps.map((c) => c?.id).filter((id, i, a) => id && a.indexOf(id) !== i))].map((id) => `inheritance.capabilities: duplicate id ${id}`);

/**
 * Kiểm hình dạng hồ sơ (không cần mạng, không cần bản sao repo nào). `coreVersion` = phiên bản bản phát hành chứa hồ sơ:
 * ngoài dải lõi đã thử của Platform tooling ⇒ tổ hợp không được hỗ trợ ⇒ lỗi. Trả mảng lỗi (rỗng = hợp lệ).
 */
export function validateInheritance(p, { coreVersion } = {}) {
  if (!isObj(p)) return ['inheritance: not an object'];
  if (p.schema !== INHERITANCE_SCHEMA) return [`inheritance.schema: ${p.schema} ≠ ${INHERITANCE_SCHEMA}`];
  const caps = Array.isArray(p.capabilities) ? p.capabilities : [];
  const range = isObj(p.platform_tooling) ? p.platform_tooling.tested_core : undefined;
  const errs = [
    ...pinErrors('platform_tooling', p.platform_tooling), ...rangeErrors(range),
    ...pinErrors('agentless', p.agentless, { tag: true }), ...templateErrors(p.managed_templates),
    ...(caps.length ? [] : ['inheritance.capabilities: empty']), ...caps.flatMap(capabilityErrors), ...duplicateIds(caps), ...coverageErrors(caps, p.not_applicable),
  ];
  if (!errs.length && coreVersion && !inTestedRange(coreVersion, range)) errs.push(`inheritance: core ${coreVersion} is outside the Platform tooling tested range [${range.min}, ${range.below}) — unsupported combination`);
  return errs;
}
