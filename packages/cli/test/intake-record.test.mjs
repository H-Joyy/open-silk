// [2026-12-16 01:36 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b — intake.start / intake.report qua bizcity tool run, công cụ THẬT ở commit ghim (bizcity-platform #281):
//   start tra trước mã và ghi biên nhận trong app (không commit); report dựng native-intake-report.json, "trước mã" chứng bằng tổ tiên Git (ancestor_of_code);
//   tệp do người dùng đưa (--review) phải nằm trong app. Không có checkout Platform ⇒ BỎ QUA có lý do, bỏ qua KHÔNG phải đạt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { locatePlatform, profileDigestOf, runOperation } from '../src/toolchain.mjs';
import { loadInheritanceSource, OPERATIONS } from '../src/inheritance.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLATFORM = process.env.BIZCITY_PLATFORM_DIR ?? path.resolve(HERE, '../../../../bizcity-platform');
const work = mkdtempSync(path.join(tmpdir(), 'uiu05b-rec-'));
const env = { ...process.env, OPENSILK_CACHE_DIR: path.join(work, 'cache') };
const loc = (() => { try { return locatePlatform({ appDir: work, env, platformDir: PLATFORM }); } catch (e) { return { state: 'UNAVAILABLE', tried: [e.message] }; } })();
const skip = loc.state === 'READY' ? false : `pinned bizcity-platform not available (${loc.tried?.join('; ') || PLATFORM}) — SKIP, not PASS`;
test.after(() => rmSync(work, { recursive: true, force: true }));
const app = path.join(work, 'app');
const git = (...a) => execFileSync('git', a, { cwd: app, encoding: 'utf8' }).trim();
const run = (opId, flags = {}) => runOperation({ appDir: app, opId, flags, env, platformDir: PLATFORM });

test('allowlist: intake.start writes (receipt in the app), intake.report and intake.gate only read; no --out', () => {
  assert.equal(OPERATIONS['intake.start'].writes, true);
  assert.equal(OPERATIONS['intake.report'].writes, false);
  assert.equal(OPERATIONS['intake.gate'].writes, false);
  assert.ok(!OPERATIONS['intake.report'].options.includes('--out'), 'the report goes to stdout, never to a file outside the app');
  assert.deepEqual(OPERATIONS['intake.report'].fileOptions, ['--review']);
  // [2026-12-16 02:15 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b — commit Platform + băm hồ sơ do CLI điền (bizcity-platform #283), người dùng không khai
  assert.equal(OPERATIONS['intake.report'].stamp, true);
  for (const k of ['--profile', '--platform-commit']) assert.ok(!OPERATIONS['intake.report'].options.includes(k), `${k} is filled by the CLI`);
});

test('start before code ⇒ receipt; report proves "before code" by Git ancestry; files outside the app refused', { skip }, () => {
  mkdirSync(path.join(app, 'docs', 'silk'), { recursive: true });
  git('init', '-q'); git('config', 'user.email', 't@example.invalid'); git('config', 'user.name', 't'); git('config', 'core.autocrlf', 'false');
  writeFileSync(path.join(app, 'package.json'), '{"name":"demo","private":true}\n');
  writeFileSync(path.join(app, 'README.md'), '# demo\n');
  git('add', '-A'); git('commit', '-qm', 'base');
  const s = run('intake.start', { task: 'NT-1', ref: '#1', target: 'dev', query: 'làm tròn giá bán', decision: 'CREATE' });
  assert.equal(s.status, 'OK', s.output + s.stderr);
  const receipt = path.join(app, 'docs', 'silk', 'intake', 'NT-1.json');
  assert.ok(existsSync(receipt), 'receipt written in the app');
  assert.equal(git('status', '--porcelain', '--untracked-files=no'), '', 'start commits nothing');
  git('add', '-A'); git('commit', '-qm', 'intake: NT-1');
  mkdirSync(path.join(app, 'src')); writeFileSync(path.join(app, 'src', 'a.ts'), 'export const f = 1;\n');
  git('add', '-A'); git('commit', '-qm', 'code');
  const r = run('intake.report', { task: 'NT-1', base: 'HEAD~2', pr: '1', contributor: 'alice', mode: 'native-contributor', runs: 'x', compare: 'CLEAR', manual: '0,0,0' });
  assert.equal(r.status, 'OK', r.output + r.stderr);
  const rep = JSON.parse(r.output);
  assert.equal(rep.initial_decision.decision, 'CREATE');
  assert.equal(rep.initial_decision.ancestor_of_code, true, 'receipt commit is an ancestor of the first code commit');
  assert.equal(JSON.parse(readFileSync(receipt, 'utf8')).task_id ?? rep.task.task_id, 'NT-1');
  const profile = loadInheritanceSource();
  assert.equal(rep.environment.platform_commit, profile.platform_tooling.commit, 'the pinned commit, not "unknown" from the cache');
  assert.equal(rep.environment.profile_digest, profileDigestOf(profile));
  assert.equal(r.stderr, '', 'no git noise from the cache');
  // đúng lệnh contributor gõ: `bizcity tool run intake.report … > native-intake-report.json` cho JSON hợp lệ (không dòng tiêu đề)
  const BIN = path.join(HERE, '..', 'bin', 'bizcity.mjs');
  const viaBin = spawnSync(process.execPath, [BIN, 'tool', 'run', 'intake.report', '--platform', PLATFORM, '--task', 'NT-1', '--base', 'HEAD~2', '--pr', '1', '--contributor', 'alice', '--mode', 'native-contributor', '--runs', 'x', '--compare', 'CLEAR', '--manual', '0,0,0'], { cwd: app, env, encoding: 'utf8' });
  assert.equal(viaBin.status, 0, viaBin.stdout + viaBin.stderr);
  assert.equal(JSON.parse(viaBin.stdout).environment.platform_commit, profile.platform_tooling.commit, 'stdout is the report itself');
  assert.throws(() => run('intake.report', { task: 'NT-1', 'platform-commit': 'a'.repeat(40) }), /--platform-commit is not allowed/);
  assert.throws(() => run('intake.report', { task: 'NT-1', profile: 'sha256:x' }), /--profile is not allowed/);

  assert.throws(() => run('intake.report', { task: 'NT-1', review: '../outside.json' }), /outside the app/);
  const otherDrive = process.platform === 'win32' ? `${app[0] === 'Z' ? 'Y' : 'Z'}:\\review.json` : '/etc/review.json';
  assert.throws(() => run('intake.report', { task: 'NT-1', review: otherDrive }), /outside the app/, 'another drive / root is outside too');
  assert.throws(() => run('intake.report', { task: 'NT-1', out: 'x.json' }), /--out is not allowed/);
});
