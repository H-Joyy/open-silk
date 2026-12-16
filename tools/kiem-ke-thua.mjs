#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 09:16 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-01a (ADR-0019 D2, D3) — kiểm hồ sơ kế thừa: hình dạng (validateInheritance) + NGUỒN thật
//   (Platform: đúng repo, commit có, mẫu khối đúng sha256 ở commit đó; AgentLess: thẻ trỏ đúng commit). Chạy trước khi phát hành.
//   Dùng: node tools/kiem-ke-thua.mjs [--profile tools/inheritance.json | --release <thư mục bộ phát hành>] --platform <bizcity-platform> --agentless <agentless-skill>
//   Thiếu bản sao ⇒ CHƯA KIỂM (thoát 1): không bao giờ in ĐẠT khi chưa đối chiếu nguồn.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadInheritanceSource } from './ban-phat-hanh.mjs';
import { validateInheritance } from '../packages/cli/src/inheritance.mjs';
import { verifyInheritanceSources } from '../packages/cli/src/upgrade.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
const rel = arg('--release');
const profile = rel ? JSON.parse(readFileSync(path.join(rel, 'release-manifest.json'), 'utf8')).inheritance : loadInheritanceSource(arg('--profile') ?? path.join(ROOT, 'tools', 'inheritance.json'));
const coreVersion = rel ? JSON.parse(readFileSync(path.join(rel, 'release-manifest.json'), 'utf8')).version : JSON.parse(readFileSync(path.join(ROOT, 'packages', 'cli', 'package.json'), 'utf8')).version;
const shape = profile === undefined ? ['release-manifest.json has no inheritance profile'] : validateInheritance(profile, { coreVersion });
const src = shape.length ? { errors: [], unknown: [] } : verifyInheritanceSources(profile, { platformDir: arg('--platform') ?? process.env.BIZCITY_PLATFORM_DIR, agentlessDir: arg('--agentless') ?? process.env.AGENTLESS_DIR });
for (const e of [...shape, ...src.errors]) console.error(`  ✗ ${e}`);
for (const u of src.unknown) console.error(`  ? chưa kiểm: ${u}`);
const bad = shape.length + src.errors.length;
console.log(`kiem-ke-thua: ${bad} lỗi · ${src.unknown.length} nguồn chưa kiểm — ${bad ? 'KHÔNG ĐẠT' : src.unknown.length ? 'CHƯA KIỂM ĐỦ' : 'ĐẠT'}`);
process.exit(bad || src.unknown.length ? 1 : 0);
