// [2026-12-16 02:30 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-09a — bảng chỉ số máy sinh: số đo intake chỉ từ kết quả cổng tin được; mẫu số 0 ⇒ UNKNOWN;
//   chỉ số chưa có nguồn biên nhận ⇒ UNKNOWN có lý do; close-out = close-check. Ca cuối chạy intake.gate THẬT ở commit ghim trên cohort đã đóng băng
//   (cần checkout bizcity-platform; không có ⇒ BỎ QUA có lý do, bỏ qua KHÔNG phải đạt).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { phaseClosure, INTAKE_SCHEMA } from '../src/phase-close.mjs';
import { phaseScoreboard, renderScoreboard, SCOREBOARD_SCHEMA } from '../src/phase-scoreboard.mjs';
import { canonical } from '../src/upgrade.mjs';
import { locatePlatform } from '../src/toolchain.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const sha = (v) => `sha256:${createHash('sha256').update(canonical(v)).digest('hex')}`;
const cohort = { schema_version: 'bizcity_native_intake_cohort@1', frozen_at: '2026-12-16T06:00:00Z', owners: ['owner'], thresholds: { contributors: 3, business_tasks: 4, negative_controls: 1 }, tasks: [{ task_id: 't1', repo: 'o/r', ref: '#1', kind: 'business', target_branch: 'dev', status: 'eligible' }] };
const METRICS = { eligible_tasks: 5, excluded_tasks: 0, missing_reports: 1, verified_native: 3, contributors: ['a', 'b', 'c'], decision_mix: { CREATE: 1, EVOLVE: 1, REUSE: 1, 'NO-OP': 1 }, false_noop: 0, manual_authoring_tasks: 1, net_efficiency: 'UNKNOWN' };
const intake = (status = 'PASS', metrics = METRICS, c = cohort) => {
  const body = { schema_version: INTAKE_SCHEMA, status, cohort_digest: sha(c), criteria: [], tasks: [], metrics };
  return { ...body, digest: sha(body) };
};
const board = (i = intake(), c = cohort) => phaseScoreboard({ closure: phaseClosure({ release: null, intake: i, cohort: c, coreCommit: 'c'.repeat(40), profileDigest: 'sha256:p' }), intake: i, cohort: c });
const byId = (r) => Object.fromEntries(r.metrics.map((x) => [x.id, x]));

test('UIU-09a trustworthy gate result ⇒ addendum §7 numbers from it; README §12 metrics with no receipt source stay UNKNOWN with the reason', () => {
  const r = board();
  assert.equal(r.schema, SCOREBOARD_SCHEMA);
  const m = byId(r);
  assert.deepEqual(m.verified_native_coverage.value, { num: 3, den: 5, pct: 60 });
  assert.equal(m.eligible_tasks.value, 5); assert.equal(m.eligible_tasks.missing_reports, 1);
  assert.equal(m.contributor_participation.value, 3);
  assert.deepEqual(m.decision_mix.value, METRICS.decision_mix); assert.equal(m.decision_mix.of_reports, 4);
  assert.equal(m.false_noop.value, 0); assert.equal(m.manual_authoring.value, 1);
  assert.equal(m.net_efficiency.status, 'UNKNOWN', 'efficiency is never guessed');
  for (const id of ['verified_inheritance_coverage', 'pin_drift', 'managed_instruction_drift', 'upgrade_completion', 'new_required_regressions', 'idempotency', 'knowledge_integrity', 'time_manual_cost', 'rollback_proof', 'agent_efficiency']) {
    assert.equal(m[id].status, 'UNKNOWN', id); assert.ok(m[id].reason, `${id} says why`); assert.equal(m[id].value, null);
  }
  assert.equal(m.native_intake_gate.status, 'PASS'); assert.equal(m.native_intake_gate.digest, intake().digest);
  assert.equal(r.close_out.eligible, false, 'no release check report ⇒ close-out still refused, whatever the numbers');
  assert.equal(r.summary.measured + r.summary.unknown, r.summary.total);
  assert.match(renderScoreboard(r), /Verified native coverage\s+3\/5 \(60 %\)/);
});

test('UIU-09a zero denominators are UNKNOWN, never "0 problems": no eligible task, no task report yet', () => {
  const none = byId(board(intake('BLOCKED', { ...METRICS, eligible_tasks: 0, missing_reports: 0, verified_native: 0 })));
  assert.equal(none.eligible_tasks.status, 'UNKNOWN'); assert.equal(none.verified_native_coverage.status, 'UNKNOWN');
  const noReports = byId(board(intake('BLOCKED', { ...METRICS, missing_reports: 5, verified_native: 0, contributors: [] })));
  for (const id of ['decision_mix', 'false_noop', 'manual_authoring']) assert.match(noReports[id].reason, /no task report received yet/, id);
  assert.deepEqual(noReports.verified_native_coverage.value, { num: 0, den: 5, pct: 0 });
});

test('UIU-09a an untrustworthy gate result gives no numbers: edited, other cohort, missing, no cohort', () => {
  const edited = { ...intake('BLOCKED'), status: 'PASS' };
  const cases = [[edited, cohort, /not trustworthy/], [intake('PASS', METRICS, { ...cohort, tasks: [] }), cohort, /not trustworthy/], [null, cohort, /did not run/], [intake(), null, /no frozen cohort/]];
  for (const [i, c, why] of cases) {
    const m = byId(board(i, c));
    for (const id of ['eligible_tasks', 'verified_native_coverage', 'contributor_participation', 'decision_mix', 'false_noop', 'manual_authoring']) {
      assert.equal(m[id].status, 'UNKNOWN', id); assert.match(m[id].reason, why);
    }
    assert.notEqual(m.native_intake_gate.status, 'PASS'); assert.equal(m.native_intake_gate.digest, null);
  }
});

// ── công cụ thật ở commit ghim, cohort thật đã đóng băng ───────────────────────────
const PLATFORM = process.env.BIZCITY_PLATFORM_DIR ?? path.resolve(HERE, '../../../../bizcity-platform');
const work = mkdtempSync(path.join(tmpdir(), 'uiu09-'));
const env = { ...process.env, OPENSILK_CACHE_DIR: path.join(work, 'cache') };
const loc = (() => { try { return locatePlatform({ appDir: work, env, platformDir: PLATFORM }); } catch (e) { return { state: 'UNAVAILABLE', tried: [e.message] }; } })();
const skip = loc.state === 'READY' ? false : `pinned bizcity-platform not available (${loc.tried?.join('; ') || PLATFORM}) — SKIP, not PASS`;
test.after(() => rmSync(work, { recursive: true, force: true }));

test('UIU-09a CLI: frozen cohort + empty ledger ⇒ BLOCKED gate, coverage 0/5, counts UNKNOWN; a report (exit 0) with --out; close-out NOT ELIGIBLE', { skip }, () => {
  const core = path.join(work, 'core');
  mkdirSync(path.join(core, 'ledger', 'runs'), { recursive: true });
  mkdirSync(path.join(core, 'tools')); mkdirSync(path.join(core, 'packages')); writeFileSync(path.join(core, 'tools', 'tim-loi.mjs'), '');
  execFileSync('git', ['init', '-q'], { cwd: core });
  const frozen = path.resolve(HERE, '../../../docs/phases/PHASE-009-UNIVERSAL-INHERITANCE-UPGRADE/native-intake-cohort.json');
  copyFileSync(frozen, path.join(core, 'cohort.json'));
  const cli = path.resolve(HERE, '../bin/bizcity.mjs');
  const r = spawnSync(process.execPath, [cli, 'phase', 'scoreboard', 'PHASE-009', '--cohort', path.join(core, 'cohort.json'), '--evidence', path.join(core, 'ledger'), '--core', core, '--platform', PLATFORM, '--out', path.join(work, 'sb.json'), '--json'], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const j = JSON.parse(r.stdout.trim().split('\n').pop()).data;
  assert.equal(j.cohort_digest, sha(JSON.parse(readFileSync(frozen, 'utf8'))));
  const m = byId(j);
  assert.equal(m.native_intake_gate.status, 'BLOCKED');
  assert.deepEqual(m.verified_native_coverage.value, { num: 0, den: 5, pct: 0 });
  assert.equal(m.false_noop.status, 'UNKNOWN');
  assert.equal(j.close_out.eligible, false);
  assert.ok(existsSync(path.join(work, 'sb.json')));
  assert.deepEqual(JSON.parse(readFileSync(path.join(work, 'sb.json'), 'utf8')).metrics, j.metrics);
});
