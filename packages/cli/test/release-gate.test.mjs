// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 12:04 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-07a — `bizcity release check` (S005-UC-1):
//   bảy bước ra một bizcity_conformance_report@1; SKIP / thiếu biên nhận / lượt có ca bỏ qua không bao giờ là PASS (UIU-AT-21);
//   bước CSDL chỉ chạy trên máy thử cục bộ khác máy của DATABASE_URL, lệnh con không nhận DATABASE_URL (UIU-AT-22);
//   nguồn gốc: commit lõi, commit + hồ sơ kế thừa của bộ phát hành, commit của từng lượt phải khớp (UIU-AT-21);
//   mã PHASE-009 không gọi push / publish / commit / tag, không nạp driver CSDL (UIU-AT-22). Lệnh thật qua bin.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CLI_PROFILE, loadInheritanceSource } from '../src/inheritance.mjs';
import { judgeRuns, parseApp, RELEASE_STEPS, rehearsalDatabase, releaseCheck, renderRelease } from '../src/release-gate.mjs';
import { makeReleaseIn } from './_release-fixture.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BIN = path.join(HERE, '..', 'bin', 'bizcity.mjs');
const SRC = path.join(HERE, '..', 'src');
const temps = [];
after(() => { for (const d of temps) rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = mkdtempSync(path.join(tmpdir(), 'oc-rel-')); temps.push(d); return d; };
const git = (dir, ...a) => { const r = spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
const LOCAL = 'postgres://t:t@127.0.0.1:55999/postgres';

/** Bản open-silk giả: có tools/tim-loi.mjs + packages/ (findCoreDir), hồ sơ kế thừa của CLI, một commit sạch. */
function makeCore() {
  const c = tmp();
  for (const [rel, body] of [['tools/tim-loi.mjs', ''], ['packages/cli/inheritance.json', readFileSync(CLI_PROFILE, 'utf8')], ['README.md', 'core\n']]) {
    mkdirSync(path.dirname(path.join(c, rel)), { recursive: true }); writeFileSync(path.join(c, rel), body);
  }
  git(c, 'init', '-q'); git(c, 'config', 'user.email', 't@example.invalid'); git(c, 'config', 'user.name', 't'); git(c, 'config', 'core.autocrlf', 'false');
  git(c, 'add', '-A'); git(c, 'commit', '-q', '-m', 'core');
  return { dir: c, head: git(c, 'rev-parse', 'HEAD').trim() };
}
/** exec giả: ghi lại mọi lệnh và môi trường; trả lượt PASS trên `commit` (hoặc theo `by`). */
function fakeExec(commit, by = () => ({})) {
  const calls = [];
  const exec = ({ stepId, command, env }) => {
    calls.push({ stepId, command, env });
    return { command: command.join(' '), exit_code: 0, run_id: `20261216T000000000Z-${String(calls.length).padStart(16, '0')}`, status: 'PASS', counts: { total: 3, passed: 3, failed: 0, skipped: 0, todo: 0 }, commit, dirty: false, ...by(stepId, command) };
  };
  return { exec, calls };
}
const statusOf = (rep) => Object.fromEntries(rep.checks.map((c) => [c.id, c.status]));
const fixedNow = () => '2026-12-16T05:00:00.000Z';

test('UIU-AT-22: database steps only on a local disposable server, never the DATABASE_URL server or production', () => {
  assert.match(rehearsalDatabase({}).skip, /TEST_DATABASE_URL is not set/);
  assert.match(rehearsalDatabase({ TEST_DATABASE_URL: 'not a url' }).refuse, /not a URL/);
  assert.match(rehearsalDatabase({ TEST_DATABASE_URL: 'postgres://u:p@db.example.com:5432/postgres' }).refuse, /db\.example\.com.*local disposable/);
  assert.match(rehearsalDatabase({ TEST_DATABASE_URL: LOCAL, NODE_ENV: 'production' }).refuse, /production/);
  assert.match(rehearsalDatabase({ TEST_DATABASE_URL: LOCAL, DATABASE_URL: 'postgres://app:x@127.0.0.1:55999/shop' }).refuse, /same server as DATABASE_URL/);
  assert.match(rehearsalDatabase({ TEST_DATABASE_URL: 'postgres://t:t@localhost/postgres', DATABASE_URL: 'postgres://a:b@localhost:5432/app' }).refuse, /same server/); // cổng mặc định 5432 hai bên
  assert.deepEqual(rehearsalDatabase({ TEST_DATABASE_URL: LOCAL, DATABASE_URL: 'postgres://app:x@127.0.0.1:5432/shop' }), { ok: true });
  assert.deepEqual(rehearsalDatabase({ TEST_DATABASE_URL: 'postgres://t:t@[::1]:55999/postgres' }), { ok: true });
});

test('UIU-AT-21: a step passes only on receipts that all PASS with no skipped case', () => {
  const ok = { command: 'x', run_id: 'r1', status: 'PASS', counts: { skipped: 0, todo: 0 } };
  assert.equal(judgeRuns([]).status, 'skip');
  assert.equal(judgeRuns([ok]).status, 'pass');
  assert.deepEqual(judgeRuns([ok, { ...ok, run_id: 'r2', counts: { skipped: 2, todo: 0 } }]), { status: 'skip', note: '2 case(s) skipped — SKIP is not PASS' });
  assert.equal(judgeRuns([ok, { ...ok, counts: { skipped: 0, todo: 1 } }]).status, 'skip');
  assert.match(judgeRuns([ok, { command: 'node tools/x.mjs', run_id: null, status: null }]).note, /no evidence receipt for: node tools\/x\.mjs/);
  assert.deepEqual(judgeRuns([ok, { ...ok, run_id: 'r3', status: 'FAIL' }]), { status: 'fail', note: 'r3 FAIL' });
  assert.equal(judgeRuns([{ ...ok, status: 'UNKNOWN' }]).status, 'fail');
  assert.deepEqual(parseApp('../open-ketoan@origin/dev'), { dir: '../open-ketoan', ref: 'origin/dev' });
  assert.deepEqual(parseApp('../open-cake'), { dir: '../open-cake', ref: null });
});

test('S005-UC-1: every step PASS with a matching release ⇒ ĐẠT; the report is a bizcity_conformance_report@1 with run ids and provenance', () => {
  const core = makeCore(); const rel = makeReleaseIn(tmp(), '0.9.1', { commit: core.head, inheritance: loadInheritanceSource(CLI_PROFILE) });
  const { exec, calls } = fakeExec(core.head);
  const rep = releaseCheck({ coreDir: core.dir, releaseDir: rel, apps: ['/x/open-ketoan@origin/dev'], env: { TEST_DATABASE_URL: LOCAL, DATABASE_URL: 'postgres://app:secret@127.0.0.1:5432/shop' }, exec, toolVersion: '9.9.9', now: fixedNow });
  assert.equal(rep.verdict, 'ĐẠT', renderRelease(rep));
  assert.deepEqual(rep.checks.map((c) => c.id), RELEASE_STEPS.map((s) => s.id));
  assert.ok(rep.checks.every((c) => c.status === 'pass'));
  assert.match(rep.checks.at(-1).note, /never tags, pushes or publishes/);
  assert.deepEqual([rep.schema, rep.tool, rep.standard, rep.target, rep.ran_at], ['bizcity_conformance_report@1', 'release-check', 'bizcity_release@1', 'release 0.9.1', fixedNow()]);
  const prov = rep.findings.find((f) => f.where === 'provenance').evidence;
  assert.equal(prov.core_commit, core.head); assert.equal(prov.release_commit, core.head); assert.equal(prov.release_profile_digest, prov.source_profile_digest);
  assert.ok(rep.findings.filter((f) => f.level === 'info' && f.evidence?.runs).every((f) => f.evidence.runs.every((r) => r.run_id)));
  // lệnh con: đúng công cụ đã có, chạy ở thư mục lõi, không mang DATABASE_URL của app
  assert.deepEqual(calls.map((c) => c.stepId), ['SC-UC-3', 'SC-UC-3', 'SC-UC-3', 'SC-UC-3', 'SC-UC-4', 'SC-UC-5', 'SC-UC-6']);
  assert.deepEqual(calls[3].command, ['node', 'packages/cli/bin/bizcity.mjs', 'migrate', 'meta', '--strict']); // [2026-12-17 09:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-07b
  assert.ok(calls.every((c) => !('DATABASE_URL' in c.env) && c.env.TEST_DATABASE_URL === LOCAL));
  assert.deepEqual(calls.at(-1).command, ['node', 'tools/migration-app-tren-ung-vien.mjs', '--app', '/x/open-ketoan', '--ref', 'origin/dev', '--tgz', rel]);
  assert.match(calls[4].command.join(' '), /at19-migrate\.test\.mjs .*at28-core-upgrade-drill\.test\.mjs/);
  assert.match(calls[5].command.join(' '), /backup-3c1\.test\.mjs .*at32-instance-transfer\.test\.mjs/);
});

test('UIU-AT-21: SKIP, refusal, skipped cases and provenance mismatches never make the report ĐẠT', () => {
  const core = makeCore();
  // không --release, không CSDL, không app ⇒ chỉ bước 3 chạy; bước 7 liệt kê các bước chưa PASS
  let f = fakeExec(core.head);
  let rep = releaseCheck({ coreDir: core.dir, env: {}, exec: f.exec, now: fixedNow });
  assert.deepEqual(statusOf(rep), { 'SC-UC-1': 'skip', 'SC-UC-2': 'skip', 'SC-UC-3': 'pass', 'SC-UC-4': 'skip', 'SC-UC-5': 'skip', 'SC-UC-6': 'skip', 'SC-UC-7': 'fail' });
  assert.equal(rep.verdict, 'KHÔNG ĐẠT');
  assert.ok(rep.findings.filter((x) => ['SC-UC-1', 'SC-UC-4'].includes(x.id)).every((x) => x.level === 'fail' && /^SKIP \(not PASS\)/.test(x.msg)));
  assert.deepEqual([...new Set(f.calls.map((c) => c.stepId))], ['SC-UC-3']);
  // máy CSDL từ xa ⇒ từ chối, KHÔNG lệnh CSDL nào chạy
  f = fakeExec(core.head);
  rep = releaseCheck({ coreDir: core.dir, apps: ['/x/app'], env: { TEST_DATABASE_URL: 'postgres://u:p@prod.example.com/postgres' }, exec: f.exec, now: fixedNow });
  assert.equal(statusOf(rep)['SC-UC-4'], 'fail'); assert.match(rep.checks[3].note, /^refused: .*prod\.example\.com/);
  assert.ok(f.calls.every((c) => c.stepId === 'SC-UC-3'));
  // lượt có ca bỏ qua (vd. thiếu container pg_dump) ⇒ SKIP
  f = fakeExec(core.head, (id) => (id === 'SC-UC-5' ? { counts: { total: 6, passed: 4, failed: 0, skipped: 2, todo: 0 } } : {}));
  rep = releaseCheck({ coreDir: core.dir, env: { TEST_DATABASE_URL: LOCAL }, exec: f.exec, now: fixedNow });
  assert.equal(statusOf(rep)['SC-UC-5'], 'skip'); assert.match(rep.checks[4].note, /2 case\(s\) skipped/);
  // bộ phát hành từ commit khác, hồ sơ khác; lượt chạy trên commit khác ⇒ bước 7 nêu từng chỗ
  const rel = makeReleaseIn(tmp(), '0.9.1', { commit: 'b'.repeat(40), inheritance: { ...loadInheritanceSource(CLI_PROFILE), profile_version: '0.0.0-other' } });
  f = fakeExec('c'.repeat(40));
  rep = releaseCheck({ coreDir: core.dir, releaseDir: rel, apps: ['/x/app'], env: { TEST_DATABASE_URL: LOCAL }, exec: f.exec, now: fixedNow });
  const seven = rep.findings.filter((x) => x.id === 'SC-UC-7' && x.level === 'fail').map((x) => x.msg).join('\n');
  assert.match(seven, /release source bbbbbbbbbbbb ≠ core HEAD/);
  assert.match(seven, /run \S+ ran on cccccccccccc, not core HEAD/);
  assert.match(seven, /inheritance profile in the release differs/);
  // bộ phát hành hỏng ⇒ bước 1 / 2 tách đúng loại lỗi
  const broken = makeReleaseIn(tmp(), '0.9.1', { commit: core.head });
  const f1 = path.join(broken, 'bizcity-cli-0.9.1.tgz'); const buf = readFileSync(f1); buf[buf.length - 1] ^= 1; writeFileSync(f1, buf);
  rep = releaseCheck({ coreDir: core.dir, releaseDir: broken, env: {}, exec: fakeExec(core.head).exec, now: fixedNow });
  assert.equal(statusOf(rep)['SC-UC-1'], 'fail'); assert.equal(statusOf(rep)['SC-UC-2'], 'pass');
  writeFileSync(path.join(core.dir, 'README.md'), 'edited\n');
  rep = releaseCheck({ coreDir: core.dir, env: {}, exec: fakeExec(core.head).exec, now: fixedNow });
  assert.match(rep.findings.filter((x) => x.id === 'SC-UC-7').map((x) => x.msg).join('\n'), /uncommitted changes/);
});

test('S005-UC-1: the report validates against the Platform schema (bizcity_conformance_report@1 with release-check)', async (t) => {
  const p = process.env.BIZCITY_PLATFORM_DIR;
  const lib = p && path.join(p, 'tools', 'lib', 'json-schema.mjs');
  const schemaFile = p && path.join(p, 'schema', 'spine', 'conformance-report.schema.json');
  if (!lib || !existsSync(lib) || !readFileSync(schemaFile, 'utf8').includes('"release-check"')) { t.skip('BIZCITY_PLATFORM_DIR with bizcity-platform ≥ #272 not given — schema not checked (SKIP, not PASS)'); return; }
  const { validate } = await import(pathToFileURL(lib).href);
  const schema = JSON.parse(readFileSync(schemaFile, 'utf8'));
  const core = makeCore();
  for (const env of [{}, { TEST_DATABASE_URL: LOCAL }]) {
    const rep = releaseCheck({ coreDir: core.dir, releaseDir: makeReleaseIn(tmp(), '0.9.1', { commit: core.head, inheritance: loadInheritanceSource(CLI_PROFILE) }), apps: ['/x/a'], env, exec: fakeExec(core.head).exec, toolVersion: '0.9.0', now: fixedNow });
    assert.deepEqual(validate(schema, schema, rep), [], rep.verdict);
  }
});

test('UIU-AT-22: the CLI exits 1 on a not-ready release, writes --out, and runs nothing against a remote database', () => {
  const core = makeCore(); const out = path.join(tmp(), 'release-report.json');
  const env = { ...process.env, TEST_DATABASE_URL: 'postgres://u:p@prod.example.com/postgres' }; delete env.DATABASE_URL;
  const r = spawnSync(process.execPath, [BIN, 'release', 'check', '--core', core.dir, '--apps', '../x@main', '--out', out], { cwd: core.dir, env, encoding: 'utf8', timeout: 120_000 });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /✗ SC-UC-4 FAIL refused: .*prod\.example\.com/);
  assert.match(r.stdout, /VERDICT: KHÔNG ĐẠT — SKIP is never PASS; nothing was tagged, pushed or published/);
  assert.match(r.stderr, /UIU_RELEASE_NOT_READY/);
  const rep = JSON.parse(readFileSync(out, 'utf8'));
  assert.equal(rep.verdict, 'KHÔNG ĐẠT');
  assert.ok(!existsSync(path.join(core.dir, '.bizcity')), 'no evidence run started for the refused database steps'); // bản lõi giả không có ghi-bang-chung ⇒ bước 3 không có biên nhận
  assert.match(rep.checks[2].note, /no evidence receipt/);
  const j = spawnSync(process.execPath, [BIN, 'release', 'check', 'extra', '--json'], { cwd: core.dir, env, encoding: 'utf8' });
  assert.equal(j.status, 2); assert.equal(JSON.parse(j.stdout).error.code, 'CLI_USAGE');
});

const READ_ONLY_GIT = new Set(['rev-parse', 'status', 'remote', 'cat-file', 'show', 'archive', 'ls-files', 'ls-tree', 'log', 'diff']);
/** Lệnh con git và chương trình mà một tệp nguồn gọi: git(dir, ['sub', …]) và spawnSync('git' | process.execPath, ['--cờ', …, 'sub', …]). */
function subprocessesOf(src) {
  const subs = [...src.matchAll(/\bgit\([^,()]+,\s*\[\s*'([a-z-]+)'/g)].map((m) => m[1]);
  for (const m of src.matchAll(/spawnSync\(\s*'git',\s*\[([^\]]*)\]/g)) { const first = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).find((x) => !x.startsWith('-')); if (first) subs.push(first); }
  const programs = [...src.matchAll(/spawnSync\(\s*([^,\s]+)/g)].map((m) => m[1]);
  return { subs, programs };
}

test('UIU-AT-22: PHASE-009 commands never push, publish, commit, tag or load a database driver', () => {
  const files = ['upgrade.mjs', 'upgrade-apply.mjs', 'toolchain.mjs', 'inheritance.mjs', 'release-check.mjs', 'release-gate.mjs'];
  const seen = new Set();
  for (const f of files) {
    const src = readFileSync(path.join(SRC, f), 'utf8');
    assert.doesNotMatch(src, /from ['"](pg|@bizcity\/server)['"]|import\(['"](pg|@bizcity\/server)/, `${f} loads a database driver`);
    const { subs, programs } = subprocessesOf(src);
    for (const s of subs) { seen.add(s); assert.ok(READ_ONLY_GIT.has(s), `${f} runs git ${s}`); }
    for (const p of programs) assert.ok(['\'git\'', 'process.execPath'].includes(p), `${f} spawns ${p}`);
  }
  assert.ok(seen.has('archive') && seen.has('rev-parse'), `the scan sees the real git calls (${[...seen].join(', ')})`);
});
