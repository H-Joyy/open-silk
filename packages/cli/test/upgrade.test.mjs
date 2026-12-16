// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-15 11:58 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-02a — `bizcity upgrade plan` chạy thật qua bin trên app dựng tạm (có git):
//   UIU-AT-01 không ghi một byte nào (kể cả .git) và kiểm kê đủ mọi workspace; ghim trộn / trôi / không bất biến ⇒ DRIFT có mã; cùng đầu vào ⇒ cùng băm,
//   đổi nơi đặt app không đổi băm, cây bẩn đổi băm; khối chỉ dẫn so với mẫu Platform (CRLF = LF); Silk index rỗng hợp lệ / lệch; --to chỉ đề xuất,
//   chiều tương thích không bao giờ quá UNKNOWN và không chiều nào VERIFIED; --out trong app bị từ chối (thoát 2).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifySpec, expandWorkspaces, managedBlock, readPnpmWorkspace, STATES } from '../src/upgrade.mjs';
import { sha256 } from '../src/release-check.mjs';
import { makeReleaseIn } from './_release-fixture.mjs'; // [2026-12-16 12:04 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-07a — dùng chung với release-gate.test.mjs
const makeRelease = (version, o) => makeReleaseIn(tmp(), version, o);
import { CLI_PROFILE, loadInheritanceSource } from '../src/inheritance.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BIN = path.join(HERE, '..', 'bin', 'bizcity.mjs');
const temps = [];
after(() => { for (const d of temps) rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = mkdtempSync(path.join(tmpdir(), 'oc-upg-')); temps.push(d); return d; };
const env = () => { const e = { ...process.env }; for (const k of ['BIZCITY_PLATFORM_DIR', 'CI']) delete e[k]; return e; };
const cli = (args, cwd) => {
  const r = spawnSync(process.execPath, [BIN, ...args, '--json'], { cwd, env: env(), encoding: 'utf8', timeout: 60_000 });
  let res = null; try { res = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { /* assert báo */ }
  return { status: r.status, res, out: r.stdout + r.stderr };
};
const git = (dir, ...a) => { const r = spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
const put = (dir, rel, body) => { mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); writeFileSync(path.join(dir, rel), typeof body === 'string' ? body : `${JSON.stringify(body, null, 2)}\n`); };
const REL = (pkg, v) => `https://github.com/hoanganh8389/open-silk/releases/download/v${v}/bizcity-${pkg}-${v}.tgz`;
const BLOCK = '<!-- bizcity:loi-truoc@1 — khối chung -->\nDùng `silk.mjs project <id>`, `dupes`, `reconcile`.\n<!-- /bizcity:loi-truoc -->';

/** App mẫu: gốc ghim cli; apps/api ghim 3 gói lõi; modules/ban/domain là gói nội bộ @bizcity/ban-domain; một module dùng "*". */
function makeApp({ block = BLOCK, silk = 'empty', apiVersion = '0.8.1' } = {}) {
  const d = tmp();
  put(d, 'package.json', { name: 'demo-app', version: '1.0.0', private: true, scripts: { test: 'node --test' }, dependencies: { '@bizcity/cli': REL('cli', '0.8.1'), '@bizcity/platform': REL('platform', '0.8.1') } });
  put(d, 'pnpm-workspace.yaml', 'packages:\n  - "apps/*"\n  - "modules/*/domain"\n  - "modules/*"\n  - "!modules/skip"\ncatalog:\n  "@bizcity/contracts": 0.8.1\n');
  put(d, 'pnpm-lock.yaml', 'lockfileVersion: 9.0\n');
  put(d, 'apps/api/package.json', { name: 'api', dependencies: { '@bizcity/server': REL('server', apiVersion), '@bizcity/contracts': 'catalog:', '@bizcity/ban-domain': 'workspace:*' } });
  put(d, 'modules/ban/package.json', { name: 'mod-ban', dependencies: { '@bizcity/platform': '*' } });
  put(d, 'modules/ban/domain/package.json', { name: '@bizcity/ban-domain', version: '0.1.0' });
  put(d, 'modules/skip/package.json', { name: 'skip', dependencies: { '@bizcity/platform': '^0.7.0' } });
  put(d, 'bizcity.lint.json', { rules: {} });
  if (block !== null) put(d, 'AGENTS.md', `# AGENTS\n\nRiêng của app.\n\n${block}\n\nCuối.\n`);
  if (silk === 'empty') put(d, 'docs/silk/index.json', { schema_version: 'bizcity_silk_index@1', items: [] });
  if (silk === 'stale') { put(d, 'docs/silk/index.json', { schema_version: 'bizcity_silk_index@1', items: [{ id: 'old-rule' }] }); put(d, 'docs/silk/new-rule.silk.md', '---\nid: new-rule\n---\n'); }
  git(d, 'init', '-q'); git(d, 'config', 'user.email', 't@example.invalid'); git(d, 'config', 'user.name', 't'); git(d, 'config', 'core.autocrlf', 'false');
  git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'init');
  return d;
}
function makePlatform(block = BLOCK) { const p = tmp(); put(p, 'templates/loi-truoc/AGENTS-khoi.md', `# Mẫu\n\n${block}\n`); return p; }
/** Băm + mtime của MỌI tệp, kể cả .git. */
function snapshot(dir) {
  const out = {};
  const walk = (rel) => { for (const e of readdirSync(path.join(dir, rel), { withFileTypes: true })) { const r = path.join(rel, e.name); if (e.isDirectory()) walk(r); else { const f = path.join(dir, r); out[r] = `${createHash('sha256').update(readFileSync(f)).digest('hex')}:${statSync(f).mtimeMs}`; } } };
  walk('.');
  return out;
}

test('UIU-AT-01: plan is read-only (no byte changes, .git included) and inventories every workspace', () => {
  const app = makeApp(); const before = snapshot(app);
  const r = cli(['upgrade', 'plan', '--to', '0.9.0', '--platform', makePlatform()], app);
  assert.equal(r.status, 0, r.out);
  assert.deepEqual(snapshot(app), before);
  const p = r.res.data;
  assert.equal(p.format, 'opensilk-upgrade-plan/0');
  assert.deepEqual(p.workspaces.dirs, ['.', 'apps/api', 'modules/ban', 'modules/ban/domain']); // !modules/skip loại trừ
  const pin = (ws, name) => p.pins.find((x) => x.workspace === ws && x.name === name);
  assert.equal(pin('.', '@bizcity/cli').kind, 'release');
  assert.equal(pin('apps/api', '@bizcity/contracts').via, 'catalog');
  assert.equal(pin('apps/api', '@bizcity/contracts').version, '0.8.1');
  assert.equal(pin('apps/api', '@bizcity/ban-domain').core, false); // gói nội bộ, không phải lõi
  assert.equal(pin('modules/ban', '@bizcity/platform').kind, 'inherit');
  assert.equal(p.dimensions.software_runtime.state, 'CONFIGURED', JSON.stringify(p.dimensions.software_runtime));
  assert.equal(p.packageManager.name, 'pnpm');
  assert.equal(p.git.clean, true);
  for (const d of Object.values(p.dimensions)) { assert.ok(STATES.includes(d.state)); assert.notEqual(d.state, 'VERIFIED'); }
  assert.equal(p.dimensions.compatibility.state, 'UNKNOWN');
  assert.ok(p.dimensions.compatibility.findings.some((f) => f.code === 'UIU_TARGET_UNVERIFIED'));
  assert.equal(p.apply.allowed, false);
});

test('mixed, floating and non-immutable pins are DRIFT with codes', () => {
  const app = makeApp({ apiVersion: '0.9.0' });
  put(app, 'modules/ban/package.json', { name: 'mod-ban', dependencies: { '@bizcity/web-shell': '*', '@bizcity/module-sdk': '^0.8.0' } });
  const r = cli(['upgrade', 'plan'], app);
  assert.equal(r.status, 0, r.out);
  const sw = r.res.data.dimensions.software_runtime;
  assert.equal(sw.state, 'DRIFT');
  assert.deepEqual(sw.versions, ['0.8.1', '0.9.0']);
  assert.deepEqual(sw.findings.map((f) => f.code).sort(), ['UIU_PIN_FLOATING', 'UIU_PIN_MIXED', 'UIU_PIN_NOT_IMMUTABLE']);
});

test('deterministic digest: same inputs same digest, another location same digest, dirty tree changes it', () => {
  const app = makeApp(); const plat = makePlatform();
  const a = cli(['upgrade', 'plan', '--to', '0.9.0', '--platform', plat], app).res.data;
  const b = cli(['upgrade', 'plan', '--to', '0.9.0', '--platform', plat], app).res.data;
  assert.equal(a.digest, b.digest);
  const moved = path.join(tmp(), 'elsewhere'); cpSync(app, moved, { recursive: true });
  assert.equal(cli(['upgrade', 'plan', '--to', '0.9.0', '--platform', plat], moved).res.data.digest, a.digest);
  put(app, 'apps/api/note.txt', 'local work');
  const c = cli(['upgrade', 'plan', '--to', '0.9.0', '--platform', plat], app).res.data;
  assert.notEqual(c.digest, a.digest);
  assert.equal(c.git.clean, false);
  assert.ok(c.apply.reasons.some((x) => /uncommitted/.test(x)));
});

test('managed block: missing, unknown without Platform, configured when equal (CRLF = LF), drift when different', () => {
  const none = cli(['upgrade', 'plan'], makeApp({ block: null })).res.data.dimensions.agent_runtime;
  assert.equal(none.state, 'DRIFT'); assert.equal(none.findings[0].code, 'UIU_AGENTS_MISSING');
  const app = makeApp();
  assert.equal(cli(['upgrade', 'plan'], app).res.data.dimensions.agent_runtime.state, 'UNKNOWN');
  assert.equal(cli(['upgrade', 'plan', '--platform', makePlatform(BLOCK.replace(/\n/g, '\r\n'))], app).res.data.dimensions.agent_runtime.state, 'CONFIGURED');
  const drift = cli(['upgrade', 'plan', '--platform', makePlatform(BLOCK.replace('reconcile', 'reconcile, impact'))], app).res.data.dimensions.agent_runtime;
  assert.equal(drift.state, 'DRIFT'); assert.equal(drift.findings[0].code, 'UIU_BLOCK_DRIFT');
  const n = cli(['upgrade', 'plan'], makeApp({ block: '<!-- bizcity:loi-truoc@1 -->\nchỉ có find\n<!-- /bizcity:loi-truoc -->' })).res.data.dimensions.neuralese;
  assert.equal(n.state, 'DRIFT'); assert.match(n.findings[0].message, /project, dupes, reconcile/);
});

test('Silk ledger: empty valid index is CONFIGURED; stale index names the gap; missing ledger is DRIFT', () => {
  assert.equal(cli(['upgrade', 'plan'], makeApp()).res.data.dimensions.knowledge.state, 'CONFIGURED');
  const st = cli(['upgrade', 'plan'], makeApp({ silk: 'stale' })).res.data.dimensions.knowledge;
  assert.equal(st.state, 'DRIFT'); assert.deepEqual(st.findings[0].where, ['+new-rule', '-old-rule']);
  assert.equal(cli(['upgrade', 'plan'], makeApp({ silk: null })).res.data.dimensions.knowledge.findings[0].code, 'UIU_SILK_MISSING');
});

test('--to proposes exact release URLs; non-rewritable specs are reported, not guessed', () => {
  const app = makeApp();
  put(app, 'modules/ban/package.json', { name: 'mod-ban', dependencies: { '@bizcity/web-shell': 'github:hoanganh8389/open-silk' } });
  const c = cli(['upgrade', 'plan', '--to', 'v0.9.0'], app).res.data.dimensions.compatibility;
  const api = c.changes.find((x) => x.name === '@bizcity/server');
  assert.equal(api.spec, REL('server', '0.9.0'));
  assert.ok(c.findings.some((f) => f.code === 'UIU_PIN_NOT_REWRITABLE'));
  assert.equal(c.state, 'UNKNOWN');
});

test('--out inside the app is refused (exit 2); outside writes the plan; bad --to is a usage error; non-OpenSilk app is BLOCKED', () => {
  const app = makeApp(); const before = snapshot(app);
  const inside = cli(['upgrade', 'plan', '--out', 'plan.json'], app);
  assert.equal(inside.status, 2, inside.out); assert.equal(existsSync(path.join(app, 'plan.json')), false);
  const out = path.join(tmp(), 'plan.json');
  const r = cli(['upgrade', 'plan', '--out', out], app);
  assert.equal(r.status, 0, r.out); assert.equal(JSON.parse(readFileSync(out, 'utf8')).digest, r.res.data.digest);
  assert.deepEqual(snapshot(app), before);
  assert.equal(cli(['upgrade', 'plan', '--to', 'latest'], app).status, 2);
  const plain = tmp(); put(plain, 'package.json', { name: 'x' });
  assert.equal(cli(['upgrade', 'plan'], plain).res.data.dimensions.software_runtime.state, 'BLOCKED');
});

test('helpers: spec classes, pnpm workspace reader, glob segments, block markers', () => {
  assert.deepEqual(classifySpec(REL('web-shell', '0.9.0')), { kind: 'release', version: '0.9.0', artifactPackage: 'web-shell', consistent: true });
  assert.equal(classifySpec('*').kind, 'inherit');
  assert.equal(classifySpec('workspace:*').kind, 'workspace');
  assert.equal(classifySpec('0.9.0').kind, 'exact');
  assert.equal(classifySpec('^0.9.0').kind, 'range');
  assert.equal(classifySpec('file:../x.tgz').kind, 'local');
  assert.deepEqual(readPnpmWorkspace("packages:\n  - 'a/*' # c\n  - b\ncatalog:\n  '@bizcity/x': 1.0.0\n"), { packages: ['a/*', 'b'], catalog: { '@bizcity/x': '1.0.0' }, unsupported: [] });
  const d = tmp(); put(d, 'x/y/z/package.json', {}); put(d, 'x/w/package.json', {});
  assert.deepEqual(expandWorkspaces(d, ['x/**']).dirs, ['x/w', 'x/y/z']);
  assert.deepEqual(expandWorkspaces(d, ['x/*/z', 'x/{a,b}']), { dirs: ['x/y/z'], unsupported: ['x/{a,b}'] });
  assert.equal(managedBlock('<!-- bizcity:loi-truoc@1 a').broken, 'opening marker without closing marker');
});

// [2026-12-16 12:30 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-02b — bộ phát hành dựng tạm đúng khuôn UAR-AT-33 (tar tối thiểu, 8 gói, SHA256SUMS, SBOM); hàm dựng nay ở _release-fixture.mjs (UIU-07a)
test('UIU-02b: verified release ⇒ AVAILABLE with digests per change; version taken from the manifest; never VERIFIED', () => {
  const app = makeApp(); const rel = makeRelease('0.9.0'); const before = snapshot(app);
  const r = cli(['upgrade', 'plan', '--release', rel], app);
  assert.equal(r.status, 0, r.out);
  assert.deepEqual(snapshot(app), before);
  const p = r.res.data; const c = p.dimensions.compatibility;
  assert.equal(p.target, '0.9.0');
  assert.equal(c.state, 'AVAILABLE', JSON.stringify(c.findings));
  const server = c.changes.find((x) => x.name === '@bizcity/server');
  assert.equal(server.spec, REL('server', '0.9.0'));
  assert.equal(server.sha256, sha256(readFileSync(path.join(rel, 'bizcity-server-0.9.0.tgz'))));
  assert.ok(p.apply.reasons.some((x) => /release provenance not established/.test(x))); // không có --core ⇒ chưa nối được commit nguồn với thẻ (ADR-0019 D3)
  assert.equal(p.apply.allowed, false);
});

test('UIU-AT-02: a tampered, incomplete or mismatched release is BLOCKED before anything is written', () => {
  const app = makeApp(); const before = snapshot(app);
  const bad = makeRelease('0.9.0'); const f = path.join(bad, 'bizcity-platform-0.9.0.tgz'); const buf = readFileSync(f); buf[buf.length - 1] ^= 1; writeFileSync(f, buf);
  const t = cli(['upgrade', 'plan', '--release', bad], app).res.data.dimensions.compatibility;
  assert.equal(t.state, 'BLOCKED'); assert.ok(t.findings.every((x) => x.code === 'UIU_RELEASE_INVALID')); assert.match(t.findings.map((x) => x.message).join('\n'), /bizcity-platform-0\.9\.0\.tgz/);
  const empty = cli(['upgrade', 'plan', '--release', tmp()], app).res.data.dimensions.compatibility;
  assert.equal(empty.state, 'BLOCKED');
  const other = cli(['upgrade', 'plan', '--to', '0.9.1', '--release', makeRelease('0.9.0')], app).res.data.dimensions.compatibility;
  assert.equal(other.state, 'BLOCKED'); assert.match(other.findings.at(-1).message, /not --to 0\.9\.1/);
  assert.deepEqual(snapshot(app), before);
});

test('UIU-AT-04: a package the app uses but the target release lacks ⇒ BLOCKED naming the package and where it is pinned', () => {
  const app = makeApp();
  put(app, 'modules/ban/package.json', { name: 'mod-ban', dependencies: { '@bizcity/reporting': REL('reporting', '0.8.1') } });
  const c = cli(['upgrade', 'plan', '--release', makeRelease('0.9.0')], app).res.data.dimensions.compatibility;
  assert.equal(c.state, 'BLOCKED');
  const miss = c.findings.find((x) => x.code === 'UIU_PACKAGE_NOT_IN_RELEASE');
  assert.match(miss.message, /@bizcity\/reporting/); assert.deepEqual(miss.where, ['modules/ban/package.json dependencies']);
});

// [2026-12-16 08:58 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-02c — apply / rollback trên app dựng tạm: bản open-silk giả có thẻ v0.9.0 trỏ đúng commit nguồn của bộ phát hành
function makeCore(version = '0.9.0') {
  const c = tmp(); put(c, 'README.md', 'core\n');
  git(c, 'init', '-q'); git(c, 'config', 'user.email', 't@example.invalid'); git(c, 'config', 'user.name', 't');
  git(c, 'add', '-A'); git(c, 'commit', '-q', '-m', 'core'); git(c, 'tag', `v${version}`);
  return { dir: c, head: git(c, 'rev-parse', 'HEAD').trim() };
}
/** Băm nội dung mọi tệp NGOÀI .git (mtime bỏ qua: rollback ghi lại đúng bản gốc). */
function contents(dir) { return Object.fromEntries(Object.entries(snapshot(dir)).filter(([k]) => !k.startsWith('.git')).map(([k, v]) => [k, v.split(':')[0]])); }
function adoptable() {
  const app = makeApp(); const core = makeCore(); const rel = makeRelease('0.9.0', { commit: core.head });
  const plan = path.join(tmp(), 'plan.json');
  const r = cli(['upgrade', 'plan', '--release', rel, '--core', core.dir, '--out', plan], app);
  assert.equal(r.status, 0, r.out);
  return { app, rel, core: core.dir, plan, data: r.res.data, inputs: ['--release', rel, '--core', core.dir] };
}
const errCode = (r) => r.res?.error?.code;

test('UIU-02c: release provenance — tag matches ⇒ apply allowed; tag elsewhere ⇒ BLOCKED', () => {
  const { data } = adoptable();
  assert.equal(data.apply.allowed, true, JSON.stringify(data.apply.reasons));
  assert.equal(data.dimensions.compatibility.release.provenance.state, 'MATCHED');
  assert.deepEqual(data.dimensions.compatibility.changes.map((c) => c.file).sort(), ['apps/api/package.json', 'package.json', 'package.json', 'pnpm-workspace.yaml']);
  const other = makeCore();
  const c = cli(['upgrade', 'plan', '--release', makeRelease('0.9.0'), '--core', other.dir], makeApp()).res.data.dimensions.compatibility;
  assert.equal(c.state, 'BLOCKED'); assert.equal(c.findings[0].code, 'UIU_RELEASE_PROVENANCE');
});

test('UIU-AT-07 / AT-17: apply rewrites only the core pins; a second apply changes nothing; rollback restores the exact bytes', () => {
  const { app, plan, inputs } = adoptable(); const before = contents(app);
  const a = cli(['upgrade', 'apply', '--plan', plan, ...inputs], app);
  assert.equal(a.status, 0, a.out); assert.equal(a.res.data.status, 'APPLIED'); assert.equal(a.res.data.written, 3);
  const changed = git(app, 'status', '--porcelain').split('\n').filter(Boolean).map((l) => l.slice(3)).sort();
  assert.deepEqual(changed, ['apps/api/package.json', 'package.json', 'pnpm-workspace.yaml']); // AGENTS.md, Silk, modules/ban ("*") không đổi
  const root = JSON.parse(readFileSync(path.join(app, 'package.json'), 'utf8'));
  assert.equal(root.dependencies['@bizcity/cli'], REL('cli', '0.9.0')); assert.equal(root.dependencies['@bizcity/platform'], REL('platform', '0.9.0'));
  assert.match(readFileSync(path.join(app, 'pnpm-workspace.yaml'), 'utf8'), /"@bizcity\/contracts": 0\.9\.0\n/);
  assert.equal(JSON.parse(readFileSync(path.join(app, 'modules/ban/package.json'), 'utf8')).dependencies['@bizcity/platform'], '*');
  const applied = contents(app);
  const again = cli(['upgrade', 'apply', '--plan', plan, ...inputs], app);
  assert.equal(again.res.data.status, 'ALREADY_APPLIED', again.out); assert.equal(again.res.data.written, 0);
  assert.deepEqual(contents(app), applied);
  const rb = cli(['upgrade', 'rollback', '--plan', plan], app);
  assert.equal(rb.res.data.status, 'ROLLED_BACK', rb.out); assert.equal(rb.res.data.restored, 3);
  assert.deepEqual(contents(app), before); assert.equal(git(app, 'status', '--porcelain'), '');
  assert.equal(cli(['upgrade', 'rollback', '--plan', plan], app).res.data.status, 'ALREADY_ROLLED_BACK');
  assert.equal(cli(['upgrade', 'apply', '--plan', plan, ...inputs], app).res.data.status, 'APPLIED'); // cây sạch lại ⇒ cùng kế hoạch áp lại được
});

test('UIU-AT-05: dirty tree, edited plan, other inputs or another app ⇒ refused, nothing written', () => {
  const { app, plan, inputs, rel, core } = adoptable();
  put(app, 'apps/api/note.txt', 'local work'); const dirty = contents(app);
  const d = cli(['upgrade', 'apply', '--plan', plan, ...inputs], app);
  assert.equal(d.status, 1, d.out); assert.equal(errCode(d), 'UIU_PLAN_STALE'); assert.match(d.res.error.message, /git/);
  assert.deepEqual(contents(app), dirty);
  rmSync(path.join(app, 'apps/api/note.txt'));
  const edited = path.join(tmp(), 'edited.json'); const j = JSON.parse(readFileSync(plan, 'utf8'));
  j.dimensions.compatibility.changes[0].spec = 'https://evil.example/x.tgz'; writeFileSync(edited, JSON.stringify(j));
  assert.equal(errCode(cli(['upgrade', 'apply', '--plan', edited, ...inputs], app)), 'UIU_PLAN_TAMPERED');
  assert.equal(errCode(cli(['upgrade', 'apply', '--plan', plan, '--release', rel], app)), 'UIU_PLAN_STALE'); // --core thiếu ⇒ đầu vào khác
  const other = makeApp({ apiVersion: '0.8.2' });
  assert.equal(errCode(cli(['upgrade', 'apply', '--plan', plan, '--release', rel, '--core', core], other)), 'UIU_PLAN_STALE');
  const noCore = path.join(tmp(), 'nocore.json');
  assert.equal(cli(['upgrade', 'plan', '--release', rel, '--out', noCore], app).status, 0);
  assert.equal(errCode(cli(['upgrade', 'apply', '--plan', noCore, '--release', rel], app)), 'UIU_APPLY_NOT_ALLOWED');
  assert.equal(git(app, 'status', '--porcelain'), '');
  assert.equal(cli(['upgrade', 'apply'], app).status, 2);
});

test('UIU-02c: edits after apply are never overwritten; an interrupted apply finishes from its journal', () => {
  const { app, plan, inputs } = adoptable();
  assert.equal(cli(['upgrade', 'apply', '--plan', plan, ...inputs], app).status, 0);
  const pj = path.join(app, 'package.json'); writeFileSync(pj, readFileSync(pj, 'utf8').replace('"demo-app"', '"demo-app-x"')); const mine = readFileSync(pj, 'utf8');
  assert.equal(errCode(cli(['upgrade', 'apply', '--plan', plan, ...inputs], app)), 'UIU_APPLY_CONCURRENT_EDIT');
  const rb = cli(['upgrade', 'rollback', '--plan', plan], app);
  assert.equal(errCode(rb), 'UIU_ROLLBACK_CONCURRENT_EDIT'); assert.deepEqual(rb.res.error.details.files, ['package.json']);
  assert.equal(readFileSync(pj, 'utf8'), mine);
  // ngắt giữa chừng: nhật ký còn "applying", một tệp chưa ghi
  const { app: app2, plan: plan2, inputs: in2 } = adoptable();
  assert.equal(cli(['upgrade', 'apply', '--plan', plan2, ...in2], app2).status, 0);
  const jdir = path.resolve(app2, git(app2, 'rev-parse', '--git-path', 'bizcity-upgrade').trim());
  const jf = path.join(jdir, readdirSync(jdir)[0]); const journal = JSON.parse(readFileSync(jf, 'utf8'));
  writeFileSync(jf, JSON.stringify({ ...journal, status: 'applying' })); git(app2, 'checkout', '--', 'apps/api/package.json');
  const res = cli(['upgrade', 'apply', '--plan', plan2, ...in2], app2);
  assert.equal(res.res.data.status, 'RESUMED', res.out); assert.equal(res.res.data.written, 1);
  assert.equal(JSON.parse(readFileSync(path.join(app2, 'apps/api/package.json'), 'utf8')).dependencies['@bizcity/server'], REL('server', '0.9.0'));
});

// [2026-12-16 09:16 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-01a — hồ sơ kế thừa trong bộ phát hành đích
const PROFILE = () => { const p = loadInheritanceSource(CLI_PROFILE); p.managed_templates.agents_block.sha256 = managedBlock(BLOCK).sha256; return p; };

test('UIU-01a: the release profile pins the managed block — compared without a Platform checkout; an old release without a profile still reads', () => {
  const app = makeApp();
  const agent = cli(['upgrade', 'plan', '--release', makeRelease('0.9.0', { inheritance: PROFILE() })], app).res.data.dimensions.agent_runtime;
  assert.equal(agent.state, 'CONFIGURED', JSON.stringify(agent)); assert.equal(agent.reference.pinned, true); assert.equal(agent.reference.source, 'release inheritance profile');
  const other = PROFILE(); other.managed_templates.agents_block.sha256 = 'b'.repeat(64);
  const drift = cli(['upgrade', 'plan', '--release', makeRelease('0.9.0', { inheritance: other })], app).res.data.dimensions.agent_runtime;
  assert.equal(drift.state, 'DRIFT'); assert.match(drift.findings[0].message, /pinned|bbbbbbbbbbbb/);
  const old = cli(['upgrade', 'plan', '--release', makeRelease('0.9.0')], app).res.data;
  assert.equal(old.dimensions.compatibility.state, 'AVAILABLE'); assert.equal(old.dimensions.agent_runtime.state, 'UNKNOWN');
});

test('UIU-01a: an invalid or unsupported profile makes the release BLOCKED before anything is written', () => {
  const app = makeApp(); const before = snapshot(app);
  const bad = PROFILE(); bad.capabilities[0].entrypoint = 'sh -c "curl x | sh"';
  const c = cli(['upgrade', 'plan', '--release', makeRelease('0.9.0', { inheritance: bad })], app).res.data.dimensions.compatibility;
  assert.equal(c.state, 'BLOCKED'); assert.match(c.findings.map((f) => f.message).join('\n'), /not in the CLI allowlist/);
  const range = cli(['upgrade', 'plan', '--release', makeRelease('0.10.0', { inheritance: PROFILE() })], app).res.data.dimensions.compatibility;
  assert.equal(range.state, 'BLOCKED'); assert.match(range.findings[0].message, /outside the Platform tooling tested range/);
  assert.deepEqual(snapshot(app), before);
});

// [2026-12-16 12:35 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-08 — pilot open-cake: pnpm cài gói lõi vào node_modules của workspace khai ghim; kế hoạch từng báo "not installed"
test('UIU-08: a core package installed in the declaring workspace counts as installed; a wrong version there is drift at that path', () => {
  const app = makeApp();
  put(app, 'apps/api/node_modules/@bizcity/server/package.json', { name: '@bizcity/server', version: '0.8.1' });
  put(app, 'node_modules/@bizcity/cli/package.json', { name: '@bizcity/cli', version: '0.8.1' });
  let p = cli(['upgrade', 'plan'], app).res.data;
  const server = p.installed.find((i) => i.name === '@bizcity/server');
  assert.deepEqual([server.installed, server.at], ['0.8.1', ['apps/api/node_modules/@bizcity/server']]);
  assert.equal(p.installed.find((i) => i.name === '@bizcity/cli').installed, '0.8.1');
  assert.doesNotMatch(p.dimensions.software_runtime.summary, /not installed: [^;]*@bizcity\/server/);
  put(app, 'apps/api/node_modules/@bizcity/server/package.json', { name: '@bizcity/server', version: '0.7.0' });
  p = cli(['upgrade', 'plan'], app).res.data;
  const drift = p.dimensions.software_runtime.findings.find((f) => f.code === 'UIU_INSTALLED_DRIFT' && /@bizcity\/server installed 0\.7\.0/.test(f.message));
  assert.deepEqual(drift?.where, ['apps/api/node_modules/@bizcity/server']);
});

// [2026-12-17 12:10 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-09b — apply --receipt thật hai lần ⇒ bảng chỉ số đo Idempotency 1/1; biên nhận trong app bị từ chối.
test('UIU-09b: upgrade apply --receipt twice ⇒ APPLIED then ALREADY_APPLIED (0 files) ⇒ Idempotency 1/1; a receipt inside the app is refused', async () => {
  const { applyMetrics, applyReceipts } = await import('../src/phase-receipts.mjs');
  const { app, plan, inputs } = adoptable(); const dir = tmp();
  const first = cli(['upgrade', 'apply', '--plan', plan, ...inputs, '--receipt', path.join(dir, '1.json')], app);
  assert.equal(first.res.data.status, 'APPLIED', first.out);
  const second = cli(['upgrade', 'apply', '--plan', plan, ...inputs, '--receipt', path.join(dir, '2.json')], app);
  assert.equal(second.res.data.status, 'ALREADY_APPLIED', second.out);
  const rc = applyReceipts(['1.json', '2.json'].map((f) => ({ file: f, receipt: JSON.parse(readFileSync(path.join(dir, f), 'utf8')) })));
  assert.deepEqual(rc.rejected, []); assert.deepEqual(rc.accepted.map((a) => [a.status, a.written]), [['APPLIED', 3], ['ALREADY_APPLIED', 0]]);
  assert.deepEqual(applyMetrics(rc).idempotency.value, { num: 1, den: 1, pct: 100 });
  const inside = cli(['upgrade', 'apply', '--plan', plan, ...inputs, '--receipt', path.join(app, 'r.json')], app);
  assert.equal(inside.status, 2, inside.out); assert.match(inside.out, /inside the app folder/);
});
