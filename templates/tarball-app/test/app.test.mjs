// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 01:00 PM Johnny Chu - Chu Hoàng Anh] UIU-08 — the app's own first test (pnpm test), no database, no core import: it runs the same in a new
//   repository and in the open-silk checkout. Each module folder has a manifest whose key is the folder name and is listed in modules.mjs;
//   app migrations are numbered from 0100 (core files are 00xx). Replace or extend it with tests of your business rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => readFileSync(path.join(APP, ...p), 'utf8');

test('every module folder has a manifest named after it and is listed in modules.mjs', () => {
  const list = read('modules.mjs');
  const dirs = readdirSync(path.join(APP, 'modules'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  assert.ok(dirs.length > 0, 'at least one module');
  for (const d of dirs) {
    const file = path.join(APP, 'modules', d, 'bizcity.module.json');
    assert.ok(existsSync(file), `modules/${d}/bizcity.module.json`);
    const m = JSON.parse(readFileSync(file, 'utf8'));
    assert.equal(m.key, d, `modules/${d}: manifest key`);
    assert.ok(list.includes(`./modules/${d}/module.mjs`), `modules.mjs imports modules/${d}/module.mjs`);
  }
});

test('app migrations are numbered from 0100', () => {
  const files = readdirSync(path.join(APP, 'migrations')).filter((f) => f.endsWith('.sql'));
  for (const f of files) assert.ok(Number(f.slice(0, 4)) >= 100, `${f}: app migrations start at 0100`);
});
