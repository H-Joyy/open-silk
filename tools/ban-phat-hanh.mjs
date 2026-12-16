#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-07 10:00 PM Johnny Chu - Chu Hoàng Anh] UAR-AT-33 (docs/uar/40 §6: bộ phát hành có SHA256SUMS + release-manifest.json + SBOM) — thư viện dùng chung của
//   dong-goi.mjs (ghi) và kiem-ban-phat-hanh.mjs (kiểm). Không phụ thuộc gói ngoài (R-PLAT-5): đọc .tgz bằng zlib + bộ đọc tar tối thiểu.
//   Tệp sinh ra (cạnh các .tgz):
//     SHA256SUMS              `<sha256> *<tệp>` — cùng khuôn sha256sum (bản phát hành cũ làm tay); gồm .tgz, SBOM và chính manifest
//     release-manifest.json   bizcity_release_manifest@1: phiên bản, commit nguồn, từng gói (tệp, sha256, integrity npm, phụ thuộc @bizcity),
//                             vân bề mặt API (docs/scoreboard/api-surface.json), sổ migration lõi (tên + checksum như db/migrate.ts)
//     sbom.cdx.json           CycloneDX 1.5: gói @bizcity + MỌI phụ thuộc chạy thật (đệ quy, phiên bản đã cài, giấy phép, purl) và đồ thị phụ thuộc
//   Không ghi giờ — cùng nguồn + cùng cây phụ thuộc ⇒ cùng tệp (dựng lại được).
// [2026-12-16 12:30 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-02b — phần KIỂM (manifest, SHA256SUMS, tgz, checkRelease) dời sang packages/cli/src/release-check.mjs (đi kèm gói CLI); ở đây xuất lại, giữ phần GHI (SBOM, sổ migration).
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { sha256 } from '../packages/cli/src/release-check.mjs';
import { INHERITANCE_SCHEMA } from '../packages/cli/src/inheritance.mjs';

export { MANIFEST, SUMS, SBOM, MANIFEST_SCHEMA, sha256, sha512Integrity, tgzEntries, readFromTgz, sumsText, parseSums, checkRelease } from '../packages/cli/src/release-check.mjs';

/** Thư mục cài của `dep` nhìn từ `fromDir` (luật tìm node_modules của Node, đi ngược lên). */
function findDep(fromDir, dep) {
  for (let d = fromDir; ; d = path.dirname(d)) {
    const p = path.join(d, 'node_modules', dep, 'package.json');
    if (existsSync(p)) return path.dirname(realpathSync(p));
    if (path.dirname(d) === d) return null;
  }
}
const purl = (name, version) => `pkg:npm/${name.startsWith('@') ? `%40${name.slice(1)}` : name}@${version}`;
const licenseOf = (pj) => (typeof pj.license === 'string' ? pj.license : pj.license?.type ?? (Array.isArray(pj.licenses) ? pj.licenses.map((l) => l.type ?? l).join(' OR ') : null));

/**
 * SBOM CycloneDX 1.5 cho các gói phát hành. `pkgs`: [{ name: 'platform', dir: 'packages/platform' }].
 * Phụ thuộc chạy thật = dependencies + optionalDependencies (đã cài), đệ quy; peer không tính (app tự cài). Phụ thuộc @bizcity/* trỏ sang gói cùng bản.
 */
export function buildSbom(pkgs, version) {
  const comps = new Map(); // ref → component
  const deps = new Map(); // ref → Set(ref)
  const missing = [];
  const visit = (dir, fromRef) => {
    const pj = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'));
    for (const dep of Object.keys({ ...(pj.dependencies ?? {}), ...(pj.optionalDependencies ?? {}) })) {
      if (dep.startsWith('@bizcity/')) { deps.get(fromRef).add(purl(dep, version)); continue; }
      const d = findDep(dir, dep);
      if (!d) { if (!(pj.optionalDependencies ?? {})[dep]) missing.push(`${pj.name} → ${dep}`); continue; }
      const dpj = JSON.parse(readFileSync(path.join(d, 'package.json'), 'utf8'));
      const ref = purl(dpj.name, dpj.version);
      deps.get(fromRef).add(ref);
      if (comps.has(ref)) continue;
      const lic = licenseOf(dpj);
      comps.set(ref, { type: 'library', 'bom-ref': ref, name: dpj.name, version: dpj.version, purl: ref, ...(lic ? { licenses: [{ expression: lic }] } : {}) });
      deps.set(ref, new Set());
      visit(d, ref);
    }
  };
  for (const p of pkgs) {
    const pj = JSON.parse(readFileSync(path.join(p.dir, 'package.json'), 'utf8'));
    const ref = purl(pj.name, version);
    const lic = licenseOf(pj);
    comps.set(ref, { type: 'library', 'bom-ref': ref, name: pj.name, version, purl: ref, ...(lic ? { licenses: [{ expression: lic }] } : {}) });
    deps.set(ref, new Set());
    visit(p.dir, ref);
  }
  if (missing.length) throw new Error(`SBOM: phụ thuộc chưa cài (chạy pnpm install): ${missing.join(', ')}`);
  const sorted = [...comps.values()].sort((a, b) => a['bom-ref'].localeCompare(b['bom-ref']));
  return {
    bomFormat: 'CycloneDX', specVersion: '1.5', version: 1,
    metadata: { component: { type: 'application', 'bom-ref': purl('@bizcity/open-silk', version), name: 'open-silk', version } },
    components: sorted,
    dependencies: [...deps.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([ref, s]) => ({ ref, dependsOn: [...s].sort() })),
  };
}

// [2026-12-16 09:16 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-01a — hồ sơ kế thừa: đọc tools/inheritance.json (nguồn đã duyệt qua PR), bỏ chú thích, gắn schema. dong-goi nhúng vào manifest; checkRelease kiểm hình dạng.
export function loadInheritanceSource(file) {
  const { $comment, ...body } = JSON.parse(readFileSync(file, 'utf8')); // eslint-disable-line no-unused-vars
  return { schema: INHERITANCE_SCHEMA, ...body };
}

/** Sổ migration lõi: tên + checksum (CRLF→LF, như migrationChecksum của db/migrate.ts). */
export function coreMigrations(dir) {
  return readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()
    .map((file) => ({ source: 'core', file, sha256: sha256(readFileSync(path.join(dir, file), 'utf8').replace(/\r\n/g, '\n')) }));
}

