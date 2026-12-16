// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 11:31 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-09b — bảng chỉ số đọc biên nhận `upgrade plan` THẬT của từng app (app dựng tạm có git):
//   kế hoạch sạch ⇒ ghim lệch, khối quản lý lệch, độ phủ (CONFIGURED / VERIFIED riêng); sửa tay, cây bẩn, trùng app, sai khuôn ⇒ LOẠI có lý do,
//   không bao giờ thành số đo; so với checkout trôi (không ghim) ⇒ UNKNOWN; không biên nhận ⇒ UNKNOWN như trước. CLI: --plan lặp được, apply vẫn nhận đúng một.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planDigest, upgradePlan } from '../src/upgrade.mjs';
import { planMetrics, planReceipts } from '../src/phase-receipts.mjs';
import { phaseScoreboard, renderScoreboard } from '../src/phase-scoreboard.mjs';
import { phaseClosure } from '../src/phase-close.mjs';

const BIN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'bizcity.mjs');
const temps = [];
after(() => { for (const d of temps) rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = mkdtempSync(path.join(tmpdir(), 'oc-rcpt-')); temps.push(d); return d; };
const put = (dir, rel, body) => { mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); writeFileSync(path.join(dir, rel), typeof body === 'string' ? body : `${JSON.stringify(body, null, 2)}\n`); };
const git = (dir, ...a) => { const r = spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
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
