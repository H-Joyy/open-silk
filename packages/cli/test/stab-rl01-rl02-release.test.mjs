// [2026-12-16 10:22 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 RL-01 + RL-02 (OpenSilk Property Stability, lane I) — dùng lại bộ phát hành dựng tạm (_release-fixture.mjs),
//   checkRelease (SC-UC-1/2), chữ ký người phát hành (release-signature, khoá TẠM sinh trong test), judgeRuns + releaseCheck (S005-UC-1, UIU-AT-21). Chỉ test.
//   RL-01 "artifact phát hành trùng digest với artifact đã kiểm, chữ ký hợp lệ": bộ phát hành ≥ 0.9.1 đã ký, rồi một cách sửa sinh từ seed —
//         lật một byte tgz, tráo tgz giữa hai gói, sửa SHA256SUMS, giả mạo NHẤT QUÁN (dựng lại cả bộ, băm khớp, chỉ chữ ký không khớp), bỏ chữ ký, ký bằng khoá khác.
//         Oracle viết tay: nhận ⇔ không sửa gì. Đột biến: cổng nhận chỉ chạy checkRelease (bỏ chữ ký) ⇒ giả mạo nhất quán lọt ⇒ phải bị bắt.
//   RL-02 "mọi phép kiểm bắt buộc chạy và có bằng chứng hợp lệ; bỏ qua / một phần / rỗng không thành PASS": biên nhận sinh từ seed theo đúng miền mà sổ bằng chứng
//         sinh ra (PASS / FAIL / SKIPPED / UNKNOWN / ERROR / TIMEOUT / không biên nhận; ca bỏ qua / todo). Oracle viết tay: bước 'pass' ⇔ có lượt, mọi lượt PASS,
//         Σ bỏ qua + todo = 0; và báo cáo releaseCheck ĐẠT ⇔ mọi bước pass + bộ phát hành khớp + CSDL thử cục bộ + có app + lượt trên đúng commit.
//         Đột biến: bộ phán bỏ qua số ca bỏ qua ⇒ lượt có ca bỏ qua thành PASS ⇒ phải bị bắt.
//   Không có ssh-keygen ⇒ RL-01 BỎ QUA (BLOCKED trong bảng ổn định), không PASS.
//   Chạy lại: STAB_SEED=<seed> node --test packages/cli/test/stab-rl01-rl02-release.test.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkRelease } from '../src/release-check.mjs';
import { NAMESPACE, PRINCIPAL, signatureProblem, verifyReleaseSignature } from '../src/release-signature.mjs';
import { judgeRuns, releaseCheck } from '../src/release-gate.mjs';
import { CLI_PROFILE, loadInheritanceSource } from '../src/inheritance.mjs';
import { makeReleaseIn } from './_release-fixture.mjs';

const SEED = Number(process.env.STAB_SEED ?? 20261216);
const work = mkdtempSync(path.join(tmpdir(), 'stab-rl01-'));
after(() => rmSync(work, { recursive: true, force: true }));
const hasKeygen = !spawnSync('ssh-keygen', ['-?'], { encoding: 'utf8' }).error;
const skipSig = hasKeygen ? false : 'ssh-keygen not available — SKIP, not PASS';
let dn = 0; const tmp = () => { const d = path.join(work, `d${++dn}`); mkdirSync(d); return d; };

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));

// ── RL-01 ────────────────────────────────────────────────────────────────────
let keys = null;
function keypair(name) {
  const key = path.join(work, name);
  execFileSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', '', '-f', key]);
  const signers = path.join(work, `${name}.signers`);
  writeFileSync(signers, `${PRINCIPAL} namespaces="${NAMESPACE}" ${readFileSync(`${key}.pub`, 'utf8').trim()}\n`);
  return { key, signers };
}
const sign = (dir, key) => { rmSync(path.join(dir, 'release-manifest.json.sig'), { force: true }); execFileSync('ssh-keygen', ['-Y', 'sign', '-f', key, '-n', NAMESPACE, path.join(dir, 'release-manifest.json')], { stdio: 'pipe' }); };
/** Cổng nhận: bộ đủ, băm khớp VÀ chữ ký hợp lệ. `noSig` (đột biến) = bỏ bước chữ ký. */
const accepted = (dir, version, noSig = false) => checkRelease(dir).length === 0 && (noSig || signatureProblem(verifyReleaseSignature(dir, { version, signers: keys.good.signers })) === null);

const TAMPERS = ['none', 'flipTgz', 'swapTgz', 'editSums', 'forgeConsistent', 'removeSig', 'otherKey'];
function tamper(kind, dir, version, r) {
  const tgzs = readdirSync(dir).filter((f) => f.endsWith('.tgz')).sort();
  const pick = () => path.join(dir, tgzs[int(r, 0, tgzs.length - 1)]);
  if (kind === 'flipTgz') { const f = pick(); const b = readFileSync(f); b[int(r, 0, b.length - 1)] ^= 1 + int(r, 0, 254); writeFileSync(f, b); }
  if (kind === 'swapTgz') { const a = int(r, 0, tgzs.length - 1); const b = (a + 1 + int(r, 0, tgzs.length - 2)) % tgzs.length; copyFileSync(path.join(dir, tgzs[b]), path.join(dir, tgzs[a])); }
  if (kind === 'editSums') { const f = path.join(dir, 'SHA256SUMS'); const s = readFileSync(f, 'utf8'); const i = s.indexOf(' '); writeFileSync(f, `${s.slice(0, i - 1)}${s[i - 1] === '0' ? '1' : '0'}${s.slice(i)}`); }
  if (kind === 'forgeConsistent') makeReleaseIn(dir, version, { commit: 'f'.repeat(40) }); // dựng lại cả bộ từ nguồn khác: mọi băm khớp, chữ ký cũ không còn khớp manifest
  if (kind === 'removeSig') unlinkSync(path.join(dir, 'release-manifest.json.sig'));
  if (kind === 'otherKey') sign(dir, keys.other.key);
}
function propertyRL01({ seed, cases, noSig = false }) {
  const r = rng(seed); const seen = new Set();
  for (let i = 0; i < cases; i++) {
    const version = ['0.9.1', '0.9.4', '0.10.0'][int(r, 0, 2)]; const dir = makeReleaseIn(tmp(), version, { commit: 'a'.repeat(40) });
    sign(dir, keys.good.key);
    const kind = TAMPERS[i % TAMPERS.length]; seen.add(kind);
    tamper(kind, dir, version, r);
    const got = accepted(dir, version, noSig); const want = kind === 'none';
    if (got !== want) return { counterexample: { seed, case: i, version, kind, want, got, check: checkRelease(dir).slice(0, 3), sig: verifyReleaseSignature(dir, { version, signers: keys.good.signers }).state, replay: `STAB_SEED=${seed}` }, variants: [...seen] };
  }
  return { counterexample: null, variants: [...seen] };
}
const ensureKeys = () => { keys ??= { good: keypair('good'), other: keypair('other') }; };

test('STAB RL-01 positive: bộ 0.9.1 đã ký, không sửa ⇒ nhận; lật một byte tgz ⇒ không nhận', { skip: skipSig }, () => {
  ensureKeys();
  const dir = makeReleaseIn(tmp(), '0.9.1', {}); sign(dir, keys.good.key);
  assert.equal(accepted(dir, '0.9.1'), true, JSON.stringify(checkRelease(dir)));
  tamper('flipTgz', dir, '0.9.1', rng(1));
  assert.equal(accepted(dir, '0.9.1'), false);
});

test(`STAB RL-01 systematic: 35 bộ phát hành, cách sửa sinh từ seed ${SEED} ⇒ chỉ bộ nguyên vẹn + đúng chữ ký được nhận`, { skip: skipSig }, () => {
  ensureKeys();
  const res = propertyRL01({ seed: SEED, cases: 35 });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  for (const v of TAMPERS) assert.ok(res.variants.includes(v), `thiếu biến thể ${v}`);
});

test('STAB RL-01 negative: đột biến cổng nhận bỏ bước chữ ký ⇒ giả mạo nhất quán lọt, thuộc tính bắt được', { skip: skipSig }, () => {
  ensureKeys();
  const res = propertyRL01({ seed: SEED, cases: 35, noSig: true });
  assert.ok(res.counterexample && ['forgeConsistent', 'removeSig', 'otherKey'].includes(res.counterexample.kind) && res.counterexample.got === true, `phải bắt đúng lý do (giả mạo lọt): ${JSON.stringify(res.counterexample)}`);
});

// ── RL-02 ────────────────────────────────────────────────────────────────────
const STATUSES = ['PASS', 'PASS', 'PASS', 'FAIL', 'SKIPPED', 'UNKNOWN', 'ERROR', 'TIMEOUT', null];
/** Biên nhận sinh từ seed, đúng miền của sổ bằng chứng (PASS có thể kèm ca bỏ qua / todo khi runner thoát 0). */
function genRun(r, j) {
  const status = STATUSES[int(r, 0, STATUSES.length - 1)];
  const skipped = r() < 0.2 ? int(r, 1, 3) : 0; const todo = r() < 0.1 ? 1 : 0;
  return { command: `node tools/kiem-${j}.mjs`, run_id: status ? `20261216T000000000Z-${String(j).padStart(16, '0')}` : null, status, counts: status ? { total: 4, passed: 4 - skipped - todo, failed: 0, skipped, todo } : null };
}
/** Oracle viết tay cho một bước. */
const expectStep = (runs) => (!runs.length ? 'skip' : runs.some((x) => !x.status || x.status !== 'PASS') ? 'fail' : runs.some((x) => (x.counts?.skipped ?? 0) + (x.counts?.todo ?? 0) > 0) ? 'skip' : 'pass');
const sloppyJudge = (runs) => { if (!runs.length) return { status: 'skip' }; return runs.every((x) => x.status === 'PASS') ? { status: 'pass' } : { status: 'fail' }; };

function propertyRL02({ seed, cases, judge = judgeRuns }) {
  const r = rng(seed); const seen = new Set();
  for (let i = 0; i < cases; i++) {
    const runs = Array.from({ length: int(r, 0, 4) }, (_, j) => genRun(r, j));
    const want = expectStep(runs); const got = judge(runs).status; seen.add(want);
    if (runs.some((x) => x.status === 'PASS' && x.counts.skipped)) seen.add('pass-with-skipped');
    if (runs.some((x) => x.status === 'SKIPPED')) seen.add('no-tests');
    if (runs.some((x) => x.status === null)) seen.add('no-receipt');
    if (got !== want) return { counterexample: { seed, case: i, runs, want, got, replay: `STAB_SEED=${seed}` }, variants: [...seen] };
  }
  return { counterexample: null, variants: [...seen] };
}
/** Bản open-silk giả (như release-gate.test): công cụ + hồ sơ kế thừa, một commit sạch. */
function makeCore() {
  const c = tmp();
  for (const [rel, body] of [['tools/tim-loi.mjs', ''], ['packages/cli/inheritance.json', readFileSync(CLI_PROFILE, 'utf8')], ['README.md', 'core\n']]) { mkdirSync(path.dirname(path.join(c, rel)), { recursive: true }); writeFileSync(path.join(c, rel), body); }
  const g = (...a) => spawnSync('git', ['-C', c, ...a], { encoding: 'utf8' }).stdout;
  g('init', '-q'); g('config', 'user.email', 't@example.invalid'); g('config', 'user.name', 't'); g('config', 'core.autocrlf', 'false'); g('add', '-A'); g('commit', '-q', '-m', 'core');
  return { dir: c, head: g('rev-parse', 'HEAD').trim() };
}
const LOCAL = 'postgres://t:t@127.0.0.1:55999/postgres';
function propertyReport({ seed, cases }) {
  const r = rng(seed); const core = makeCore(); const seen = new Set();
  for (let i = 0; i < cases; i++) {
    // [2026-12-18 07:54 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 RL-02 — nửa số báo cáo sinh "đủ điều kiện ĐẠT": độ phủ hai kết luận không còn phụ thuộc số bước của releaseCheck (UIU-07b thêm bước ⇒ seed 3 không còn ca ĐẠT nào); oracle giữ nguyên
    const good = r() < 0.5;
    const withRelease = good || r() < 0.8; const db = good ? 'local' : ['none', 'local', 'remote', 'local', 'local'][int(r, 0, 4)]; const withApp = good || r() < 0.8;
    const releaseMatches = good || r() < 0.8; const runCommitOk = good || r() < 0.85;
    const rel = withRelease ? makeReleaseIn(tmp(), '0.9.1', { commit: releaseMatches ? core.head : 'b'.repeat(40), inheritance: loadInheritanceSource(CLI_PROFILE) }) : undefined;
    const receipts = []; let k = 0;
    const exec = ({ command }) => { const g = genRun(r, ++k); const x = good || r() < 0.75 ? { ...g, status: 'PASS', run_id: `20261216T000000000Z-${String(k).padStart(16, '0')}`, counts: { total: 3, passed: 3, failed: 0, skipped: 0, todo: 0 } } : g; receipts.push(x); return { ...x, command: command.join(' '), exit_code: 0, commit: runCommitOk ? core.head : 'c'.repeat(40), dirty: false }; };
    const env = db === 'none' ? {} : { TEST_DATABASE_URL: db === 'local' ? LOCAL : 'postgres://u:p@prod.example.com/postgres' };
    const rep = releaseCheck({ coreDir: core.dir, releaseDir: rel, apps: withApp ? ['/x/open-ketoan@origin/dev'] : [], env, exec, now: () => '2026-12-16T05:00:00.000Z' });
    const want = withRelease && releaseMatches && db === 'local' && withApp && runCommitOk && receipts.length > 0 && receipts.every((x) => x.status === 'PASS' && !(x.counts?.skipped || x.counts?.todo));
    seen.add(want ? 'ĐẠT' : 'KHÔNG ĐẠT');
    if ((rep.verdict === 'ĐẠT') !== want) return { counterexample: { seed, case: i, withRelease, releaseMatches, db, withApp, runCommitOk, receipts: receipts.map((x) => [x.status, x.counts?.skipped]), verdict: rep.verdict }, variants: [...seen] };
  }
  return { counterexample: null, variants: [...seen] };
}

test('STAB RL-02 positive: một lượt PASS đủ ⇒ pass; cùng lượt có một ca bỏ qua ⇒ không pass', () => {
  const ok = { command: 'x', run_id: 'r1', status: 'PASS', counts: { total: 3, passed: 3, failed: 0, skipped: 0, todo: 0 } };
  assert.equal(judgeRuns([ok]).status, 'pass');
  assert.notEqual(judgeRuns([{ ...ok, counts: { ...ok.counts, skipped: 1 } }]).status, 'pass');
});

test(`STAB RL-02 systematic: 200 bộ biên nhận + 40 báo cáo releaseCheck sinh từ seed ${SEED} ⇒ bước và kết luận khớp oracle; không gì ngoài PASS đủ thành ĐẠT`, () => {
  const a = propertyRL02({ seed: SEED, cases: 200 });
  assert.equal(a.counterexample, null, `phản ví dụ (bước): ${JSON.stringify(a.counterexample)}`);
  for (const v of ['pass', 'fail', 'skip', 'pass-with-skipped', 'no-tests', 'no-receipt']) assert.ok(a.variants.includes(v), `thiếu biến thể ${v}: ${a.variants}`);
  const b = propertyReport({ seed: SEED, cases: 40 });
  assert.equal(b.counterexample, null, `phản ví dụ (báo cáo): ${JSON.stringify(b.counterexample)}`);
  assert.ok(b.variants.includes('ĐẠT') && b.variants.includes('KHÔNG ĐẠT'), `cần cả hai kết luận: ${b.variants}`);
});

test('STAB RL-02 negative: đột biến bộ phán bỏ qua số ca bỏ qua ⇒ lượt có ca bỏ qua thành pass, thuộc tính bắt được', () => {
  const res = propertyRL02({ seed: SEED, cases: 200, judge: sloppyJudge });
  assert.ok(res.counterexample && res.counterexample.want === 'skip' && res.counterexample.got === 'pass', `phải bắt đúng lý do: ${JSON.stringify(res.counterexample)}`);
});
