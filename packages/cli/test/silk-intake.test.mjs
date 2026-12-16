// [2026-12-16 11:43 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05a — nghiệm thu Native Intake bằng công cụ Silk THẬT ở commit ghim (bizcity tool run), trên một app mẫu:
//   UIU-AT-09 (tìm / trùng ý định) · UIU-AT-10 (NO-OP / EVOLVE / CREATE / REUSE sai) · UIU-AT-12 (reconcile REVIEW, thiếu bất biến, quyết định mở) · UIU-AT-13 (đồng ý chia sẻ).
//   Cần một checkout bizcity-platform có commit ghim (BIZCITY_PLATFORM_DIR, mặc định ../../../bizcity-platform). Không có ⇒ BỎ QUA có ghi lý do — bỏ qua KHÔNG phải đạt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runOperation, locatePlatform } from '../src/toolchain.mjs';
import { OPERATIONS } from '../src/inheritance.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLATFORM = process.env.BIZCITY_PLATFORM_DIR ?? path.resolve(HERE, '../../../../bizcity-platform');
const work = mkdtempSync(path.join(tmpdir(), 'uiu05-'));
const env = { ...process.env, OPENSILK_CACHE_DIR: path.join(work, 'cache') };
const loc = (() => { try { return locatePlatform({ appDir: work, env, platformDir: PLATFORM }); } catch (e) { return { state: 'UNAVAILABLE', tried: [e.message] }; } })();
const skip = loc.state === 'READY' ? false : `pinned bizcity-platform not available (${loc.tried?.join('; ') || PLATFORM}) — SKIP, not PASS`;
test.after(() => rmSync(work, { recursive: true, force: true }));

const app = path.join(work, 'app');
const git = (...a) => execFileSync('git', a, { cwd: app, encoding: 'utf8' }).trim();
const put = (rel, text) => { mkdirSync(path.dirname(path.join(app, rel)), { recursive: true }); writeFileSync(path.join(app, rel), text); };
const commit = (msg) => { git('add', '-A'); git('commit', '-qm', msg); return git('rev-parse', 'HEAD'); };
const run = (opId, positional = [], flags = {}) => runOperation({ appDir: app, opId, positional, flags, env, platformDir: PLATFORM });
const gateOf = (msg) => run('silk.gate', [], { base: git('rev-parse', 'HEAD~1'), head: git('rev-parse', 'HEAD') }).status ?? msg;

function silk(id, { title, intent, pin, rules, extra = '', body = '' }) {
  return `---\nsilk: bizcity_silk_thread@1\nid: ${id}\ntitle: ${title}\nintent: ${intent}\nversion: 0.1.0\nlanguage: vi\nrepo: o/r\ncommit: ${pin}\nupdated: 2026-12-16\norigin: native\nspec: decided\nimplementation: implemented\nverification: reported\nacceptance: pending\nsharing: repo\n${extra}---\n\n## Ý định\n${intent}.\n\n## Quy tắc hiện hành\n\n| ID | Loại | Quy tắc | Nguồn |\n|---|---|---|---|\n${rules}\n${body}\n## Nguồn\n- \`src/domain/\`\n`;
}

let pin;
test('setup: app with one Silk, pinned tooling indexes it', { skip }, () => {
  mkdirSync(app);
  git('init', '-q'); git('config', 'user.email', 't@example.invalid'); git('config', 'user.name', 't'); git('config', 'core.autocrlf', 'false');
  put('package.json', '{"name":"demo","private":true}\n');
  put('README.md', '# demo\n'); // silk check nhận ra commit ghim qua README.md / .gitignore
  put('src/domain/price.ts', 'export function roundPrice(x: number) { return Math.round(x / 500) * 500; }\n');
  put('web/a.css', 'a { color: red; }\n');
  pin = commit('base');
  put('docs/silk/pricing.rounding.silk.md', silk('pricing.rounding', { title: 'Làm tròn giá bán', intent: 'làm tròn giá bán lẻ tới 500 đồng', pin, rules: '| R01 | invariant | giá bán lẻ làm tròn tới 500 đồng | `src/domain/price.ts#roundPrice` |' }));
  assert.equal(run('silk.index', [], { check: true }).status, 'INDEX_STALE', 'no index yet ⇒ INDEX_STALE, not OK');
  assert.equal(run('silk.index').status, 'OK');
  const first = readFileSync(path.join(app, 'docs/silk/index.json'));
  assert.equal(run('silk.index').status, 'OK');
  assert.deepEqual(readFileSync(path.join(app, 'docs/silk/index.json')), first, 'index rebuilt byte for byte');
  assert.equal(run('silk.index', [], { check: true }).status, 'OK');
  const chk = run('silk.check');
  assert.equal(chk.status, 'OK', chk.output);
  commit('docs(silk): pricing.rounding\n\nSilk: CREATE pricing.rounding');
});

test('UIU-AT-09: existing intent is found; a near duplicate is flagged; a miss is never a local hit', { skip }, () => {
  const found = run('silk.find', ['làm', 'tròn', 'giá']);
  assert.equal(found.status, 'OK');
  assert.match(found.output, /^pricing\.rounding — /m);
  assert.equal(run('silk.dupes', ['làm tròn giá bán lẻ']).status, 'DUPLICATES');
  assert.equal(run('silk.dupes', ['đổi trả hàng trong bảy ngày']).status, 'OK');
  const miss = run('silk.find', ['zzqx kwyj']);
  assert.ok(['NOT_FOUND', 'LIBRARY_ONLY'].includes(miss.status), miss.status);
  assert.doesNotMatch(miss.output, /đọc: docs\/silk\//);
});

test('UIU-AT-10: UI-only ⇒ NOT_BUSINESS; rule change needs a decision; EVOLVE keeps the id; CREATE after dupes; REUSE of nothing is INVALID', { skip }, () => {
  put('web/a.css', 'a { color: blue; }\n');
  commit('style: màu liên kết');
  assert.equal(gateOf(), 'NOT_BUSINESS', 'UI-only change: no Silk decision needed (NO-OP)');

  put('src/domain/price.ts', 'export function roundPrice(x: number) { return Math.round(x / 1000) * 1000; }\n');
  commit('feat: làm tròn 1000');
  assert.equal(gateOf(), 'MISSING', 'business rule changed without a Silk decision');
  git('reset', '-q', '--soft', 'HEAD~1');
  const doc = readFileSync(path.join(app, 'docs/silk/pricing.rounding.silk.md'), 'utf8').replace('version: 0.1.0', 'version: 0.2.0').replace('tới 500 đồng |', 'tới 1000 đồng |');
  put('docs/silk/pricing.rounding.silk.md', doc);
  commit('feat: làm tròn 1000\n\nSilk: EVOLVE pricing.rounding');
  assert.equal(gateOf(), 'COVERED');
  assert.match(readFileSync(path.join(app, 'docs/silk/pricing.rounding.silk.md'), 'utf8'), /^id: pricing\.rounding$/m, 'EVOLVE keeps the stable id');

  put('src/domain/price.ts', 'export function roundPrice(x: number) { return Math.round(x / 1000) * 1000; } // tên biến\n');
  commit('refactor: chú thích\n\nSilk: NO-OP — chỉ thêm chú thích, không đổi luật');
  assert.equal(gateOf(), 'COVERED', 'NO-OP with a reason is a valid decision');

  put('src/domain/price.ts', 'export function roundPrice(x: number) { return Math.round(x / 1000) * 1000; }\n');
  commit('refactor: bỏ chú thích\n\nSilk: NO-OP');
  assert.equal(gateOf(), 'INVALID', 'NO-OP without a reason');

  put('src/domain/returns.ts', 'export function canReturn(days: number) { return days <= 7; }\n');
  commit('feat: đổi trả\n\nSilk: REUSE returns.khong-co');
  assert.equal(gateOf(), 'INVALID', 'REUSE of a Silk that does not exist');
  git('reset', '-q', '--soft', 'HEAD~1');

  assert.equal(run('silk.dupes', ['khách đổi trả hàng trong bảy ngày']).status, 'OK', 'distinct intent: no duplicate');
  // một PR hai commit: mã trước, sợi ghim vào commit có mã (nguồn của quy tắc phải có ở commit ghim); gate xét cả PR
  const prBase = git('rev-parse', 'HEAD');
  const code = commit('feat: đổi trả trong 7 ngày');
  put('docs/silk/returns.window.silk.md', silk('returns.window', { title: 'Hạn đổi trả', intent: 'khách đổi trả hàng trong bảy ngày', pin: code, rules: '| R01 | policy | đổi trả trong 7 ngày | `src/domain/returns.ts#canReturn` |' }));
  assert.equal(run('silk.index', [], { check: true }).status, 'INDEX_STALE', 'new Silk without index ⇒ INDEX_STALE');
  assert.equal(run('silk.index').status, 'OK');
  const chk = run('silk.check');
  assert.equal(chk.status, 'OK', chk.output);
  commit('docs(silk): returns.window\n\nSilk: CREATE returns.window');
  assert.equal(run('silk.gate', [], { base: prBase, head: git('rev-parse', 'HEAD') }).status, 'COVERED', 'CREATE covers the PR');
});

test('UIU-AT-12: changed rule source ⇒ REVIEW, never auto-accepted; missing invariant and open decision ⇒ INCOMPLETE; dangling and cyclic relations ⇒ INVALID', { skip }, () => {
  const rec = run('silk.reconcile', [], { ref: 'HEAD' });
  assert.equal(rec.status, 'REVIEW', rec.output);
  assert.throws(() => run('silk.reconcile', [], { ref: 'HEAD', write: true }), (e) => e.code === 'CLI_USAGE' && e.exit === 2, 'no --write through the CLI: REVIEW stays for a person');

  const proj = run('silk.project', ['returns.window']);
  assert.equal(proj.status, 'OK', proj.attention.join('\n'));
  put('docs/silk/pricing.vat.silk.md', silk('pricing.vat', { title: 'Giá gồm thuế', intent: 'giá bán lẻ đã gồm thuế giá trị gia tăng', pin: git('rev-parse', 'HEAD'), rules: '| R01 | invariant | giá niêm yết gồm thuế | `src/domain/price.ts#roundPrice` |', extra: 'requires: [pricing.discount]\n', body: '\n## Chưa quyết\n\nQ1 làm tròn trước hay sau thuế.\n' }));
  const gap = run('silk.project', ['pricing.vat']);
  assert.equal(gap.status, 'INCOMPLETE');
  assert.ok(gap.attention.some((a) => a.startsWith('open decision Q1')), gap.attention.join('\n'));
  assert.ok(gap.attention.some((a) => a.includes('pricing.discount')), 'missing required invariant is named');
  assert.equal(run('silk.check').status, 'INVALID', 'dangling requires');

  put('docs/silk/pricing.discount.silk.md', silk('pricing.discount', { title: 'Chiết khấu', intent: 'chiết khấu theo hạng khách', pin: git('rev-parse', 'HEAD'), rules: '| R01 | invariant | chiết khấu không âm | `src/domain/price.ts#roundPrice` |', extra: 'requires: [pricing.vat]\n' }));
  const cyc = run('silk.check');
  assert.equal(cyc.status, 'INVALID');
  assert.match(cyc.output, /SILK-13/, 'cycle reported');
  rmSync(path.join(app, 'docs/silk/pricing.vat.silk.md')); rmSync(path.join(app, 'docs/silk/pricing.discount.silk.md'));
});

test('UIU-AT-13 (consent): library sharing needs consent; nothing in the CLI publishes', { skip }, () => {
  const p = path.join(app, 'docs/silk/returns.window.silk.md');
  const before = readFileSync(p, 'utf8');
  writeFileSync(p, before.replace('sharing: repo', 'sharing: library'));
  assert.equal(run('silk.check').status, 'INVALID', 'sharing: library without consent_ref');
  writeFileSync(p, before);
  assert.throws(() => run('silk.publish'), (e) => e.code === 'UIU_TOOL_UNSUPPORTED');
  for (const [id, s] of Object.entries(OPERATIONS)) assert.ok(!s.args.includes('publish') && !s.switches.includes('--library'), `${id} must not publish`);
});
