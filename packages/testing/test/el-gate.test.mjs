// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 08:09 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-06b (UIU-AT-14 trong hook của app) — `bizcity-evidence gate` trên repo git thật, node --test thật:
//   lượt nền chạy trong worktree tách ở điểm rẽ nhánh rồi gỡ; ca mới hỏng ⇒ REGRESSION (thoát 1), nợ cũ vẫn hiện; chạy lại dùng lại đúng lượt nền;
//   sửa xong ⇒ CLEAR; không có điểm rẽ / không có JUnit / cài lượt nền hỏng ⇒ UNKNOWN (thoát 3), không bao giờ CLEAR.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BIN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'bizcity-evidence.mjs');
const TMP = mkdtempSync(path.join(tmpdir(), 'el-gate-'));
after(() => rmSync(TMP, { recursive: true, force: true }));
const APP = path.join(TMP, 'app');
const LEDGER = path.join(TMP, 'ledger');
const git = (...a) => { const r = spawnSync('git', a, { cwd: APP, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const SUITE = (body) => `import { test, describe } from 'node:test';\nimport assert from 'node:assert/strict';\n${body}\n`;
const OLD_DEBT = "describe('thuế', () => { test('làm tròn thuế > 0', () => assert.equal(1, 2)); });";
const commit = (body, msg) => { writeFileSync(path.join(APP, 'tinh-gia.test.mjs'), SUITE(body)); git('add', '-A'); git('commit', '-q', '-m', msg); return git('rev-parse', 'HEAD'); };
const TEST_CMD = [process.execPath, '--test', '--test-reporter=spec', '--test-reporter-destination=stdout', '--test-reporter=junit', '--test-reporter-destination=out/junit.xml', 'tinh-gia.test.mjs'];
/** `extra` goes first: the CLI reads the first occurrence of a flag, so it overrides the defaults. */
function gate(extra = [], cmd = TEST_CMD) {
  const r = spawnSync(process.execPath, [BIN, 'gate', ...extra, '--base', 'main', '--name', 'unit', '--report-file', 'out/junit.xml', '--json', '--', ...cmd],
    { cwd: APP, env: { ...process.env, BIZCITY_EVIDENCE_DIR: LEDGER }, encoding: 'utf8', timeout: 300_000 });
  return { code: r.status, err: r.stderr, ...JSON.parse(r.stdout) };
}
const manifest = (id) => JSON.parse(readFileSync(path.join(LEDGER, 'runs', id, 'manifest.json'), 'utf8'));

spawnSync('git', ['init', '-q', '-b', 'main', APP]);
git('config', 'user.email', 'gate@example.test'); git('config', 'user.name', 'gate test');
writeFileSync(path.join(APP, '.gitignore'), 'out/\n');
const MAIN = commit(`test('giá dương', () => {});\ntest('giảm giá', () => {});\n${OLD_DEBT}`, 'main with one old failure');
git('checkout', '-q', '-b', 'feat');
commit(`test('giá dương', () => {});\ntest('giảm giá', () => assert.equal('a', 'b'));\n${OLD_DEBT}`, 'feat breaks a case');

let first;
test('a new failure on the branch ⇒ REGRESSION (exit 1); the old failure stays EXISTING; the baseline ran at the merge-base in a removed worktree', () => {
  first = gate();
  assert.equal(first.code, 1, first.err);
  assert.equal(first.status, 'REGRESSION');
  assert.equal(first.base_commit, MAIN);
  assert.equal(first.baseline_reused, false);
  assert.deepEqual(first.comparison.new, ['tinh-gia.test.mjs › giảm giá']);
  assert.deepEqual(first.comparison.existing, ['tinh-gia.test.mjs › thuế › làm tròn thuế > 0']);
  const b = manifest(first.baseline);
  assert.equal(b.source.commit, MAIN); assert.equal(b.source.dirty, false);
  assert.equal(manifest(first.candidate).relations.comparison_run_id, first.baseline);
  assert.equal(git('worktree', 'list').split('\n').length, 1, 'baseline worktree removed');
});

test('running again reuses the same baseline (same commit, clean tree, same command)', () => {
  const again = gate();
  assert.equal(again.status, 'REGRESSION');
  assert.equal(again.baseline_reused, true);
  assert.equal(again.baseline, first.baseline);
  assert.notEqual(again.candidate, first.candidate);
});

test('fixed on the branch ⇒ CLEAR (exit 0) with the old debt still listed', () => {
  commit(`test('giá dương', () => {});\ntest('giảm giá', () => {});\n${OLD_DEBT}`, 'feat fixed');
  const r = gate();
  assert.equal(r.code, 0, r.err);
  assert.equal(r.status, 'CLEAR');
  assert.equal(r.baseline, first.baseline);
  assert.deepEqual(r.comparison.existing, ['tinh-gia.test.mjs › thuế › làm tròn thuế > 0']);
});

test('--json stays parseable when the setup command prints: setup output goes to stderr', () => {
  const r = gate(['--name', 'noisy-setup', '--setup', `"${process.execPath}" -e "console.log('added 812 packages {')"`]);
  assert.equal(r.code, 0, r.err); assert.equal(r.status, 'CLEAR'); assert.equal(r.baseline_reused, false);
  assert.match(r.err, /added 812 packages/);
});

test('cannot compare ⇒ UNKNOWN (exit 3), never CLEAR: no merge-base, no JUnit report, failed baseline setup', () => {
  const noBase = gate(['--base', 'no-such-ref']);
  assert.equal(noBase.code, 3); assert.equal(noBase.status, 'UNKNOWN'); assert.match(noBase.reasons.join(' '), /no merge-base/);
  const noReport = gate(['--name', 'no-report'], [process.execPath, '--test', 'tinh-gia.test.mjs']);
  assert.equal(noReport.code, 3); assert.equal(noReport.status, 'UNKNOWN');
  const badSetup = gate(['--name', 'bad-setup', '--setup', `"${process.execPath}" -e "process.exit(4)"`]);
  assert.equal(badSetup.code, 3); assert.equal(badSetup.status, 'UNKNOWN'); assert.match(badSetup.reasons.join(' '), /baseline setup failed/);
  assert.equal(git('worktree', 'list').split('\n').length, 1, 'worktrees removed on every path');
});
