#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer platform
// [2026-12-14 10:22 PM Johnny Chu - Chu Hoàng Anh] LINT-06 — OpenSilk Lint ở open-silk (bizcity_lint@1, bizcity-platform PHASE-010): bọc mỏng, chỉ cảnh báo; hướng dẫn docs/guides/LINT.md.
//   BIZCITY_PLATFORM_DIR=<bản sao bizcity-platform> node tools/kiem-lint.mjs [--changed <base>]
//   Thoát: mã của lint (0 ĐẠT · 1 KHÔNG ĐẠT / BỊ CHẶN / CHƯA ĐO) · 2 không thấy bizcity-platform (cạnh repo, hoặc BIZCITY_PLATFORM_DIR) — không bao giờ coi là đạt.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = process.env.BIZCITY_PLATFORM_DIR || path.join(ROOT, '..', 'bizcity-platform');
const tool = path.join(dir, 'tools', 'lint.mjs');
if (!existsSync(tool)) {
  console.error(`kiem-lint: thiếu ${tool} — đặt BIZCITY_PLATFORM_DIR về bản sao bizcity-platform (main)`);
  process.exit(2);
}
const r = spawnSync(process.execPath, [tool, 'check', '--repo', ROOT, ...process.argv.slice(2)], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim();
if (out) console.log(out);
const last = out.split(/\r?\n/).filter((l) => l.startsWith('lint:')).pop();
console.log(`kiem-lint: ${last ? last.slice('lint: '.length) : `không đọc được kết quả (mã thoát ${r.status})`}`);
process.exit(r.status ?? 1);
