// [2026-12-16 02:39 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-AT-20 — tạo sợi bằng lệnh qua bizcity tool run silk.new, công cụ THẬT ở commit ghim (bizcity-platform #284):
//   --rule lặp được; nguồn phải có ở HEAD (app tạm không có README / .gitignore: SILK-6 xét commit thật, bizcity-platform #285); tạo lại / thiếu nguồn ⇒ INVALID, không ghi; sợi commit đúng như máy sinh ⇒ intake report KHÔNG tính viết tay,
//   sửa tay trước commit đầu ⇒ tính viết tay (dù --manual khai 0). Không có checkout Platform ⇒ BỎ QUA có lý do, bỏ qua KHÔNG phải đạt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { locatePlatform, runOperation } from '../src/toolchain.mjs';
import { OPERATIONS } from '../src/inheritance.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLATFORM = process.env.BIZCITY_PLATFORM_DIR ?? path.resolve(HERE, '../../../../bizcity-platform');
const work = mkdtempSync(path.join(tmpdir(), 'uiu-at20-'));
const env = { ...process.env, OPENSILK_CACHE_DIR: path.join(work, 'cache') };
const loc = (() => { try { return locatePlatform({ appDir: work, env, platformDir: PLATFORM }); } catch (e) { return { state: 'UNAVAILABLE', tried: [e.message] }; } })();
const skip = loc.state === 'READY' ? false : `pinned bizcity-platform not available (${loc.tried?.join('; ') || PLATFORM}) — SKIP, not PASS`;
test.after(() => rmSync(work, { recursive: true, force: true }));

const RULES = ['Giá bán làm tròn tới 100 đồng|src/gia.ts#lamTronGia', 'Không làm tròn giá âm|src/gia.ts#lamTronGia'];
const NEW = (task, id) => ({ id, title: 'Làm tròn giá bán', intent: 'Giá bán hiển thị và lưu được làm tròn tới 100 đồng', rule: RULES, keywords: 'giá,làm tròn', task, 'repo-name': 'local/demo' }); // app tạm không có remote ⇒ phải khai chủ (bizcity-platform #288)

/** App git tạm: một commit gốc + biên nhận intake.start (CREATE) + một commit mã. */
function appWithCode(name, task) {
  const app = path.join(work, name);
  const git = (...a) => execFileSync('git', a, { cwd: app, encoding: 'utf8' }).trim();
  mkdirSync(path.join(app, 'docs', 'silk'), { recursive: true });
  git('init', '-q'); git('config', 'user.email', 't@example.invalid'); git('config', 'user.name', 't'); git('config', 'core.autocrlf', 'false');
  writeFileSync(path.join(app, 'package.json'), '{"name":"demo","private":true}\n');
  git('add', '-A'); git('commit', '-qm', 'base');
  const run = (opId, flags) => runOperation({ appDir: app, opId, flags, env, platformDir: PLATFORM });
  assert.equal(run('intake.start', { task, ref: '#1', target: 'dev', query: 'làm tròn giá bán', decision: 'CREATE' }).status, 'OK');
  git('add', '-A'); git('commit', '-qm', `intake: ${task}`);
  mkdirSync(path.join(app, 'src')); writeFileSync(path.join(app, 'src', 'gia.ts'), 'export function lamTronGia(x: number) { return x < 0 ? x : Math.round(x / 100) * 100; }\n');
  git('add', '-A'); git('commit', '-qm', 'code');
  return { app, git, run };
}

test('allowlist: silk.new writes in the app, --rule repeats, nothing else (no --out, no --repo override)', () => {
  const op = OPERATIONS['silk.new'];
  assert.equal(op.writes, true);
  assert.deepEqual(op.multiOptions, ['--rule', '--contributor', '--from']); // [2026-12-18 04:09 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05c SCG-4b — ghi công + nguồn gốc (bizcity-platform #296)
  for (const k of ['--out', '--repo', '--dir']) assert.ok(!op.options.includes(k), `${k} not allowed`);
});

test('UIU-AT-20 silk.new: Silk created by a command from rules whose sources exist at HEAD; repeat and missing source refused; flags outside the allowlist refused', { skip }, () => {
  const { app, run, git } = appWithCode('a', 'NT-1');
  const r = run('silk.new', NEW('NT-1', 'ban-hang.lam-tron-gia'));
  assert.equal(r.status, 'OK', r.output + r.stderr);
  const silk = path.join(app, 'docs', 'silk', 'ban-hang.lam-tron-gia.silk.md');
  assert.ok(existsSync(silk), 'Silk written in the app');
  const body = readFileSync(silk, 'utf8');
  assert.match(body, /Giá bán làm tròn tới 100 đồng/); assert.match(body, /Không làm tròn giá âm/, 'both repeated --rule reached the tool');
  const scaffold = JSON.parse(readFileSync(path.join(app, 'docs', 'silk', 'intake', 'NT-1.scaffold.ban-hang.lam-tron-gia.json'), 'utf8'));
  assert.equal(scaffold.rules, 2); assert.equal(scaffold.tool, 'silk.new');

  assert.match(body, /^repo: local\/demo$/m, 'owner from --repo-name, never unknown');
  assert.equal(run('silk.new', NEW('NT-1', 'ban-hang.lam-tron-gia')).status, 'INVALID', 'creating it again is EVOLVE, not CREATE');
  // [2026-12-16 03:12 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-AT-20 — không remote, không --repo-name ⇒ từ chối (không ghi chủ "unknown"); --origin retrospective được giữ nguyên
  const { 'repo-name': _omit, ...noOwner } = NEW('NT-1', 'ban-hang.khong-chu');
  const refused = run('silk.new', { ...noOwner, 'distinct-from': 'ban-hang.lam-tron-gia' });
  assert.equal(refused.status, 'INVALID', refused.output + refused.stderr);
  assert.ok(!existsSync(path.join(app, 'docs', 'silk', 'ban-hang.khong-chu.silk.md')));
  const { task: _noTask, ...untasked } = NEW(null, 'ban-hang.cu');
  // [2026-12-18 04:09 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05c SCG-4b — sợi hồi cứu phải ghi công người đóng góp và dẫn commit gốc (bizcity-platform #296); thiếu ⇒ INVALID, không ghi
  const retroBare = run('silk.new', { ...untasked, id: 'ban-hang.cu-tran', origin: 'retrospective', 'distinct-from': 'ban-hang.lam-tron-gia', intent: 'Quy tắc cũ đã có trong mã, giữ lại khi gặp' });
  assert.equal(retroBare.status, 'INVALID', 'retrospective without contributor / origin is refused');
  assert.ok(!existsSync(path.join(app, 'docs', 'silk', 'ban-hang.cu-tran.silk.md')));
  const retro = run('silk.new', { ...untasked, origin: 'retrospective', 'distinct-from': 'ban-hang.lam-tron-gia', intent: 'Quy tắc cũ đã có trong mã, giữ lại khi gặp', contributor: ['gh:alice'], from: [`@${git('rev-parse', 'HEAD')}`] });
  assert.equal(retro.status, 'OK', retro.output + retro.stderr);
  const retroBody = readFileSync(path.join(app, 'docs', 'silk', 'ban-hang.cu.silk.md'), 'utf8');
  assert.match(retroBody, /^origin: retrospective$/m);
  assert.match(retroBody, /## Ghi công/); assert.match(retroBody, /alice/); assert.match(retroBody, /UIU-05b/, 'marked as not native evidence');
  const missing = run('silk.new', { 'repo-name': 'local/demo', id: 'ban-hang.khac', title: 'Khác', intent: 'Một quy tắc khác hẳn', rule: ['Quy tắc khác|src/khong-co.ts#x'], 'distinct-from': 'ban-hang.lam-tron-gia' });
  assert.equal(missing.status, 'INVALID', missing.output + missing.stderr);
  assert.ok(!existsSync(path.join(app, 'docs', 'silk', 'ban-hang.khac.silk.md')), 'nothing written when refused');
  assert.throws(() => run('silk.new', { ...NEW('NT-1', 'x.y'), out: 'f' }), /--out is not allowed/);
  assert.throws(() => run('silk.new', { ...NEW('NT-1', 'x.y'), rule: true }), /--rule is not allowed/, 'a repeatable flag needs a value'); // [2026-12-18 09:55 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05c SCG-7 — một chuỗi giờ được nhận (một lần --contributor); cờ trơn vẫn bị từ chối
});

test('UIU-AT-20 intake.report: Silk committed as generated ⇒ not hand-written; edited before its first commit ⇒ hand-written even with --manual 0', { skip }, () => {
  const report = (name, edit) => {
    const { app, git, run } = appWithCode(name, 'NT-2');
    assert.equal(run('silk.new', NEW('NT-2', 'ban-hang.lam-tron-gia')).status, 'OK');
    if (edit) appendFileSync(path.join(app, 'docs', 'silk', 'ban-hang.lam-tron-gia.silk.md'), '\nghi chú viết tay\n');
    git('add', '-A'); git('commit', '-qm', 'silk');
    const r = run('intake.report', { task: 'NT-2', base: 'HEAD~3', pr: '2', contributor: 'alice', mode: 'native-contributor', runs: 'x', compare: 'CLEAR', manual: '0,0,0' });
    assert.equal(r.status, 'OK', r.output + r.stderr);
    return JSON.parse(r.output);
  };
  assert.equal(report('gen', false).manual.routine_silk_authoring, 0, 'tool-authored Silk is not manual authoring');
  assert.ok(report('hand', true).manual.routine_silk_authoring >= 1, 'an edited first commit counts as hand-written');
});
