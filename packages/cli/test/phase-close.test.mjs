// [2026-12-16 01:24 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b — cổng đóng phase: can_close = cổng bắt buộc ĐẠT && UIU-05b PASS; mọi chỗ thiếu / sửa / lệch ⇒ không đóng.
//   Ca 05b-15 (kỹ thuật 7/7 mà 05b chưa PASS ⇒ từ chối), 05b-16 (đủ hết ⇒ đủ điều kiện cho chủ xét), cùng các ca đóng cửa khi thiếu.
//   Ca cuối chạy intake.gate THẬT ở commit ghim (cần checkout bizcity-platform; không có ⇒ BỎ QUA có lý do, bỏ qua KHÔNG phải đạt).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { phaseClosure, requiredGates, intakeVerdict, INTAKE_SCHEMA } from '../src/phase-close.mjs';
import { canonical } from '../src/upgrade.mjs';
import { RELEASE_STEPS } from '../src/release-gate.mjs';
import { locatePlatform, runOperation } from '../src/toolchain.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const sha = (v) => `sha256:${createHash('sha256').update(canonical(v)).digest('hex')}`;
const CORE = 'c'.repeat(40);
const PROFILE = 'sha256:profile';
const cohort = { schema_version: 'bizcity_native_intake_cohort@1', frozen_at: '2026-12-16T06:00:00Z', owners: ['owner'], thresholds: { contributors: 3, business_tasks: 4, negative_controls: 1 }, tasks: [{ task_id: 't1', repo: 'o/r', ref: '#1', kind: 'business', target_branch: 'dev', status: 'eligible' }] };
const release = (o = {}) => ({
  schema: 'bizcity_conformance_report@1', tool: 'release-check', verdict: 'ĐẠT',
  checks: RELEASE_STEPS.map((s) => ({ id: s.id, status: 'pass', note: '' })),
  findings: [{ id: 'SC-UC-7', level: 'info', where: 'provenance', msg: '', evidence: { core_commit: CORE, source_profile_digest: PROFILE } }], ...o,
});
const intake = (status = 'PASS', o = {}, c = cohort) => {
  const body = { schema_version: INTAKE_SCHEMA, status, cohort_digest: sha(c), criteria: [{ id: 'contributors', status: status === 'PASS' ? 'PASS' : 'BLOCKED', detail: '' }], tasks: [], metrics: { eligible_tasks: 4 }, ...o };
  return { ...body, digest: sha(body) };
};
const close = (o) => phaseClosure({ release: release(), intake: intake(), cohort, coreCommit: CORE, profileDigest: PROFILE, ...o });

test('05b-16 release check ĐẠT 7/7 on this core + UIU-05b PASS on the frozen cohort ⇒ eligible for the owner (closes nothing)', () => {
  const r = close();
  assert.equal(r.eligible, true, r.reasons.join('\n'));
  assert.deepEqual(r.gates.map((g) => [g.id, g.status]), [['required-gates', 'PASS'], ['UIU-05b', 'PASS']]);
  assert.match(r.note, /owner's closure decision.*closes nothing/);
});

test('05b-15 technical gates all PASS but UIU-05b not PASS ⇒ closure refused, whatever the score', () => {
  for (const s of ['BLOCKED', 'FAIL', 'UNKNOWN']) {
    const r = close({ intake: intake(s) });
    assert.equal(r.eligible, false, s);
    assert.equal(r.gates[1].status, s, 'the Platform state is kept, not rewritten');
    assert.match(r.reasons.join('\n'), new RegExp(`UIU-05b is "${s}", not PASS \\(criteria not met: contributors\\)`));
  }
  assert.equal(close({ intake: intake('DONE') }).gates[1].status, 'UNKNOWN', 'unknown state ⇒ UNKNOWN, never PASS');
});

test('fail closed: missing report or cohort, edited result, other cohort ⇒ not eligible', () => {
  assert.equal(close({ intake: null }).gates[1].status, 'UNKNOWN');
  assert.equal(close({ cohort: null }).gates[1].status, 'UNKNOWN');
  const edited = { ...intake('BLOCKED'), status: 'PASS' }; // PASS chép tay vào kết quả sinh máy
  assert.equal(close({ intake: edited }).gates[1].status, 'FAIL');
  assert.match(close({ intake: edited }).reasons.join('\n'), /digest does not match/);
  const other = intake('PASS', {}, { ...cohort, tasks: [] });
  assert.match(close({ intake: other }).reasons.join('\n'), /another cohort than the frozen one/);
  assert.match(close({ intake: { ...intake(), schema_version: 'x@1' } }).reasons.join('\n'), /is not bizcity_native_intake_gate@1/);
  for (const r of [close({ intake: null }), close({ intake: edited }), close({ intake: other })]) assert.equal(r.eligible, false);
});

test('required gates: no report, not ĐẠT, a step not PASS (SKIP), another core or profile ⇒ not eligible', () => {
  assert.equal(requiredGates(null, CORE, PROFILE).status, 'UNKNOWN');
  const cases = [
    [release({ verdict: 'KHÔNG ĐẠT' }), /verdict is "KHÔNG ĐẠT"/],
    [release({ checks: release().checks.map((c) => (c.id === 'SC-UC-6' ? { ...c, status: 'skip' } : c)) }), /steps not PASS: SC-UC-6 \(SKIP is never PASS\)/],
    [release({ checks: release().checks.slice(0, 6) }), /steps not PASS: SC-UC-7/],
    [release({ findings: [{ id: 'SC-UC-7', evidence: { core_commit: 'd'.repeat(40), source_profile_digest: PROFILE } }] }), /made from core d+, not c+/],
    [release({ findings: [{ id: 'SC-UC-7', evidence: { core_commit: CORE, source_profile_digest: 'sha256:old' } }] }), /another inheritance profile/],
    [release({ tool: 'upgrade-plan' }), /not a release check report/],
  ];
  for (const [rep, why] of cases) {
    const r = close({ release: rep });
    assert.equal(r.eligible, false, String(why));
    assert.equal(r.gates[0].status, 'FAIL');
    assert.match(r.reasons.join('\n'), why);
  }
  assert.equal(close({ release: null }).eligible, false);
  assert.equal(phaseClosure({ phase: 'PHASE-010', release: release(), intake: intake(), cohort, coreCommit: CORE, profileDigest: PROFILE }).eligible, false, 'only phases with a closure gate');
  assert.equal(intakeVerdict(intake(), cohort).status, 'PASS');
});

// ── công cụ thật ở commit ghim ───────────────────────────────────────────────────
const PLATFORM = process.env.BIZCITY_PLATFORM_DIR ?? path.resolve(HERE, '../../../../bizcity-platform');
const work = mkdtempSync(path.join(tmpdir(), 'uiu05b-'));
const env = { ...process.env, OPENSILK_CACHE_DIR: path.join(work, 'cache') };
const loc = (() => { try { return locatePlatform({ appDir: work, env, platformDir: PLATFORM }); } catch (e) { return { state: 'UNAVAILABLE', tried: [e.message] }; } })();
const skip = loc.state === 'READY' ? false : `pinned bizcity-platform not available (${loc.tried?.join('; ') || PLATFORM}) — SKIP, not PASS`;
test.after(() => rmSync(work, { recursive: true, force: true }));

test('pinned intake.gate: empty frozen cohort ⇒ UNKNOWN, digests agree across repos, CLI refuses closure (exit 1)', { skip }, () => {
  const app = path.join(work, 'core');
  mkdirSync(path.join(app, 'ledger', 'runs'), { recursive: true });
  mkdirSync(path.join(app, 'tools')); mkdirSync(path.join(app, 'packages')); writeFileSync(path.join(app, 'tools', 'tim-loi.mjs'), ''); // trông như checkout lõi: cohort + sổ nằm trong lõi
  execFileSync('git', ['init', '-q'], { cwd: app });
  const empty = { ...cohort, tasks: [] };
  writeFileSync(path.join(app, 'cohort.json'), JSON.stringify(empty));
  const run = runOperation({ appDir: app, opId: 'intake.gate', positional: ['cohort.json', 'ledger'], env, platformDir: PLATFORM });
  assert.equal(run.status, 'UNKNOWN', run.output + run.stderr);
  const out = JSON.parse(run.output);
  assert.equal(out.cohort_digest, sha(empty), 'open-silk and Platform hash the cohort the same way');
  const v = intakeVerdict(out, empty);
  assert.equal(v.status, 'UNKNOWN', v.errors.join('; '));
  assert.doesNotMatch(v.errors.join('; '), /digest does not match|another cohort/, 'a genuine tool result passes the integrity rules');
  assert.throws(() => runOperation({ appDir: app, opId: 'intake.gate', positional: ['../outside.json', 'ledger'], env, platformDir: PLATFORM }), /outside the app/);

  const cli = path.resolve(HERE, '../bin/bizcity.mjs');
  const r = spawnSync(process.execPath, [cli, 'phase', 'close-check', 'PHASE-009', '--cohort', path.join(app, 'cohort.json'), '--evidence', path.join(app, 'ledger'), '--core', app, '--platform', PLATFORM, '--json'], { encoding: 'utf8', env });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  const j = JSON.parse(r.stdout.trim().split('\n').pop());
  assert.equal(j.error.code, 'UIU_PHASE_NOT_CLOSABLE');
  assert.equal(j.error.details.eligible, false);
});
