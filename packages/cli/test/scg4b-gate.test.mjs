// [2026-12-18 04:09 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05c SCG-4b — Silk Completion Gate qua bizcity tool run, công cụ THẬT ở commit ghim (bizcity-platform #294–#297):
//   gate đọc trường Silk của mô tả PR (--pr-body, tệp trong app); trường trống / NO-OP không lý do / câu mẫu không qua cổng; chạy bóng (silk.shadow) chỉ báo cáo;
//   biên nhận nhiều tài sản (intake.assets) thoát 1 ⇒ INVALID. Không có --strict trong allowlist: bật chặn là quyết định của chủ dự án (Q-SCG-2).
//   Không có checkout Platform ⇒ BỎ QUA có lý do, bỏ qua KHÔNG phải đạt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { locatePlatform, runOperation } from '../src/toolchain.mjs';
import { OPERATIONS } from '../src/inheritance.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLATFORM = process.env.BIZCITY_PLATFORM_DIR ?? path.resolve(HERE, '../../../../bizcity-platform');
const work = mkdtempSync(path.join(tmpdir(), 'scg4b-'));
const env = { ...process.env, OPENSILK_CACHE_DIR: path.join(work, 'cache') };
const loc = (() => { try { return locatePlatform({ appDir: work, env, platformDir: PLATFORM }); } catch (e) { return { state: 'UNAVAILABLE', tried: [e.message] }; } })();
const skip = loc.state === 'READY' ? false : `pinned bizcity-platform not available (${loc.tried?.join('; ') || PLATFORM}) — SKIP, not PASS`;
test.after(() => rmSync(work, { recursive: true, force: true }));

test('allowlist: gate reads the PR body from a file inside the app; shadow and assets are report tools; no --strict anywhere', () => {
  const gate = OPERATIONS['silk.gate'];
  assert.deepEqual(gate.fileOptions, ['--pr-body']);
  assert.ok(OPERATIONS['silk.shadow'].args.includes('--shadow') && OPERATIONS['silk.shadow'].args.includes('<file>'));
  assert.deepEqual(OPERATIONS['silk.shadow'].multiOptions, ['--business-path']);
  assert.equal(OPERATIONS['intake.assets'].exits[1], 'INVALID');
  assert.ok(OPERATIONS['intake.start'].options.includes('--assets'));
  for (const id of ['silk.gate', 'silk.shadow', 'intake.assets']) {
    const o = OPERATIONS[id];
    assert.equal(o.writes, false, `${id} only reads`);
    assert.ok(![...o.options, ...o.multiOptions, ...o.switches, ...o.args].includes('--strict'), `${id}: --strict is the owner's decision, not in the allowlist`);
  }
});

/** App git tạm: commit gốc + một PR đổi cấu trúc CSDL (dấu hiệu nghiệp vụ). */
function appWithMigration(name) {
  const app = path.join(work, name);
  const git = (...a) => execFileSync('git', a, { cwd: app, encoding: 'utf8' }).trim();
  mkdirSync(path.join(app, 'db', 'migrations'), { recursive: true });
  git('init', '-q'); git('config', 'user.email', 't@example.invalid'); git('config', 'user.name', 't'); git('config', 'core.autocrlf', 'false');
  writeFileSync(path.join(app, 'package.json'), '{"name":"demo","private":true}\n');
  git('add', '-A'); git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD');
  writeFileSync(path.join(app, 'db', 'migrations', '2.sql'), 'CREATE TABLE gia (id int);\n');
  git('add', '-A'); git('commit', '-qm', 'feat: bảng giá');
  const head = git('rev-parse', 'HEAD');
  const run = (opId, flags, positional = []) => runOperation({ appDir: app, opId, flags, positional, env, platformDir: PLATFORM });
  return { app, base, head, run };
}

test('AT-SCG-1 via tool run: empty Silk field ⇒ MISSING; NO-OP without reason / with the template text ⇒ INVALID; NO-OP with a reason ⇒ COVERED', { skip }, () => {
  const { app, base, head, run } = appWithMigration('gate');
  const gateWith = (file, body) => {
    writeFileSync(path.join(app, file), body);
    const r = run('silk.gate', { base, head, 'pr-body': file });
    return { status: r.status, j: JSON.parse(r.output) };
  };
  assert.equal(gateWith('b0.md', '## Lõi hay app?\n\n**Silk:** <!-- agent tự điền: CREATE / EVOLVE / REUSE / NO-OP -->\n').status, 'MISSING', 'template comment only is not a decision');
  const bare = gateWith('b1.md', 'Silk: NO-OP\n');
  assert.equal(bare.status, 'INVALID'); assert.ok(bare.j.codes.includes('NOOP_NO_REASON'));
  const placeholder = gateWith('b2.md', 'Silk: NO-OP — <lý do ở đây>\n');
  assert.equal(placeholder.status, 'INVALID'); assert.ok(placeholder.j.codes.includes('NOOP_PLACEHOLDER'));
  assert.equal(gateWith('b3.md', 'Silk: NO-OP — chỉ thêm bảng tạm cho báo cáo, không đổi luật giá\n').status, 'COVERED');
  assert.equal(run('silk.gate', { base, head }).status, 'MISSING', 'no body and no Silk: line in commits ⇒ MISSING, never PASS');
  assert.throws(() => run('silk.gate', { base, head, 'pr-body': '../ngoai.md' }), /inside|outside|app/i, 'body file must be inside the app');
  assert.throws(() => run('silk.gate', { base, head, strict: true }), /--strict is not allowed/);
});

test('silk.shadow via tool run: merged PRs re-checked and reported, nothing written; intake.assets problems ⇒ INVALID', { skip }, () => {
  const { app, base, head, run } = appWithMigration('shadow');
  writeFileSync(path.join(app, 'prs.json'), JSON.stringify([
    { number: 1, title: 'feat: bảng giá', body: '', author: { login: 'alice' }, headRefName: 'feat/gia', baseRefName: 'main', baseRefOid: base, headRefOid: head, mergeCommit: { oid: head } },
    { number: 2, title: 'Dev → main', body: '', author: { login: 'alice' }, headRefName: 'dev', baseRefName: 'main', baseRefOid: base, headRefOid: head, mergeCommit: { oid: head } },
  ]));
  const r = run('silk.shadow', { 'business-path': ['db/**'] }, ['prs.json']);
  assert.equal(r.status, 'OK', r.output + r.stderr);
  const rep = JSON.parse(r.output);
  assert.equal(rep.prs, 1); assert.equal(rep.promotion_skipped, 1, 'promotion PRs are not judged');
  assert.equal(rep.by_status.MISSING, 1);
  assert.deepEqual(rep.business_paths_trial, ['db/**']);
  const silk = (intent) => `---\nid: gia.ban\ntitle: Giá bán\nintent: ${intent}\nversion: 0.1.0\n---\n\n## Quy tắc hiện hành\n\n| ID | Quy tắc | Nguồn |\n|---|---|---|\n| R01 | x | \`db/migrations/2.sql\` |\n`;
  const git = (...x) => execFileSync('git', x, { cwd: app, encoding: 'utf8' }).trim();
  mkdirSync(path.join(app, 'docs', 'silk'), { recursive: true });
  writeFileSync(path.join(app, 'docs', 'silk', 'gia.ban.silk.md'), silk('giá bán cố định theo chi nhánh')); git('add', '-A'); git('commit', '-qm', 'sợi');
  const b2 = git('rev-parse', 'HEAD');
  const same = run('intake.assets', { task: 'NT-9', base: b2, head: b2 });
  assert.equal(same.status, 'OK', 'no asset touched ⇒ consistent');
  writeFileSync(path.join(app, 'docs', 'silk', 'gia.ban.silk.md'), silk('giá bán cố định theo chi nhánh, trừ hàng khuyến mãi')); git('add', '-A'); git('commit', '-qm', 'đổi luật');
  const a = run('intake.assets', { task: 'NT-9', base: b2, head: git('rev-parse', 'HEAD') });
  assert.equal(a.status, 'INVALID', a.output + a.stderr);
  assert.match(a.output, /VERSION_NOT_BUMPED/, 'knowledge changed without a version bump');
});
