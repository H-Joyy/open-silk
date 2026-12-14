#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer platform
// [2026-12-14 08:28 PM Johnny Chu - Chu Hoàng Anh] KHUNG-I18N-4 — i18n SelfCheck of the core: a thin wrapper, the checker itself lives in bizcity-platform (bizcity_i18n@1),
//   so every repository measures the same way. Policy: bizcity.i18n.json · debt ledger: tools/i18n/no.json (may only shrink).
//   node tools/kiem-i18n.mjs            compare with the ledger; new hard-coded text or a private formatter ⇒ exit 1
//   node tools/kiem-i18n.mjs --list     also print every finding
//   node tools/kiem-i18n.mjs --shrink   record debt that was paid off
//   The checker is read from BIZCITY_PLATFORM_DIR, else ../bizcity-platform. Missing checker ⇒ exit 2, never counted as a pass.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tool = path.join(process.env.BIZCITY_PLATFORM_DIR ?? path.join(ROOT, '..', 'bizcity-platform'), 'tools', 'i18n-check.mjs');
if (!existsSync(tool)) {
  console.error('kiem-i18n: NOT MEASURED — bizcity-platform/tools/i18n-check.mjs not found; set BIZCITY_PLATFORM_DIR to a bizcity-platform checkout (main)');
  process.exit(2);
}
const argv = process.argv.slice(2);
const shrink = argv.includes('--shrink');
const r = spawnSync(process.execPath, [tool, shrink ? 'debt' : 'check', '--repo', ROOT, '--ts', ROOT, ...argv], { cwd: ROOT, stdio: 'inherit' });
process.exit(r.status ?? 1);
