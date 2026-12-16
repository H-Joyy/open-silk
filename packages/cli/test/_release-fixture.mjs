// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 12:04 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-07a — bộ phát hành dựng tạm (tách từ upgrade.test.mjs, UIU-02b) để upgrade.test và release-gate.test dùng chung.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { RELEASE_PACKAGES, sha256, sha512Integrity, sumsText } from '../src/release-check.mjs';

function tgz(pj) {
  const body = Buffer.from(JSON.stringify(pj)); const h = Buffer.alloc(512);
  h.write('package/package.json', 0); h.write('0000644\0', 100); h.write(`${body.length.toString(8).padStart(11, '0')}\0`, 124); h.write('0', 156); h.write('ustar\0', 257);
  return gzipSync(Buffer.concat([h, body, Buffer.alloc((512 - (body.length % 512)) % 512), Buffer.alloc(1024)]));
}
/** Bộ phát hành đúng khuôn UAR-AT-33 trong thư mục `d` (tar tối thiểu, 8 gói, SHA256SUMS, SBOM). */
export function makeReleaseIn(d, version, { extra = [], commit = 'a'.repeat(40), inheritance } = {}) {
  const pkgs = [...RELEASE_PACKAGES, ...extra];
  const packages = pkgs.map((p) => { const file = `bizcity-${p}-${version}.tgz`; const buf = tgz({ name: `@bizcity/${p}`, version }); writeFileSync(path.join(d, file), buf); return { name: `@bizcity/${p}`, file, sha256: sha256(buf), integrity: sha512Integrity(buf) }; });
  const sbom = Buffer.from(JSON.stringify({ bomFormat: 'CycloneDX', components: pkgs.map((p) => ({ name: `@bizcity/${p}`, version })) }));
  writeFileSync(path.join(d, 'sbom.cdx.json'), sbom);
  const manifest = Buffer.from(JSON.stringify({ schema: 'bizcity_release_manifest@1', version, source: { repo: 'hoanganh8389/open-silk', commit, dirty: false }, packages, sbom: { sha256: sha256(sbom) }, ...(inheritance ? { inheritance } : {}) }));
  writeFileSync(path.join(d, 'release-manifest.json'), manifest);
  writeFileSync(path.join(d, 'SHA256SUMS'), sumsText([...packages.map((p) => ({ file: p.file, sha256: p.sha256 })), { file: 'sbom.cdx.json', sha256: sha256(sbom) }, { file: 'release-manifest.json', sha256: sha256(manifest) }]));
  return d;
}
