// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-17 09:19 AM Johnny Chu - Chu Hoàng Anh] ONE-SILK ATM-1 — Trust Silk xếp tệp test lên trước: phạm vi đủ, thứ tự truy được về Silk, đổi Silk ⇒ đổi thứ tự, lượt chạy thật đo thời gian tới lỗi đầu
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../dist/runner/config.js';
import { buildPlan } from '../dist/runner/plan.js';
import { prioritizePlan, rankFiles, readTrustSilks } from '../dist/runner/priority.js';
import { verifyRun } from '../dist/evidence/index.js';

const BIN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'bizcity-test.mjs');
const TMP = mkdtempSync(path.join(tmpdir(), 'atr-prio-'));
after(() => rmSync(TMP, { recursive: true, force: true }));
let seq = 0;

const silk = (id, kind, refs, failures = 0) => [
  '---', 'silk: bizcity_silk_thread@1', `kind: ${kind}`, `id: ${id}`, 'version: 0.1.0', 'commit: 0123456789abcdef0123456789abcdef01234567', '---', '',
  `# Silk — ${id}`, '', '## Tests', '', ...refs.map((r) => `- Verifier: \`${r}#case\``), '', '## Cảnh báo', '',
  ...Array.from({ length: failures }, (_, i) => `- Lỗi đã gặp \`docs/LOI-DA-GAP.md#L-${100 + i}\` (đã sửa)`), '',
].join('\n');

function write(dir, files) {
  for (const [f, body] of Object.entries(files)) { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); writeFileSync(path.join(dir, f), body); }
}
function repo(files, config = {}, app = '.') {
  const dir = path.join(TMP, `repo-${++seq}`);
  write(dir, files);
  writeFileSync(path.join(dir, app, 'bizcity.test.json'), JSON.stringify({ repo: 'fixture-app', runner: 'node-test', suffix: ['.test.mjs'], ...config }));
  writeFileSync(path.join(dir, 'package-lock.json'), '{}');
  for (const args of [['init', '-q'], ['add', '.'], ['-c', 'user.name=t', '-c', 'user.email=t@test.invalid', 'commit', '-qm', 'x']]) assert.equal(spawnSync('git', ['-C', dir, ...args]).status, 0);
  return { dir, cfg: path.join(dir, app, 'bizcity.test.json'), root: path.join(TMP, `evidence-${seq}`) };
}
function cli(r, args) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const p = spawnSync(process.execPath, [BIN, ...args, '--config', r.cfg, '--root', r.root], { env, encoding: 'utf8', timeout: 150_000 });
  return { code: p.status, out: p.stdout + p.stderr, id: /run_id (\S+)/.exec(p.stdout)?.[1] };
}
const ok = (name) => `import { test } from 'node:test';\ntest('${name}', () => {});\n`;
const slow = (name) => `import { test } from 'node:test';\ntest('${name}', async () => { await new Promise((r) => setTimeout(r, 400)); });\n`;
const bad = (name) => `import { test } from 'node:test';\nimport assert from 'node:assert/strict';\ntest('${name}', () => { assert.equal(1, 2); });\n`;

test('ATM-1 đọc: chỉ Silk kind trust; refs bỏ #symbol; đếm lỗi đã gặp; băm đúng văn bản', () => {
  const r = repo({
    'docs/silk/trust.a.silk.md': silk('trust.a', 'trust', ['test/a.test.mjs', 'tools/x.mjs'], 2),
    'docs/silk/biz.silk.md': silk('biz', 'business', ['test/b.test.mjs']),
    'test/a.test.mjs': ok('a'), 'test/b.test.mjs': ok('b'),
  });
  const silks = readTrustSilks(r.dir);
  assert.deepEqual(silks.map((s) => [s.id, s.refs, s.failures]), [['trust.a', ['docs/LOI-DA-GAP.md', 'test/a.test.mjs', 'tools/x.mjs'], 2]]);
  assert.match(silks[0].digest, /^sha256:[0-9a-f]{64}$/);
  assert.deepEqual(readTrustSilks(path.join(r.dir, 'test')), [], 'không có docs/silk ⇒ rỗng, không lỗi');
});

test('ATM-1 xếp: phạm vi giữ nguyên, tệp có Silk lên trước theo điểm, còn lại giữ thứ tự, mẻ độc quyền vẫn cuối', () => {
  const r = repo({
    'docs/silk/trust.a.silk.md': silk('trust.a', 'trust', ['test/z.test.mjs']),
    'docs/silk/trust.b.silk.md': silk('trust.b', 'trust', ['test/m.test.mjs', 'test/site-q.test.mjs'], 1),
    'test/a.test.mjs': ok('a'), 'test/m.test.mjs': ok('m'), 'test/site-q.test.mjs': ok('q'), 'test/z.test.mjs': ok('z'),
  }, { serial: ['test/site-'] });
  const config = loadConfig(r.cfg);
  const plain = buildPlan(r.dir, config);
  const prio = prioritizePlan(plain, config, readTrustSilks(r.dir), '');
  assert.equal(prio.scope, 'full');
  assert.deepEqual(prio.files, plain.files, 'danh sách tệp (và băm test) không đổi');
  assert.equal(prio.test_digest, plain.test_digest);
  assert.deepEqual(prio.batches.flatMap((b) => b.files).sort(), plain.files, 'mỗi tệp đúng một lần');
  assert.deepEqual(prio.batches.map((b) => [b.files[0], b.exclusive]), [['test/m.test.mjs', false], ['test/z.test.mjs', false], ['test/a.test.mjs', false], ['test/site-q.test.mjs', true]]);
  assert.deepEqual(prio.priority.ranked.map((x) => [x.file, x.score]), [['test/m.test.mjs', 3], ['test/site-q.test.mjs', 3], ['test/z.test.mjs', 1]]);
  assert.deepEqual(prio.priority.ranked[0].reasons, ['trust.b@0.1.0 (1 known failure)']);
  assert.equal(prio.priority.silks.length, 2);
  assert.ok(prio.priority.silks.every((s) => s.digest && s.commit && !('refs' in s)), 'nguồn: id, phiên bản, commit, băm');
  assert.notEqual(prio.plan_digest, plain.plan_digest);
  assert.equal(prioritizePlan(plain, config, readTrustSilks(r.dir), '').plan_digest, prio.plan_digest, 'tất định');
  // không có Trust Silk ⇒ đúng thứ tự cũ
  assert.deepEqual(prioritizePlan(plain, config, [], '').batches, plain.batches);
});

test('ATM-1 âm: đổi Silk (thêm lỗi đã gặp) đổi thứ tự và băm; kế hoạch một phần bị từ chối; ref ngoài app không được tính', () => {
  const files = ['test/a.test.mjs', 'test/b.test.mjs'];
  const one = [{ id: 's1', version: '0.1.0', commit: '', path: 'p1', digest: 'd1', refs: ['test/a.test.mjs'], failures: 0 }, { id: 's2', version: '0.1.0', commit: '', path: 'p2', digest: 'd2', refs: ['test/b.test.mjs'], failures: 0 }];
  assert.deepEqual(rankFiles(files, one, '').ranked.map((x) => x.file), ['test/a.test.mjs', 'test/b.test.mjs']);
  const evolved = [one[0], { ...one[1], version: '0.2.0', digest: 'd2b', failures: 1 }];
  assert.deepEqual(rankFiles(files, evolved, '').ranked.map((x) => x.file), ['test/b.test.mjs', 'test/a.test.mjs'], 'EVOLVE / lỗi mới ⇒ thứ tự mới');
  // app nằm trong thư mục con: ref phải mang tiền tố app; ref của app khác không chạm
  const sub = rankFiles(files, [{ ...one[0], refs: ['apps/api/test/a.test.mjs', 'apps/web/test/b.test.mjs'] }], 'apps/api');
  assert.deepEqual([sub.ranked.map((x) => x.file), sub.outside], [['test/a.test.mjs'], 1]);
  const r = repo({ 'test/a.test.mjs': ok('a'), 'test/b.test.mjs': ok('b') });
  const config = loadConfig(r.cfg);
  const plan = buildPlan(r.dir, config);
  assert.throws(() => prioritizePlan({ ...plan, scope: 'partial' }, config, one, ''), /only a full plan/);
});

test('ATM-1 chạy thật: cùng phạm vi và cùng kết quả; xếp ưu tiên đưa tệp hỏng mà Silk nêu lên mẻ đầu, đo first_failure_ms; chạy lại mẻ khác thứ tự bị từ chối', () => {
  const files = { 'docs/silk/trust.k.silk.md': silk('trust.k', 'trust', ['test/z-known.test.mjs'], 1), 'test/z-known.test.mjs': bad('z') };
  for (const n of ['a', 'b', 'c', 'd']) files[`test/${n}.test.mjs`] = slow(n);
  const r = repo(files);
  const plain = cli(r, ['run', '--workers', '1']);
  const prio = cli(r, ['run', '--workers', '1', '--prioritize']);
  assert.equal(plain.code, 1, plain.out);
  assert.equal(prio.code, 1, prio.out);
  for (const x of [plain, prio]) assert.match(x.out, /FAIL \(not a full PASS\) · files 5\/5 · 4 passed, 1 failed/);
  const read = (id, name) => JSON.parse(readFileSync(path.join(r.root, 'runs', id, ...name), 'utf8'));
  const [mp, mq] = [read(plain.id, ['manifest.json']), read(prio.id, ['manifest.json'])];
  assert.deepEqual(mp.counts, mq.counts, 'xếp ưu tiên không đổi kết quả');
  const ttff = (m) => m.metrics.find((x) => x.key === 'first_failure_ms')?.value;
  assert.ok(ttff(mq) < ttff(mp), `ưu tiên ${ttff(mq)} ms phải sớm hơn thường ${ttff(mp)} ms`);
  assert.ok(mq.recipe.command.includes('--prioritize'));
  const planP = read(prio.id, ['artifacts', 'plan.json']);
  assert.deepEqual(planP.batches[0].files, ['test/z-known.test.mjs']);
  assert.equal(planP.priority.silks[0].id, 'trust.k');
  for (const id of [plain.id, prio.id]) assert.equal(verifyRun(r.root, id).ok, true, id);
  // mẻ 1 của lượt ưu tiên là tệp khác mẻ 1 của lượt thường: không cho ghép
  const retry = cli(r, ['run', '--batch', '1', '--retry-of', prio.id]);
  assert.equal(retry.code, 2, retry.out);
  assert.match(retry.out, /different test order/);
  const same = cli(r, ['run', '--batch', '1', '--retry-of', prio.id, '--prioritize']);
  assert.equal(same.code, 1, same.out);
  assert.match(same.out, /files 1\/1 · 0 passed, 1 failed/);
  const plan = cli(r, ['plan', '--prioritize']);
  assert.match(plan.out, /priority: 1 file\(s\) moved forward by 1 Trust Silk/);
});
