// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 12:04 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-07a (S005-UC-1, PHASE-005 · 90, ADR-0019 D1 / D7) — `bizcity release check`: bảy bước trước khi phát hành lõi,
//   MỘT lệnh, MỘT báo cáo `bizcity_conformance_report@1` (tool release-check, chuẩn bizcity_release@1). Không viết công cụ mới: mỗi bước gọi lại cái đã có
//   (checkRelease, api-surface, kiem-ranh-gioi, kiem-khung, test UAR AT-19 / AT-28 / AT-32 / backup-3c1 / dien-tap, migration-app-tren-ung-vien),
//   mỗi lệnh chạy qua sổ bằng chứng (tools/ghi-bang-chung.mjs) nên báo cáo mang run_id, commit, số ca của từng lượt.
//   SKIP không bao giờ là PASS: bước không chạy, lượt có ca bị bỏ qua, lượt không có biên nhận ⇒ không ĐẠT.
//   Bước CSDL chỉ chạy trên máy Postgres THỬ cục bộ (TEST_DATABASE_URL, loopback), khác máy chủ của DATABASE_URL; lệnh con không nhận DATABASE_URL.
//   Không gắn tag, không push, không phát hành: bước 7 chỉ nói "sẵn sàng cho quyết định phát hành của chủ".
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { loadInheritanceSource } from './inheritance.mjs';
import { checkRelease, MANIFEST, RELEASE_PACKAGES } from './release-check.mjs';
import { canonical, git } from './upgrade.mjs';

export const REPORT_SCHEMA = 'bizcity_conformance_report@1';
export const REPORT_STANDARD = 'bizcity_release@1';
const NODE_TEST = ['node', '--test', '--test-concurrency=1'];
const READY_NOTE = 'ready for the owner\'s release decision — this command never tags, pushes or publishes';

/** Bảy bước (PHASE-005 · 90 §1). `local` chạy trong tiến trình; `runs(o)` là các lệnh chạy ở thư mục lõi qua sổ bằng chứng; `db` cần máy Postgres thử. */
export const RELEASE_STEPS = Object.freeze([
  { id: 'SC-UC-1', name: 'release artifacts and module manifest', local: 'artifacts' },
  { id: 'SC-UC-2', name: 'dependency graph of the release', local: 'dependencies' },
  // [2026-12-17 09:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-07b — thêm `migrate meta` (tĩnh, không cần CSDL): mọi migration lõi có since / reversible, tệp đã phát hành không bị sửa,
  //   migration không đảo được chưa phát hành phải có kế hoạch chủ duyệt (--strict: lõi chặn, app mặc định chỉ nhắc)
  { id: 'SC-UC-3', name: 'contract conformance (API surface, boundaries, frame, migration metadata)', runs: () => [['node', 'tools/api-surface.mjs', '--check'], ['node', 'tools/kiem-ranh-gioi.mjs', '--check'], ['node', 'tools/kiem-khung.mjs'], ['node', 'packages/cli/bin/bizcity.mjs', 'migrate', 'meta', '--strict']] },
  { id: 'SC-UC-4', name: 'migration: empty database, interrupted run, upgrade rehearsal on a copy', db: true, runs: () => [[...NODE_TEST, 'packages/server/test/at19-migrate.test.mjs', 'packages/platform/test/at28-core-upgrade-drill.test.mjs']] },
  { id: 'SC-UC-5', name: 'data invariants, backup and verified restore', db: true, runs: () => [[...NODE_TEST, 'packages/platform/test/dien-tap.test.mjs', 'packages/platform/test/dien-tap-buoc.test.mjs', 'packages/server/test/backup-3c1.test.mjs', 'packages/server/test/at32-instance-transfer.test.mjs']] },
  { id: 'SC-UC-6', name: 'consumer app migrations on the candidate', db: true, runs: (o) => o.apps.map(appRun(o)) },
  { id: 'SC-UC-7', name: 'release readiness and provenance' },
]);

/** `../open-ketoan@origin/dev` ⇒ thư mục + ref; không có ref ⇒ công cụ dùng mặc định của nó. */
export function parseApp(spec) {
  const at = spec.lastIndexOf('@');
  return at > 0 ? { dir: spec.slice(0, at), ref: spec.slice(at + 1) } : { dir: spec, ref: null };
}
const appRun = (o) => (spec) => {
  const { dir, ref } = parseApp(spec);
  return ['node', 'tools/migration-app-tren-ung-vien.mjs', '--app', dir, ...(ref ? ['--ref', ref] : []), ...(o.releaseDir ? ['--tgz', o.releaseDir] : [])];
};

// ── máy Postgres thử: chỉ cục bộ, không phải máy của app ─────────────────────────────
const isLoopback = (host) => ['localhost', '::1', '[::1]'].includes(host) || /^127\./.test(host);
const serverOf = (u) => `${u.hostname}:${u.port || '5432'}`;
function parseUrl(raw) { try { return new URL(raw); } catch { return null; } }

/** Có được chạy bước CSDL không: { ok } · { skip: lý do } · { refuse: lý do }. Không bao giờ mở kết nối. */
export function rehearsalDatabase(env) {
  if (!env.TEST_DATABASE_URL) return { skip: 'TEST_DATABASE_URL is not set — database steps did not run' };
  const u = parseUrl(env.TEST_DATABASE_URL);
  if (!u) return { refuse: 'TEST_DATABASE_URL is not a URL' };
  if (!isLoopback(u.hostname)) return { refuse: `TEST_DATABASE_URL points at ${u.hostname}; rehearsal runs only on a local disposable server` };
  if (env.NODE_ENV === 'production') return { refuse: 'NODE_ENV=production — rehearsal never runs in a production environment' };
  const app = env.DATABASE_URL && parseUrl(env.DATABASE_URL);
  if (app && serverOf(app) === serverOf(u)) return { refuse: `TEST_DATABASE_URL is on the same server as DATABASE_URL (${serverOf(u)}); use a separate disposable server` };
  return { ok: true };
}
/** Môi trường cho lệnh con: bỏ DATABASE_URL (mỗi test tự dựng CSDL riêng từ TEST_DATABASE_URL). */
const childEnv = (env) => Object.fromEntries(Object.entries(env).filter(([k]) => k !== 'DATABASE_URL'));

// ── chạy một lệnh qua sổ bằng chứng ──────────────────────────────────────────────
const RUN_ID = /bằng chứng: (\d{8}T\d{9}Z-[0-9a-f]{16}) /;
function readManifest(coreDir, runId) {
  const f = runId && path.join(coreDir, '.bizcity', 'evidence', 'runs', runId, 'manifest.json');
  return f && existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
}
/** Mặc định: `node tools/ghi-bang-chung.mjs --kind conformance --name release-check-sc-uc-N -- <lệnh>` ở thư mục lõi. Trả tóm tắt lượt (hoặc không có biên nhận). */
export function evidenceRun({ coreDir, stepId, command, env }) {
  const argv = ['tools/ghi-bang-chung.mjs', '--kind', 'conformance', '--name', `release-check-${stepId.toLowerCase()}`, '--', ...command];
  const r = spawnSync(process.execPath, argv, { cwd: coreDir, env, encoding: 'utf8', shell: false, maxBuffer: 256 * 1024 * 1024, timeout: 3_600_000 });
  const runId = RUN_ID.exec(r.stderr ?? '')?.[1] ?? null;
  return { command: command.join(' '), exit_code: r.status, run_id: runId, ...receiptOf(readManifest(coreDir, runId)) };
}
const NO_RECEIPT = Object.freeze({ status: null, counts: null, commit: null, dirty: null });
const receiptOf = (m) => (m ? { status: m.status, counts: m.counts ?? null, commit: m.source?.commit ?? null, dirty: m.source?.dirty ?? null } : NO_RECEIPT);

/** Kết luận một bước từ các lượt: không biên nhận / hỏng ⇒ fail; có ca bỏ qua ⇒ skip; mọi lượt PASS đủ ⇒ pass. */
export function judgeRuns(runs) {
  if (!runs.length) return { status: 'skip', note: 'nothing to run' };
  const missing = runs.filter((r) => !r.status);
  if (missing.length) return { status: 'fail', note: `no evidence receipt for: ${missing.map((r) => r.command).join(' · ')}` };
  const bad = runs.filter((r) => r.status !== 'PASS');
  if (bad.length) return { status: 'fail', note: bad.map((r) => `${r.run_id} ${r.status}`).join(' · ') };
  const skipped = runs.reduce((n, r) => n + (r.counts?.skipped ?? 0) + (r.counts?.todo ?? 0), 0);
  if (skipped) return { status: 'skip', note: `${skipped} case(s) skipped — SKIP is not PASS` };
  return { status: 'pass', note: runs.map((r) => r.run_id).join(' · ') };
}

// ── bước 1, 2: bộ phát hành (trong tiến trình) ────────────────────────────────────
const DEP_ERROR = /phụ thuộc|workspace:|trỏ "/;
function releaseErrors(releaseDir) {
  const errs = checkRelease(releaseDir, { expect: RELEASE_PACKAGES });
  return { artifacts: errs.filter((e) => !DEP_ERROR.test(e)), dependencies: errs.filter((e) => DEP_ERROR.test(e)) };
}
function localStep(step, o) {
  if (!o.releaseDir) return { status: 'skip', note: 'no --release folder — release artifacts were not checked', errors: [] };
  const errors = (o.releaseErrs ??= releaseErrors(o.releaseDir))[step.local];
  return errors.length ? { status: 'fail', note: `${errors.length} problem(s)`, errors } : { status: 'pass', note: `${path.basename(o.releaseDir)}: ${step.local} OK`, errors };
}

function runStep(step, o) {
  const commands = step.runs(o);
  if (!commands.length) return { status: 'skip', note: 'no consumer app named (--apps) — app migrations were not run', runs: [] };
  if (step.db && !o.db.ok) return { status: o.db.refuse ? 'fail' : 'skip', note: o.db.refuse ? `refused: ${o.db.refuse}` : o.db.skip, runs: [] };
  const env = childEnv(o.env);
  const runs = commands.map((command) => o.exec({ coreDir: o.coreDir, stepId: step.id, command, env }));
  return { ...judgeRuns(runs), runs };
}

// ── bước 7: sẵn sàng + nguồn gốc (UIU-AT-21) ────────────────────────────────────
const digestOf = (v) => `sha256:${createHash('sha256').update(canonical(v)).digest('hex')}`;
function releaseManifest(releaseDir) {
  const f = releaseDir && path.join(releaseDir, MANIFEST);
  try { return f && existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; } catch { return null; }
}
/** Ai là ai: commit lõi, cây sạch, commit + hồ sơ của bộ phát hành, hồ sơ trong mã nguồn. */
function coreSide(coreDir) {
  const src = path.join(coreDir, 'packages', 'cli', 'inheritance.json');
  return {
    core_commit: git(coreDir, ['rev-parse', 'HEAD'])?.trim() ?? null,
    core_dirty: (git(coreDir, ['status', '--porcelain', '--untracked-files=no']) ?? '').trim().length > 0,
    source_profile_digest: existsSync(src) ? digestOf(loadInheritanceSource(src)) : null,
  };
}
function releaseSide(releaseDir) {
  const m = releaseManifest(releaseDir) ?? {};
  return { release_version: m.version ?? null, release_commit: m.source?.commit ?? null, release_profile_digest: m.inheritance ? digestOf(m.inheritance) : null };
}
export const provenanceOf = (coreDir, releaseDir) => ({ ...coreSide(coreDir), ...releaseSide(releaseDir) });

const PROVENANCE_RULES = [
  (p) => !p.core_commit && 'the core folder is not a git work tree',
  (p) => p.core_dirty && 'the core work tree has uncommitted changes',
  (p) => p.release_commit && p.release_commit !== p.core_commit && `release source ${p.release_commit.slice(0, 12)} ≠ core HEAD ${String(p.core_commit).slice(0, 12)}`,
  (p) => p.release_profile_digest && p.release_profile_digest !== p.source_profile_digest && 'the inheritance profile in the release differs from packages/cli/inheritance.json',
];
const runProblem = (p) => (r) => [
  r.commit && r.commit !== p.core_commit && `run ${r.run_id} ran on ${r.commit.slice(0, 12)}, not core HEAD`,
  r.dirty && `run ${r.run_id} ran on a dirty tree`,
];
const provenanceProblems = (p, runs) => [...PROVENANCE_RULES.map((rule) => rule(p)), ...runs.flatMap(runProblem(p))].filter(Boolean);
function readiness(results, o) {
  const runs = results.flatMap((r) => r.runs ?? []);
  const problems = provenanceProblems(o.provenance, runs);
  const open = results.filter((r) => r.status !== 'pass').map((r) => r.id);
  if (open.length) problems.unshift(`steps not PASS: ${open.join(', ')}`);
  return problems.length ? { status: 'fail', note: problems[0], errors: problems } : { status: 'pass', note: READY_NOTE, errors: [] };
}

// ── báo cáo ──────────────────────────────────────────────────────────────────
const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
function findingsOf(r) {
  const where = r.runs?.length ? r.runs.map((x) => x.run_id ?? x.command).join(' · ') : r.id;
  if (r.status === 'pass') return r.runs?.length ? [{ id: r.id, level: 'info', where: cut(where, 500), msg: cut(r.name, 1000), evidence: { runs: r.runs } }] : [];
  const msgs = r.errors?.length ? r.errors : [r.note];
  return msgs.map((m) => ({ id: r.id, level: 'fail', where: cut(where, 500), msg: cut(`${r.status === 'skip' ? 'SKIP (not PASS): ' : ''}${m}`, 1000), ...(r.runs?.length ? { evidence: { runs: r.runs } } : {}) }));
}
function reportOf(results, o) {
  const findings = [...results.flatMap(findingsOf), { id: 'SC-UC-7', level: 'info', where: 'provenance', msg: 'core commit, release and inheritance profile this report was made from', evidence: o.provenance }];
  return {
    schema: REPORT_SCHEMA, tool: 'release-check', tool_version: o.toolVersion, standard: REPORT_STANDARD, ran_at: o.now(), lane: 'HOUSE',
    scope: 'open-silk', target: cut(o.provenance.release_version ? `release ${o.provenance.release_version}` : `work tree ${String(o.provenance.core_commit).slice(0, 12)}`, 300),
    checks: results.map((r) => ({ id: r.id, status: r.status, note: cut(r.note, 300) })),
    findings, verdict: findings.some((f) => f.level === 'fail') ? 'KHÔNG ĐẠT' : 'ĐẠT',
  };
}

/**
 * Chạy bảy bước. `coreDir`: bản sao open-silk (nguồn của bản ứng viên). `releaseDir`: thư mục phát hành (sau dong-goi) — thiếu ⇒ bước 1, 2 SKIP.
 * `apps`: ['../open-ketoan@origin/dev', …] cho bước 6. `exec` thay được trong test. Trả báo cáo bizcity_conformance_report@1.
 */
export function releaseCheck({ coreDir, releaseDir, apps = [], env = process.env, exec = evidenceRun, toolVersion = '0.0.0', now = () => new Date().toISOString() }) {
  const o = { coreDir, releaseDir, apps, env, exec, toolVersion, now, db: rehearsalDatabase(env) };
  const results = [];
  for (const step of RELEASE_STEPS.slice(0, 6)) results.push({ id: step.id, name: step.name, ...(step.local ? localStep(step, o) : runStep(step, o)) });
  o.provenance = provenanceOf(coreDir, releaseDir);
  const last = RELEASE_STEPS[6];
  results.push({ id: last.id, name: last.name, ...readiness(results, o) });
  return reportOf(results, o);
}

const MARK = { pass: '✓', fail: '✗', skip: '·', warn: '!' };
/** In cho người: từng bước, lượt bằng chứng, kết luận. */
export function renderRelease(rep) {
  const lines = [`release check — ${rep.target} (${REPORT_SCHEMA}, ${REPORT_STANDARD})`];
  for (const c of rep.checks) lines.push(`  ${MARK[c.status] ?? '?'} ${c.id} ${c.status.toUpperCase().padEnd(4)} ${c.note}`);
  for (const f of rep.findings.filter((x) => x.level === 'fail')) lines.push(`      ✗ ${f.id} ${f.msg}`);
  lines.push(`VERDICT: ${rep.verdict} — SKIP is never PASS; nothing was tagged, pushed or published`);
  return lines.join('\n');
}
