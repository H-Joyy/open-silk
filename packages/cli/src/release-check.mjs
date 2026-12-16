// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-07 10:00 PM Johnny Chu - Chu Hoàng Anh] UAR-AT-33 — kiểm bộ phát hành: manifest (bizcity_release_manifest@1), SHA256SUMS, SBOM, từng .tgz.
// [2026-12-16 12:30 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-02b (ADR-0019 §3) — DỜI nguyên văn từ tools/ban-phat-hanh.mjs vào gói CLI để `bizcity upgrade plan --release`
//   kiểm được bộ phát hành ở máy app (gói CLI không mang tools/). Một bản duy nhất: tools/ban-phat-hanh.mjs và tools/kiem-ban-phat-hanh.mjs xuất lại từ đây.
//   Không phụ thuộc gói ngoài (R-PLAT-5): đọc .tgz bằng zlib + bộ đọc tar tối thiểu.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
// [2026-12-16 09:16 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-01a — trường tuỳ chọn `inheritance` (hồ sơ kế thừa): có thì phải hợp lệ; không có (bản phát hành cũ) vẫn đạt
import { validateInheritance } from './inheritance.mjs';

// [2026-12-07 10:53 AM Johnny Chu - Chu Hoàng Anh] S005-ML-3 (cll:0002) — phát hành 0.8.0-beta.10 — bộ phát hành phải có @bizcity/cli
export const RELEASE_PACKAGES = ['contracts', 'platform', 'module-sdk', 'server', 'testing', 'catalog', 'web-shell', 'cli'];
export const MANIFEST = 'release-manifest.json';
export const SUMS = 'SHA256SUMS';
export const SBOM = 'sbom.cdx.json';
export const MANIFEST_SCHEMA = 'bizcity_release_manifest@1';

export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
export const sha512Integrity = (buf) => `sha512-${createHash('sha512').update(buf).digest('base64')}`;

// [2026-12-08 09:00 AM Johnny Chu - Chu Hoàng Anh] UAR-AT-30 — bộ đọc tar tách ra để kiem-repo-khach băm MỌI tệp trong gói lõi.
/** Mọi tệp thường trong .tgz (gói npm: dưới `package/`): [{ name, body: Buffer }]. */
// [2026-12-16 11:20 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-04a — bộ đọc tar tách khỏi .tgz để dùng chung (toolchain.mjs giải nén `git archive` của commit ghim); nhận thêm đầu mục pax `x` (path=…) và bỏ qua `g`.
const paxPath = (body) => /(?:^|\n)\d+ path=([^\n]*)\n/.exec(body.toString('utf8'))?.[1] ?? null;
/** Mục trong một tar (chưa nén): [{ name, type: 'file' | 'dir', body }]. Liên kết và mục lạ bị bỏ qua. */
function tarHeader(h) {
  const str = (x, y) => h.subarray(x, y).toString('utf8').replace(/\0.*$/s, '');
  const prefix = str(345, 500);
  return { size: parseInt(str(124, 136).trim() || '0', 8), type: String.fromCharCode(h[156] || 48), name: prefix ? `${prefix}/${str(0, 100)}` : str(0, 100) };
}
const LONG_NAME = { L: (body) => body.toString('utf8').replace(/\0.*$/s, ''), x: paxPath };
const ENTRY = { 0: (name, body) => ({ name, type: 'file', body: Buffer.from(body) }), '\0': (name, body) => ({ name, type: 'file', body: Buffer.from(body) }), 5: (name) => ({ name, type: 'dir', body: null }) };
export function tarEntries(tar) {
  const out = [];
  let longName = null;
  for (let off = 0; off + 512 <= tar.length;) {
    const h = tar.subarray(off, off + 512);
    if (h.every((x) => x === 0)) break;
    const { size, type, name } = tarHeader(h);
    const body = tar.subarray(off + 512, off + 512 + size);
    const entry = ENTRY[type]?.(longName ?? name, body);
    if (entry) out.push(entry);
    longName = LONG_NAME[type]?.(body) ?? null;
    off += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}
/** Tệp thường trong một .tgz: [{ name, body }]. */
export function tgzEntries(tgz) {
  return tarEntries(gunzipSync(readFileSync(tgz))).filter((e) => e.type === 'file').map(({ name, body }) => ({ name, body }));
}

/** Đọc một tệp trong .tgz. Trả Buffer hoặc null. */
export function readFromTgz(tgz, inner) {
  return tgzEntries(tgz).find((e) => e.name === inner)?.body ?? null;
}

export const sumsText = (entries) => entries.map((e) => `${e.sha256} *${e.file}`).join('\n') + '\n';
export function parseSums(text) {
  const out = new Map();
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const m = /^([0-9a-f]{64}) [ *](.+)$/.exec(line.trim());
    if (!m) throw new Error(`SHA256SUMS: dòng sai khuôn: ${line}`);
    out.set(m[2], m[1]);
  }
  return out;
}

/**
 * Kiểm một thư mục phát hành (sau dong-goi). Trả danh sách lỗi (rỗng = đạt). `opts.expect`: danh sách tên gói bắt buộc (vd PACKAGES của dong-goi).
 * Kiểm: manifest đúng schema + phiên bản; mỗi tệp có trên đĩa, sha256 + integrity khớp, có trong SHA256SUMS (và SHA256SUMS không thừa / thiếu);
 * package.json trong tgz: đúng tên + phiên bản, không `workspace:`, không điều kiện `development`, phụ thuộc @bizcity/* trỏ tệp của CÙNG bản;
 * SBOM: có mọi gói @bizcity cùng phiên bản và mọi phụ thuộc chạy thật mà package.json trong tgz khai.
 */
// [2026-12-16 12:45 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-02b — tách checkRelease thành từng bước nhỏ khi vào packages/*/src (bizcity_code_quality@1); cùng lỗi, cùng thứ tự, cùng chữ (AT-33 canh)
const readJsonOr = (file, onError) => { try { return { value: JSON.parse(readFileSync(file, 'utf8')) }; } catch (e) { return { error: onError(e) }; } };

function manifestErrors(m, pk, expect) {
  const errs = [];
  if (m.schema !== MANIFEST_SCHEMA) errs.push(`${MANIFEST}: schema ${m.schema} ≠ ${MANIFEST_SCHEMA}`);
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(m.version ?? '')) errs.push(`${MANIFEST}: phiên bản sai khuôn: ${m.version}`);
  if (!/^[0-9a-f]{40}$/.test(m.source?.commit ?? '')) errs.push(`${MANIFEST}: thiếu commit nguồn`);
  for (const need of expect ?? []) if (!pk.some((p) => p.name === `@bizcity/${need}`)) errs.push(`${MANIFEST}: thiếu gói @bizcity/${need}`);
  return [...errs, ...inheritanceErrors(m)];
}
/** Hồ sơ kế thừa (tuỳ chọn): có thì phải hợp lệ cho đúng phiên bản lõi này. */
const inheritanceErrors = (m) => (m.inheritance === undefined ? [] : validateInheritance(m.inheritance, { coreVersion: m.version }).map((e) => `${MANIFEST}: ${e}`));

/** SHA256SUMS: đọc được, có băm đúng của manifest, không có tệp lạ. */
function sumsOf(dir, mPath, pk, errs) {
  if (!existsSync(path.join(dir, SUMS))) { errs.push(`thiếu ${SUMS}`); return new Map(); }
  let sums = new Map();
  try { sums = parseSums(readFileSync(path.join(dir, SUMS), 'utf8')); } catch (e) { errs.push(e.message); }
  const files = new Set(pk.map((p) => p.file));
  if (sums.size && sums.get(MANIFEST) !== sha256(readFileSync(mPath))) errs.push(`${SUMS}: sha256 của ${MANIFEST} không khớp tệp`);
  for (const f of sums.keys()) if (!files.has(f) && f !== SBOM && f !== MANIFEST) errs.push(`${SUMS}: ${f} không có trong ${MANIFEST}`);
  return sums;
}

/** SBOM: đọc được, băm khớp SHA256SUMS và manifest. Trả SBOM (hoặc null). */
function sbomOf(dir, m, sums, errs) {
  if (!existsSync(path.join(dir, SBOM))) { errs.push(`thiếu ${SBOM}`); return null; }
  const buf = readFileSync(path.join(dir, SBOM));
  let sbom = null;
  try { sbom = JSON.parse(buf.toString('utf8')); } catch (e) { errs.push(`${SBOM} không đọc được: ${e.message}`); }
  if (sums.get(SBOM) !== sha256(buf)) errs.push(`${SUMS}: sha256 của ${SBOM} không khớp tệp`);
  if (m.sbom?.sha256 !== sha256(buf)) errs.push(`${MANIFEST}: sha256 của ${SBOM} không khớp tệp`);
  return sbom;
}

/** Một phụ thuộc trong package.json của gói: không workspace:, @bizcity/* trỏ tệp cùng bản, phụ thuộc chạy thật có trong SBOM. */
function depErrors(ctx, p, { field, dep, spec }) {
  const errs = [];
  if (String(spec).startsWith('workspace:')) errs.push(`${p.file}: ${dep} còn "${spec}"`);
  if (!dep.startsWith('@bizcity/')) {
    if (field !== 'peerDependencies' && ctx.sbom && !ctx.sbomNames.has(dep)) errs.push(`${SBOM}: thiếu phụ thuộc ${dep} của ${p.name}`);
    return errs;
  }
  const target = ctx.pk.find((x) => x.name === dep);
  if (!target) errs.push(`${p.file}: phụ thuộc ${dep} không có trong bản phát hành`);
  else if (!String(spec).endsWith(`/${target.file}`) && String(spec) !== target.file) errs.push(`${p.file}: ${dep} trỏ "${spec}" — không phải tệp ${target.file} của cùng bản`);
  return errs;
}

/** package.json trong tgz: đúng tên + phiên bản, không điều kiện development, từng phụ thuộc. */
function packageJsonErrors(ctx, p, pj) {
  const errs = [];
  if (pj.name !== p.name || pj.version !== ctx.version) errs.push(`${p.file}: package.json là ${pj.name}@${pj.version}, manifest ${p.name}@${ctx.version}`);
  if (JSON.stringify(pj.exports ?? {}).includes('"development"')) errs.push(`${p.file}: exports còn điều kiện development (trỏ src .ts)`);
  for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
    for (const [dep, spec] of Object.entries(pj[field] ?? {})) errs.push(...depErrors(ctx, p, { field, dep, spec }));
  }
  return errs;
}

/** Một gói: tệp có, sha256 / SHA256SUMS / integrity khớp, package.json đọc được và đúng, có trong SBOM. */
function packageErrors(ctx, p) {
  const f = path.join(ctx.dir, p.file);
  if (!existsSync(f)) return [`${p.file}: thiếu tệp`];
  const buf = readFileSync(f); const h = sha256(buf); const errs = [];
  if (h !== p.sha256) errs.push(`${p.file}: sha256 ${h.slice(0, 12)} ≠ manifest ${String(p.sha256).slice(0, 12)} (tệp đổi sau khi đóng gói)`);
  if (ctx.sums.get(p.file) !== h) errs.push(`${p.file}: không khớp ${SUMS}`);
  if (p.integrity !== sha512Integrity(buf)) errs.push(`${p.file}: integrity không khớp`);
  let raw;
  try { raw = readFromTgz(f, 'package/package.json'); } catch (e) { return [...errs, `${p.file}: không giải nén được (${e.code ?? e.message})`]; }
  if (!raw) return [...errs, `${p.file}: không có package/package.json`];
  errs.push(...packageJsonErrors(ctx, p, JSON.parse(raw.toString('utf8'))));
  if (ctx.sbom && !ctx.sbomRefs.has(`${p.name}@${ctx.version}`)) errs.push(`${SBOM}: thiếu ${p.name}@${ctx.version}`);
  return errs;
}

export function checkRelease(dir, opts = {}) {
  const mPath = path.join(dir, MANIFEST);
  if (!existsSync(mPath)) return [`thiếu ${MANIFEST}`];
  const read = readJsonOr(mPath, (e) => `${MANIFEST} không đọc được: ${e.message}`);
  if (read.error) return [read.error];
  const m = read.value;
  const pk = Array.isArray(m.packages) ? m.packages : [];
  const errs = manifestErrors(m, pk, opts.expect);
  const sums = sumsOf(dir, mPath, pk, errs);
  const sbom = sbomOf(dir, m, sums, errs);
  const comps = sbom?.components ?? [];
  const ctx = { dir, pk, sums, sbom, version: m.version, sbomRefs: new Set(comps.map((c) => `${c.name}@${c.version}`)), sbomNames: new Set(comps.map((c) => c.name)) };
  for (const p of pk) errs.push(...packageErrors(ctx, p));
  return errs;
}
