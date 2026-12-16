// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 11:31 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-09b — bảng chỉ số đọc biên nhận `upgrade plan` THẬT của từng app (app dựng tạm có git):
//   kế hoạch sạch ⇒ ghim lệch, khối quản lý lệch, độ phủ (CONFIGURED / VERIFIED riêng); sửa tay, cây bẩn, trùng app, sai khuôn ⇒ LOẠI có lý do,
//   không bao giờ thành số đo; so với checkout trôi (không ghim) ⇒ UNKNOWN; không biên nhận ⇒ UNKNOWN như trước. CLI: --plan lặp được, apply vẫn nhận đúng một.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planDigest, upgradePlan } from '../src/upgrade.mjs';
import { applyMetrics, applyReceipt, applyReceipts, latestComparedRun, ledgerRegression, planMetrics, planReceipts, regressionMetrics, toolMetrics, toolReceipt, toolReceipts } from '../src/phase-receipts.mjs';
import { phaseScoreboard, renderScoreboard } from '../src/phase-scoreboard.mjs';
import { phaseClosure } from '../src/phase-close.mjs';

const BIN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'bizcity.mjs');
const temps = [];
after(() => { for (const d of temps) rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = mkdtempSync(path.join(tmpdir(), 'oc-rcpt-')); temps.push(d); return d; };
const put = (dir, rel, body) => { mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); writeFileSync(path.join(dir, rel), typeof body === 'string' ? body : `${JSON.stringify(body, null, 2)}\n`); };
const git2 = (dir, ...a) => { const r = spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const git = (dir, ...a) => { git2(dir, ...a); };
const REL = (pkg, v) => `https://github.com/hoanganh8389/open-silk/releases/download/v${v}/bizcity-${pkg}-${v}.tgz`;
const BLOCK = '<!-- bizcity:loi-truoc@1 — khối chung -->\nDùng `silk.mjs project <id>`, `dupes`, `reconcile`.\n<!-- /bizcity:loi-truoc -->';

/** App tạm: `mixed` ⇒ ghim lõi ở hai phiên bản (một phát hiện ghim); `block` ⇒ khối trong AGENTS.md. */
function makeApp(name, { mixed = false, block = BLOCK } = {}) {
  const d = tmp();
  put(d, 'package.json', { name, version: '1.0.0', private: true, dependencies: { '@bizcity/cli': REL('cli', '0.9.4'), '@bizcity/platform': REL('platform', mixed ? '0.9.3' : '0.9.4') } });
  put(d, 'package-lock.json', '{}\n');
  put(d, 'AGENTS.md', `# AGENTS\n\n${block}\n`);
  put(d, 'docs/silk/index.json', { schema_version: 'bizcity_silk_index@1', items: [] });
  git(d, 'init', '-q'); git(d, 'config', 'user.email', 't@example.invalid'); git(d, 'config', 'user.name', 't'); git(d, 'config', 'core.autocrlf', 'false');
  git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'init');
  return d;
}
const platform = (() => { const p = tmp(); put(p, 'templates/loi-truoc/AGENTS-khoi.md', `# Mẫu\n\n${BLOCK}\n`); return p; })();
const planOf = (dir) => upgradePlan({ appDir: dir, platformDir: platform });
/** Kế hoạch đã so với mẫu GHIM (như khi chạy với --release): đánh dấu pinned rồi tính lại digest — đúng như CLI ghi ra. */
const pinned = (p) => { const q = structuredClone(p); q.dimensions.agent_runtime.reference = { ...q.dimensions.agent_runtime.reference, pinned: true, commit: 'f'.repeat(40) }; return { ...q, digest: planDigest(q) }; };
const closure = () => phaseClosure({ release: null, intake: null, cohort: null, coreCommit: 'c'.repeat(40), profileDigest: 'sha256:p' });
const byId = (r) => Object.fromEntries(r.metrics.map((x) => [x.id, x]));

test('UIU-09b clean receipts ⇒ pin drift, managed instruction drift and coverage measured per app; VERIFIED never claimed from a plan', () => {
  const ok = pinned(planOf(makeApp('cake')));
  const drifted = pinned(planOf(makeApp('kiot', { mixed: true, block: BLOCK.replace('dupes', 'dupes!') })));
  const rc = planReceipts([{ file: 'cake.json', plan: ok }, { file: 'kiot.json', plan: drifted }]);
  assert.deepEqual(rc.rejected, []);
  const m = planMetrics(rc);
  assert.equal(m.pin_drift.status, 'MEASURED'); assert.ok(m.pin_drift.value >= 1);
  assert.deepEqual(m.pin_drift.apps.map((a) => a.app), ['cake', 'kiot']);
  assert.equal(m.pin_drift.apps[0].findings, 0, 'the clean app has no pin finding');
  assert.equal(m.managed_instruction_drift.value, 1, 'one edited managed block');
  assert.equal(m.verified_inheritance_coverage.status, 'MEASURED');
  assert.equal(m.verified_inheritance_coverage.value.num, 0, 'a read-only plan is never VERIFIED');
  assert.ok(m.verified_inheritance_coverage.configured.num > 0);
  const r = phaseScoreboard({ closure: closure(), intake: null, cohort: null, plans: rc });
  assert.equal(byId(r).pin_drift.value, m.pin_drift.value);
  assert.deepEqual(r.receipts.plans.map((a) => a.app), ['cake', 'kiot']); assert.equal(r.receipts.plans[0].plan, undefined, 'the plan body is not copied into the board');
  assert.match(renderScoreboard(r), /plan receipt {2}cake @ /);
  assert.match(renderScoreboard(r), /Verified Inheritance Coverage\s+verified 0\/\d+ \(0 %\) · configured \d+\/\d+/);
  assert.equal(byId(r).upgrade_completion.status, 'UNKNOWN', 'metrics with no receipt source stay UNKNOWN');
});

test('UIU-09b untrustworthy receipts are REJECTED with the reason and never become numbers: edited, dirty tree, duplicate app, wrong format', () => {
  const cake = makeApp('cake');
  const edited = { ...pinned(planOf(cake)) }; edited.dimensions = structuredClone(edited.dimensions); edited.dimensions.software_runtime.findings = [];
  const dirtyDir = makeApp('dirty'); put(dirtyDir, 'x.txt', 'uncommitted');
  const dup = pinned(planOf(makeApp('twin')));
  const rc = planReceipts([
    { file: 'edited.json', plan: { ...edited, dimensions: { ...edited.dimensions, software_runtime: { ...edited.dimensions.software_runtime, state: 'CONFIGURED' } }, digest: 'sha256:0' } },
    { file: 'dirty.json', plan: pinned(planOf(dirtyDir)) },
    { file: 'twin-a.json', plan: dup }, { file: 'twin-b.json', plan: dup },
    { file: 'other.json', plan: { format: 'something-else' } }, { file: 'missing.json', plan: null },
  ]);
  assert.deepEqual(rc.accepted, []);
  const why = Object.fromEntries(rc.rejected.map((x) => [x.file, x.reason]));
  assert.match(why['edited.json'], /digest does not match/);
  assert.match(why['dirty.json'], /dirty tree/);
  assert.match(why['twin-a.json'], /more than one plan for app twin/); assert.match(why['twin-b.json'], /more than one plan/);
  assert.match(why['other.json'], /format/); assert.match(why['missing.json'], /not a JSON object/);
  assert.equal(planMetrics(rc), null);
  const m = byId(phaseScoreboard({ closure: closure(), intake: null, cohort: null, plans: rc }));
  for (const id of ['pin_drift', 'managed_instruction_drift', 'verified_inheritance_coverage']) { assert.equal(m[id].status, 'UNKNOWN', id); assert.match(m[id].reason, /no per-app/); }
});

test('UIU-09b a block compared with a floating Platform checkout (not the pinned template) ⇒ instruction drift UNKNOWN, not 0', () => {
  const rc = planReceipts([{ file: 'p.json', plan: planOf(makeApp('cake')) }]);
  const m = planMetrics(rc);
  assert.equal(m.managed_instruction_drift.status, 'UNKNOWN'); assert.match(m.managed_instruction_drift.reason, /pinned template for cake/);
  assert.equal(m.pin_drift.status, 'MEASURED', 'pin drift does not depend on the template');
});

test('UIU-09b CLI: --plan repeats for the scoreboard; upgrade apply still takes exactly one', () => {
  const app = makeApp('cake');
  const r = spawnSync(process.execPath, [BIN, 'upgrade', 'apply', '--plan', 'a.json', '--plan', 'b.json', '--json'], { cwd: app, encoding: 'utf8' });
  assert.equal(r.status, 2, r.stdout + r.stderr); assert.match(r.stdout + r.stderr, /needs one --plan/);
});

// ── biên nhận công cụ (silk.check) — [2026-12-16 11:53 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-09b ──
const PIN = { repo: 'hoanganh8389/bizcity-platform', commit: '0'.repeat(40) };
const silkRun = (findings, status = findings ? 'INVALID' : 'OK') => ({ operation: 'silk.check', pin: PIN, status, exit: findings ? 1 : 0, output: `SILK: 3 tệp, ${findings} phát hiện — ${findings ? 'KHÔNG ĐẠT' : 'ĐẠT'}\n` });
const rcpt = (dir, name, result) => toolReceipt({ appDir: dir, appName: name, result });

test('UIU-09b silk.check receipts ⇒ Knowledge Integrity = findings of the pinned checker, per app; untrustworthy receipts rejected', () => {
  const ok = rcpt(makeApp('cake'), 'cake', silkRun(0)); const bad = rcpt(makeApp('kiot'), 'kiot', silkRun(2));
  const dirtyDir = makeApp('dirty'); put(dirtyDir, 'x.txt', 'uncommitted');
  const rc = toolReceipts([{ file: 'cake.json', receipt: ok }, { file: 'kiot.json', receipt: bad },
    { file: 'edited.json', receipt: { ...bad, output: 'SILK: 3 tệp, 0 phát hiện — ĐẠT\n' } }, { file: 'dirty.json', receipt: rcpt(dirtyDir, 'dirty', silkRun(0)) },
    { file: 'nopin.json', receipt: rcpt(makeApp('np'), 'np', { ...silkRun(0), pin: null }) }]);
  const why = Object.fromEntries(rc.rejected.map((x) => [x.file, x.reason]));
  assert.match(why['edited.json'], /digest does not match/); assert.match(why['dirty.json'], /dirty tree/); assert.match(why['nopin.json'], /pinned commit/);
  assert.deepEqual(rc.accepted.map((a) => a.app), ['cake', 'kiot']);
  const k = toolMetrics(rc).knowledge_integrity;
  assert.equal(k.status, 'MEASURED'); assert.equal(k.value, 2); assert.deepEqual(k.apps.map((a) => [a.app, a.files, a.findings]), [['cake', 3, 0], ['kiot', 3, 2]]);
  const r = phaseScoreboard({ closure: closure(), intake: null, cohort: null, tools: rc });
  assert.equal(byId(r).knowledge_integrity.value, 2);
  assert.match(renderScoreboard(r), /tool receipt {2}cake silk\.check @ /); assert.match(renderScoreboard(r), /REJECTED edited\.json: digest/);
});

test('UIU-09b silk.check that did not report (tool failed, unreadable output) ⇒ UNKNOWN, never 0; a second receipt for the same app is rejected; none ⇒ UNKNOWN as before', () => {
  const app = makeApp('cake');
  const failed = toolReceipts([{ file: 'f.json', receipt: rcpt(app, 'cake', { ...silkRun(0), status: 'FAILED', output: 'boom' }) }]);
  assert.match(toolMetrics(failed).knowledge_integrity.reason, /did not report a result for cake/);
  const same = rcpt(app, 'cake', silkRun(0));
  assert.match(toolReceipts([{ file: 'a.json', receipt: same }, { file: 'b.json', receipt: same }]).rejected[0].reason, /more than one silk\.check receipt/);
  assert.equal(toolMetrics(toolReceipts([])), null);
  const empty = rcpt(makeApp('bare'), 'bare', { ...silkRun(0), output: 'SILK: 0 tệp, 0 phát hiện — KHÔNG CÓ GÌ ĐỂ KIỂM\n' });
  assert.match(toolMetrics(toolReceipts([{ file: 'e.json', receipt: empty }])).knowledge_integrity.reason, /no Silk file to check in bare/, 'nothing to check is not 0 findings');
  const mixed = toolMetrics(toolReceipts([{ file: 'e.json', receipt: empty }, { file: 'c.json', receipt: rcpt(app, 'cake', silkRun(1)) }])).knowledge_integrity;
  assert.equal(mixed.value, 1); assert.deepEqual(mixed.not_checked, ['bare']); assert.deepEqual(mixed.apps.map((a) => a.app), ['cake']);
  assert.match(byId(phaseScoreboard({ closure: closure(), intake: null, cohort: null })).knowledge_integrity.reason, /--tool-receipt/);
});

const PLATFORM = process.env.BIZCITY_PLATFORM_DIR;
test('UIU-09b CLI: tool run silk.check --receipt writes a receipt outside the app with the pinned tool commit; inside the app is refused', { skip: PLATFORM ? false : 'BIZCITY_PLATFORM_DIR not set — the pinned tool cannot run — SKIP, not PASS' }, () => {
  const app = makeApp('cake'); const out = path.join(tmp(), 'silk.json');
  const run = (receipt) => spawnSync(process.execPath, [BIN, 'tool', 'run', 'silk.check', '--platform', PLATFORM, '--receipt', receipt, '--json'], { cwd: app, encoding: 'utf8', env: { ...process.env, OPENSILK_CACHE_DIR: path.join(tmp(), 'cache') }, timeout: 300_000 });
  const r = run(out);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const rc = toolReceipts([{ file: out, receipt: JSON.parse(readFileSync(out, 'utf8')) }]);
  assert.equal(rc.rejected.length, 0, JSON.stringify(rc.rejected)); assert.match(rc.accepted[0].pin, /^[0-9a-f]{40}$/);
  assert.match(toolMetrics(rc).knowledge_integrity.reason, /no Silk file to check in cake/, 'the real checker on an app with no Silk: not counted as 0');
  const inside = run(path.join(app, 'r.json'));
  assert.equal(inside.status, 2, inside.stdout + inside.stderr); assert.match(inside.stdout + inside.stderr, /inside the app folder/);
});

// ── hồi quy theo ca từ sổ của app — [2026-12-17 12:04 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-09b ──
//   Sổ THẬT do `bizcity-evidence gate` của bản lõi này ghi trên một repo git thật (node:test + JUnit), rồi bảng chỉ số kiểm + so lại.
const CORE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const EV = path.join(CORE, 'packages', 'testing', 'bin', 'bizcity-evidence.mjs');
function ledgerApp() {
  const d = tmp();
  put(d, '.gitignore', 'out/\n.bizcity/\n'); put(d, 'package.json', { name: 'demo', private: true });
  put(d, 't.test.mjs', "import test from 'node:test';\ntest('a', () => {});\ntest('b', () => {});\n");
  git(d, 'init', '-q', '-b', 'main'); git(d, 'config', 'user.email', 't@example.invalid'); git(d, 'config', 'user.name', 't'); git(d, 'config', 'core.autocrlf', 'false');
  git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'main'); git(d, 'checkout', '-q', '-b', 'feat');
  return d;
}
const gateIn = (d) => spawnSync(process.execPath, [EV, 'gate', '--base', 'main', '--name', 'unit', '--report-file', 'out/junit.xml', '--json', '--', process.execPath, '--test', '--test-reporter=junit', '--test-reporter-destination=out/junit.xml', 't.test.mjs'], { cwd: d, encoding: 'utf8', timeout: 300_000 });
const commitTest = (d, body, msg) => { put(d, 't.test.mjs', body); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', msg); };

test('UIU-09b app ledger ⇒ New Required Regressions re-computed by the core bizcity-evidence: CLEAR 0, then a new failure counts 1', () => {
  const d = ledgerApp(); const ledger = path.join(d, '.bizcity', 'evidence');
  commitTest(d, "import test from 'node:test';\ntest('a', () => {});\ntest('b', () => {});\ntest('c', () => {});\n", 'feat adds c');
  assert.equal(gateIn(d).status, 0);
  const clear = ledgerRegression(CORE, ledger);
  assert.equal(clear.status, 'CLEAR', clear.reason); assert.equal(clear.app, path.basename(d).toLowerCase(), 'app = repo of the manifest');
  assert.equal(regressionMetrics([clear]).new_required_regressions.value, 0);
  commitTest(d, "import test from 'node:test';\nimport assert from 'node:assert';\ntest('a', () => {});\ntest('b', () => assert.equal(1, 2));\n", 'feat breaks b');
  assert.equal(gateIn(d).status, 1);
  const reg = ledgerRegression(CORE, ledger);
  assert.equal(reg.status, 'REGRESSION'); assert.equal(reg.new.length, 1);
  const m = regressionMetrics([reg]).new_required_regressions;
  assert.equal(m.value, 1); assert.equal(m.apps[0].commit, git2(d, 'rev-parse', 'HEAD').slice(0, 12));
  const board = phaseScoreboard({ closure: closure(), intake: null, cohort: null, regressions: [reg] });
  assert.equal(byId(board).new_required_regressions.value, 1); assert.match(renderScoreboard(board), new RegExp(`ledger {8}${path.basename(d).toLowerCase()}: REGRESSION`));
});

test('UIU-09b app ledger that cannot be trusted ⇒ UNKNOWN, never 0: edited manifest, only dirty-tree runs, no ledger', () => {
  const d = ledgerApp(); const ledger = path.join(d, '.bizcity', 'evidence');
  commitTest(d, "import test from 'node:test';\ntest('a', () => {});\ntest('b', () => {});\n// same\n", 'feat touches');
  assert.equal(gateIn(d).status, 0);
  const cand = latestComparedRun(ledger);
  const f = path.join(ledger, 'runs', cand.run_id, 'manifest.json');
  writeFileSync(f, readFileSync(f, 'utf8').replace('"status": "PASS"', '"status": "FAIL"'));
  const edited = ledgerRegression(CORE, ledger);
  assert.equal(edited.status, 'UNKNOWN'); assert.match(edited.reason, /does not verify/);
  assert.equal(regressionMetrics([edited]).new_required_regressions.status, 'UNKNOWN');
  const dirty = ledgerApp(); put(dirty, 'wip.txt', 'uncommitted'); gateIn(dirty);
  assert.match(ledgerRegression(CORE, path.join(dirty, '.bizcity', 'evidence')).reason, /clean commit/);
  assert.match(ledgerRegression(CORE, path.join(tmp(), 'none')).reason, /no committed run/);
  assert.equal(regressionMetrics([]), null);
});

// ── Idempotency — [2026-12-17 12:10 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-09b (đường thật: upgrade.test.mjs) ──
test('UIU-09b Idempotency: no repeat apply ⇒ UNKNOWN; a repeat that still writes ⇒ measured, not 100 %; edited receipt rejected; none ⇒ UNKNOWN as before', () => {
  const plan = { app: { name: 'cake' }, git: { head: 'a'.repeat(40), subfolder: '.' }, digest: 'sha256:p1', target: '0.9.5' };
  const once = applyReceipt({ plan, result: { status: 'APPLIED', written: 2, files: [{ path: 'package.json' }] } });
  const loose = applyReceipt({ plan, result: { status: 'ALREADY_APPLIED', written: 1, files: [] } });
  assert.match(applyMetrics(applyReceipts([{ file: 'a', receipt: once }])).idempotency.reason, /no repeat apply of the same plan for cake/);
  assert.deepEqual(applyMetrics(applyReceipts([{ file: 'a', receipt: once }, { file: 'b', receipt: loose }])).idempotency.value, { num: 0, den: 1, pct: 0 });
  const rc = applyReceipts([{ file: 'e', receipt: { ...once, written: 0 } }, { file: 'x', receipt: { format: 'other' } }]);
  assert.match(rc.rejected[0].reason, /digest does not match/); assert.match(rc.rejected[1].reason, /format/);
  assert.equal(applyMetrics(applyReceipts([])), null);
  const board = byId(phaseScoreboard({ closure: closure(), intake: null, cohort: null }));
  assert.match(board.idempotency.reason, /--apply-receipt/);
});
