// [2026-12-18 09:55 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05c SCG-7 — cờ ghi công / nguồn của silk.new đi qua parser THẬT của bizcity (main), không chỉ runOperation:
//   0.9.6 từ chối `tool run silk.new --contributor gh:x` vì parser trả chuỗi còn thao tác đòi danh sách; silk.shadow --business-path bị coi là công tắc.
//   Một lần ⇒ chuỗi (intake.report --contributor, migrate meta --from không đổi); lặp lại ⇒ danh sách. Không có checkout Platform ⇒ BỎ QUA có lý do, bỏ qua KHÔNG phải đạt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { main, parseArgs } from '../src/cli.mjs';
import { locatePlatform, runOperation } from '../src/toolchain.mjs';
import { OPERATIONS } from '../src/inheritance.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLATFORM = process.env.BIZCITY_PLATFORM_DIR ?? path.resolve(HERE, '../../../../bizcity-platform');
const work = mkdtempSync(path.join(tmpdir(), 'scg7-'));
const env = { ...process.env, OPENSILK_CACHE_DIR: path.join(work, 'cache') };
const loc = (() => { try { return locatePlatform({ appDir: work, env, platformDir: PLATFORM }); } catch (e) { return { state: 'UNAVAILABLE', tried: [e.message] }; } })();
const skip = loc.state === 'READY' ? false : `pinned bizcity-platform not available (${loc.tried?.join('; ') || PLATFORM}) — SKIP, not PASS`;
test.after(() => rmSync(work, { recursive: true, force: true }));

test('parser: --contributor / --from are a string once and a list when repeated; --business-path is a value, always a list', () => {
  assert.deepEqual(parseArgs(['--contributor', 'gh:a']).flags, { contributor: 'gh:a' });
  assert.deepEqual(parseArgs(['--contributor', 'gh:a', '--contributor', 'gh:b', '--from', '@1', '--from', '#2@3']).flags, { contributor: ['gh:a', 'gh:b'], from: ['@1', '#2@3'] });
  assert.deepEqual(parseArgs(['--from', '0.9.5', '--to', '0.9.6']).flags, { from: '0.9.5', to: '0.9.6' }, 'migrate meta --from stays a string');
  assert.deepEqual(parseArgs(['--business-path', 'apps/api/**']).flags, { 'business-path': ['apps/api/**'] });
  assert.throws(() => parseArgs(['--business-path']), /needs a value/);
});

async function cli(argv) {
  let out = ''; let err = '';
  const code = await main(argv, { env, cwd: work, stdout: (s) => { out += s; }, stderr: (s) => { err += s; } });
  return { code, out, err };
}

test('bizcity tool run silk.new --contributor x --contributor y --from @sha: a retrospective Silk credits both, through the real parser', { skip }, async () => {
  const app = path.join(work, 'app');
  const git = (...a) => execFileSync('git', a, { cwd: app, encoding: 'utf8' }).trim();
  mkdirSync(path.join(app, 'src'), { recursive: true });
  git('init', '-q'); git('config', 'user.email', 't@example.invalid'); git('config', 'user.name', 't'); git('config', 'core.autocrlf', 'false');
  writeFileSync(path.join(app, 'package.json'), '{"name":"demo","private":true}\n');
  writeFileSync(path.join(app, 'src', 'gia.ts'), 'export function lamTronGia(x: number) { return Math.round(x / 100) * 100; }\n');
  git('add', '-A'); git('commit', '-qm', 'code');
  const sha = git('rev-parse', 'HEAD');
  const base = ['tool', 'run', 'silk.new', '--app', app, '--platform', PLATFORM, '--json', '--repo-name', 'local/demo', '--origin', 'retrospective', '--title', 'Làm tròn giá', '--intent', 'Giá bán làm tròn tới 100 đồng', '--rule', 'Giá bán làm tròn tới 100 đồng|src/gia.ts#lamTronGia'];
  const one = await cli([...base, '--id', 'ban-hang.mot', '--contributor', 'gh:alice', '--from', `@${sha}`]);
  assert.equal(one.code, 0, one.out + one.err);
  assert.match(readFileSync(path.join(app, 'docs', 'silk', 'ban-hang.mot.silk.md'), 'utf8'), /alice/, 'one --contributor reaches the tool');
  const two = await cli([...base, '--id', 'ban-hang.hai', '--distinct-from', 'ban-hang.mot', '--contributor', 'gh:alice', '--contributor', 'gh:bob', '--from', `@${sha}`]);
  assert.equal(two.code, 0, two.out + two.err);
  const body = readFileSync(path.join(app, 'docs', 'silk', 'ban-hang.hai.silk.md'), 'utf8');
  assert.match(body, /alice/); assert.match(body, /bob/, 'repeated --contributor reaches the tool');
});

test('a one-value flag given twice is refused with a clear message, not "not allowed"', () => {
  assert.throws(() => runOperation({ appDir: work, opId: 'intake.report', flags: { contributor: ['gh:a', 'gh:b'] }, env, platformDir: PLATFORM }), /--contributor takes one value for this operation \(given 2\)/);
});

// [2026-12-18 10:07 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05c SCG-7 — mọi cờ có giá trị của allowlist phải qua được parser (0.9.6 thiếu --pr-body, --assets)
test('every value flag in the tool allowlist is a value flag of the parser', () => {
  const missing = Object.entries(OPERATIONS).flatMap(([id, o]) => [...o.options, ...o.multiOptions, ...o.fileOptions]
    .filter((f) => { const v = parseArgs([f, 'x']).flags[f.slice(2)]; return v !== 'x' && !(Array.isArray(v) && v[0] === 'x'); }).map((f) => `${f} (${id})`));
  assert.deepEqual(missing, []);
});

test('bizcity tool run silk.gate --pr-body <file>: the PR body reaches the gate through the real parser', { skip }, async () => {
  const app = path.join(work, 'gate');
  const git = (...a) => execFileSync('git', a, { cwd: app, encoding: 'utf8' }).trim();
  mkdirSync(path.join(app, 'docs'), { recursive: true });
  git('init', '-q', '-b', 'main'); git('config', 'user.email', 't@example.invalid'); git('config', 'user.name', 't'); git('config', 'core.autocrlf', 'false');
  writeFileSync(path.join(app, 'package.json'), '{"name":"demo","private":true}\n');
  git('add', '-A'); git('commit', '-qm', 'base');
  writeFileSync(path.join(app, 'docs', 'a.md'), 'x\n'); git('add', '-A'); git('commit', '-qm', 'docs');
  writeFileSync(path.join(app, 'body.md'), 'Silk: NO-OP — docs only\n');
  const r = await cli(['tool', 'run', 'silk.gate', '--app', app, '--platform', PLATFORM, '--json', '--base', 'HEAD~1', '--pr-body', 'body.md']);
  assert.equal(r.code, 0, r.out + r.err);
  assert.equal(JSON.parse(r.out).data.operation, 'silk.gate');
});
