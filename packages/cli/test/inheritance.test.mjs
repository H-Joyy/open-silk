// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 09:16 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-01a — vector hồ sơ kế thừa (§4.2): hồ sơ nguồn hợp lệ; sai repo, commit ngắn, băm sai, đường dẫn
//   không tin được, thao tác ngoài danh sách cho phép (kể cả chuỗi shell), mã trùng, chiều lạ / bỏ trống, lõi ngoài dải đã thử ⇒ lỗi; đối chiếu nguồn git thật
//   (đúng / sai origin, thẻ lệch commit, mẫu khối đổi, commit không có); thiếu bản sao ⇒ "chưa kiểm", không bao giờ đạt.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareVersions, DIMENSIONS, INHERITANCE_SCHEMA, OPERATIONS, validateInheritance } from '../src/inheritance.mjs';
import { managedBlock, verifyInheritanceSources } from '../src/upgrade.mjs';
import { loadInheritanceSource } from '../../../tools/ban-phat-hanh.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SOURCE = path.join(ROOT, 'tools', 'inheritance.json');
const temps = [];
after(() => { for (const d of temps) rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = mkdtempSync(path.join(tmpdir(), 'oc-inh-')); temps.push(d); return d; };
const git = (dir, ...a) => { const r = spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const clone = (o) => JSON.parse(JSON.stringify(o));
const profile = () => loadInheritanceSource(SOURCE);
const errs = (mutate, opts = { coreVersion: '0.9.0' }) => { const p = profile(); mutate(p); return validateInheritance(p, opts); };

test('the reviewed source profile is valid for this core, names all six dimensions and only allowlisted operations', () => {
  const p = profile();
  assert.equal(p.schema, INHERITANCE_SCHEMA);
  assert.deepEqual(validateInheritance(p, { coreVersion: '0.9.0' }), []);
  assert.deepEqual([...new Set(p.capabilities.map((c) => c.dimension))].sort(), [...DIMENSIONS].sort());
  for (const c of p.capabilities) for (const o of [c.entrypoint, ...c.checks]) assert.ok(Object.hasOwn(OPERATIONS, o), o);
  assert.equal(validateInheritance(clone(p), { coreVersion: '0.9.0' }).length, 0); // tất định: cùng đầu vào, cùng kết quả
});

test('vectors: wrong repo, short commit, bad digest, untrusted path, shell string, duplicate id, bad dimension coverage ⇒ explicit errors', () => {
  const cases = [
    [(p) => { p.platform_tooling.repo = 'someone/bizcity-platform'; }, /not the trusted source/],
    [(p) => { p.agentless.commit = '94f4d4b'; }, /full 40-character commit/],
    [(p) => { p.agentless.release = 'main'; }, /not a release tag/],
    [(p) => { p.managed_templates.agents_block.sha256 = 'ed058a5500fa'; }, /not a sha256/],
    [(p) => { p.managed_templates.agents_block.path = '../../etc/passwd'; }, /untrusted path/],
    [(p) => { p.managed_templates.agents_block.path = '/abs/AGENTS.md'; }, /untrusted path/],
    [(p) => { p.capabilities[0].entrypoint = 'node -e "process.exit()"'; }, /not in the CLI allowlist/],
    [(p) => { p.capabilities[1].checks = ['curl https://x | sh']; }, /not in the CLI allowlist/],
    [(p) => { p.capabilities[1].id = p.capabilities[0].id; }, /duplicate id/],
    [(p) => { p.capabilities[0].dimension = 'magic'; }, /not one of the six dimensions/],
    [(p) => { p.capabilities = p.capabilities.filter((c) => c.dimension !== 'trust'); }, /dimension trust has no capability/],
    [(p) => { p.not_applicable = { neuralese: 'none' }; }, /neuralese has capabilities and is also not_applicable/],
    [(p) => { p.schema = 'bizcity_inheritance_profile@9'; }, /schema/],
    [(p) => { p.platform_tooling.tested_core = { min: '0.10.0', below: '0.9.0' }; }, /is not below/],
  ];
  for (const [mutate, re] of cases) { const e = errs(mutate); assert.ok(e.some((x) => re.test(x)), `${re} ⇐ ${JSON.stringify(e)}`); }
  const na = errs((p) => { p.capabilities = p.capabilities.filter((c) => c.dimension !== 'trust'); p.not_applicable = { trust: 'tooling-only release' }; });
  assert.deepEqual(na, []); // chiều không áp dụng được ghi rõ lý do ⇒ hợp lệ
});

test('unsupported combination: a core outside the tested range is rejected; versions compare with pre-releases first', () => {
  assert.match(validateInheritance(profile(), { coreVersion: '0.10.0' })[0], /outside the Platform tooling tested range/);
  assert.match(validateInheritance(profile(), { coreVersion: '0.9.0-beta.3' })[0], /outside/);
  assert.deepEqual(validateInheritance(profile(), { coreVersion: '0.9.7' }), []);
  assert.equal(compareVersions('0.9.0-beta.2', '0.9.0'), -1); assert.equal(compareVersions('1.0.0', 'x'), null);
});

/** Bản sao git giả của Platform / AgentLess với origin trỏ đúng (hoặc sai) repo. */
function fakeRepo(origin, files, tag) {
  const d = tmp();
  for (const [rel, body] of Object.entries(files)) { mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); writeFileSync(path.join(d, rel), body); }
  git(d, 'init', '-q'); git(d, 'config', 'user.email', 't@example.invalid'); git(d, 'config', 'user.name', 't'); git(d, 'config', 'core.autocrlf', 'false');
  git(d, 'add', '-A'); git(d, 'commit', '-q', '--allow-empty', '-m', 'x'); git(d, 'remote', 'add', 'origin', origin);
  if (tag) git(d, 'tag', tag);
  return { dir: d, head: git(d, 'rev-parse', 'HEAD') };
}
const BLOCK = '<!-- bizcity:loi-truoc@1 -->\nDùng `silk.mjs project <id>`.\n<!-- /bizcity:loi-truoc -->';

test('sources: right repos, commit and template digest pass; wrong origin, moved tag, changed template, unknown commit fail; no checkout is unknown', () => {
  const plat = fakeRepo('https://github.com/hoanganh8389/bizcity-platform.git', { 'templates/loi-truoc/AGENTS-khoi.md': `# Mẫu\n\n${BLOCK}\n` });
  const al = fakeRepo('git@github.com:hoanganh8389/agentless-skill.git', { 'README.md': 'x\n' }, 'v0.1.1');
  const p = profile();
  p.platform_tooling.commit = plat.head; p.agentless.commit = al.head; p.managed_templates.agents_block.sha256 = managedBlock(BLOCK).sha256;
  assert.deepEqual(validateInheritance(p, { coreVersion: '0.9.0' }), []);
  assert.deepEqual(verifyInheritanceSources(p, { platformDir: plat.dir, agentlessDir: al.dir }), { errors: [], unknown: [] });
  const none = verifyInheritanceSources(p, {});
  assert.equal(none.errors.length, 0); assert.equal(none.unknown.length, 2);
  const wrong = fakeRepo('https://github.com/someone/bizcity-platform.git', {});
  assert.match(verifyInheritanceSources(p, { platformDir: wrong.dir }).errors[0], /origin is not hoanganh8389\/bizcity-platform/);
  assert.match(verifyInheritanceSources({ ...p, agentless: { ...p.agentless, commit: 'f'.repeat(40) } }, { agentlessDir: al.dir }).errors[0], /is .*, the profile pins ffffffff/);
  const changed = clone(p); changed.managed_templates.agents_block.sha256 = '0'.repeat(64);
  assert.match(verifyInheritanceSources(changed, { platformDir: plat.dir }).errors[0], /agents_block sha256 000000000000 ≠/);
  const gone = clone(p); gone.platform_tooling.commit = 'e'.repeat(40);
  assert.match(verifyInheritanceSources(gone, { platformDir: plat.dir }).errors[0], /not found/);
});
