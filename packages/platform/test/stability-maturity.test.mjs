// [2026-12-16 09:24 PM Johnny Chu - Chu Hoàng Anh] STAB-P0 (lane I) — luật tính của tools/stability-maturity.mjs:
//   mức tích luỹ theo vai verifier; chưa duyệt ⇒ không tính điểm; FAIL mới không bị che; bỏ qua / chưa chạy / bằng chứng cũ không thành PASS;
//   điểm maturity / ready / có kết quả đúng công thức; catalog thật hợp lệ (30 ID, 10 nhóm) và bản .md đã commit khớp bản dựng lại.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const M = await import('../../../tools/stability-maturity.mjs');
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const F = 'v.test.mjs';
const prop = (o = {}) => ({ id: 'TS-01', pillar: 'TS', review: { by: 'chủ', date: '2026-12-16' }, verifiers: [
  { role: 'positive', file: F, names: ['P'] }, { role: 'systematic', file: F, names: ['S'] }, { role: 'negative', file: F, names: ['N'] }], ...o });
const ev = (tests, sha = 'h') => ({ files: { [F]: { sha, exit: 0, tests: Object.entries(tests).map(([name, status]) => ({ name, status })) } } });
const cur = () => 'h';

test('mức tích luỹ: positive ⇒ M1, + systematic ⇒ M2, + negative ⇒ M3; thiếu vai giữa thì dừng', () => {
  assert.equal(M.propertyResult(prop(), ev({ P: 'pass', S: 'pass', N: 'pass' }), cur).level, 3);
  assert.equal(M.propertyResult(prop({ verifiers: prop().verifiers.slice(0, 2) }), ev({ P: 'pass', S: 'pass' }), cur).level, 2);
  assert.equal(M.propertyResult(prop({ verifiers: [prop().verifiers[0], prop().verifiers[2]] }), ev({ P: 'pass', N: 'pass' }), cur).level, 1, 'có negative mà thiếu systematic ⇒ không nhảy cóc lên M3');
});

test('chưa duyệt (review null) ⇒ mức tính 0 nhưng vẫn báo mức bằng chứng + "chờ duyệt"', () => {
  const r = M.propertyResult(prop({ review: null }), ev({ P: 'pass', S: 'pass', N: 'pass' }), cur);
  assert.deepEqual([r.level, r.proven, r.health], [0, 3, 'PASS']);
  assert.match(r.next, /chờ chủ duyệt/);
});

test('FAIL mới không bị che; bỏ qua ⇒ BLOCKED; chưa chạy / bằng chứng cũ / không có verifier ⇒ UNKNOWN; không ca nào thành PASS giả', () => {
  const fail = M.propertyResult(prop(), ev({ P: 'pass', S: 'fail', N: 'pass' }), cur);
  assert.deepEqual([fail.health, fail.level], ['FAIL', 0]);
  assert.equal(M.propertyResult(prop(), ev({ P: 'pass', S: 'skip', N: 'pass' }), cur).health, 'BLOCKED');
  assert.equal(M.propertyResult(prop(), null, cur).health, 'UNKNOWN');
  assert.equal(M.propertyResult(prop(), ev({ P: 'pass', S: 'pass', N: 'pass' }, 'cu'), cur).health, 'UNKNOWN', 'tệp verifier đổi sau lần đo');
  assert.equal(M.propertyResult(prop({ verifiers: [] }), null, cur).health, 'UNKNOWN');
  assert.equal(M.propertyResult(prop(), ev({ P: 'pass', S: 'pass' }), cur).health, 'BLOCKED', 'thiếu ca của verifier negative ⇒ BLOCKED, không PASS');
  const limit = prop({ verifiers: [...prop().verifiers, { role: 'limit', file: F, names: ['L'] }] });
  assert.equal(M.propertyResult(limit, ev({ P: 'pass', S: 'pass', N: 'pass', L: 'fail' }), cur).health, 'FAIL', 'ca giới hạn đã biết đổi hành vi ⇒ phải xem lại, không im lặng');
});

test('điểm: maturity / ready / có kết quả đúng công thức; ready bỏ mức của thuộc tính không PASS', () => {
  const xs = [{ level: 3, health: 'PASS' }, { level: 2, health: 'FAIL' }, { level: 0, health: 'UNKNOWN' }];
  const s = M.score(xs);
  assert.equal(s.maturity.toFixed(4), ((100 * 5) / 15).toFixed(4));
  assert.equal(s.ready.toFixed(4), ((100 * 3) / 15).toFixed(4));
  assert.deepEqual([s.coverage, s.n], [2, 3]);
  assert.equal(M.score([]), null, 'không thuộc tính áp dụng ⇒ N/A, không phải 100');
});

test('catalog thật: 30 thuộc tính, 10 nhóm, verifier có tên ca + oracle + phạm vi; catalog hỏng bị bắt', () => {
  const cat = JSON.parse(readFileSync(new URL('../../../docs/trust/stability-properties.json', import.meta.url), 'utf8'));
  assert.deepEqual(M.validateCatalog(cat), []);
  const broken = structuredClone(cat);
  broken.properties[0].id = broken.properties[1].id; broken.properties[3].verifiers[0].names = []; delete broken.properties[3].oracle;
  const bad = M.validateCatalog(broken);
  assert.ok(bad.some((b) => /mã trùng/.test(b)) && bad.some((b) => /chọn ca theo tên/.test(b)) && bad.some((b) => /oracle \+ scope/.test(b)), bad.join('\n'));
});

test('STABILITY-MATURITY.md đã commit khớp bản dựng lại từ catalog + bằng chứng (không sửa tay)', () => {
  const r = spawnSync(process.execPath, ['tools/stability-maturity.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

// [2026-12-16 10:17 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 — BLOCKED có lý do: health BLOCKED, mức 0, câu "cần" nêu điều kiện; khai thiếu / kèm verifier bị bắt
test('blocked có lý do ⇒ BLOCKED, mức 0, nêu điều cần; khai thiếu hoặc kèm verifier ⇒ catalog sai', () => {
  const b = { reason: 'cần repo app + dữ liệu', needs: ['OPENSILK_KETOAN_DIR', 'CSDL có dữ liệu'], since: '2026-12-16' };
  const r = M.propertyResult(prop({ verifiers: [], blocked: b }), null, cur);
  assert.deepEqual([r.health, r.level, r.proven], ['BLOCKED', 0, 0]);
  assert.match(r.next, /^BLOCKED: cần repo app.*OPENSILK_KETOAN_DIR/);
  assert.equal(M.score([{ level: r.level, health: r.health }]).coverage, 0, 'BLOCKED không tính là có kết quả hợp lệ');
  const cat = JSON.parse(readFileSync(new URL('../../../docs/trust/stability-properties.json', import.meta.url), 'utf8'));
  const broken = structuredClone(cat);
  // [2026-12-18 10:16 PM Johnny Chu - Chu Hoàng Anh] STAB BC-03 — catalog 0.10 hết thuộc tính blocked: dựng một cái không verifier để làm hỏng khai báo blocked
  const i = 0; broken.properties[i].verifiers = []; broken.properties[i].scope = null; broken.properties[i].oracle = null;
  broken.properties[i].blocked = { reason: 'x' };
  const j = broken.properties.findIndex((p, k) => k !== i && p.verifiers?.length);
  broken.properties[j].blocked = b;
  const bad = M.validateCatalog(broken);
  assert.ok(bad.some((x) => /blocked cần/.test(x)) && bad.some((x) => /không khai blocked/.test(x)), bad.join('\n'));
});

// [2026-12-16 10:43 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 lát 4 — ngân sách QUICK / PR / DEEP + chữ ký ảnh chụp (chỉ kiểm, khoá tạm của test)
test('ngân sách: quick chỉ positive + negative và không ghi; pr mọi vai một seed; deep mọi vai ≥ 5 seed khác nhau; gộp seed — hỏng ở một seed là hỏng', () => {
  assert.deepEqual([M.BUDGETS.quick.roles, M.BUDGETS.quick.persist], [['positive', 'negative'], false]);
  assert.deepEqual([M.BUDGETS.pr.roles, M.BUDGETS.pr.seeds, M.BUDGETS.pr.persist], [M.ROLES, [null], true]);
  assert.ok(M.BUDGETS.deep.seeds.length >= 5 && new Set(M.BUDGETS.deep.seeds).size === M.BUDGETS.deep.seeds.length);
  const run = (...st) => ({ tests: st.map(([name, status]) => ({ name, status })) });
  assert.deepEqual(M.mergeSeedRuns([run(['a', 'pass'], ['b', 'pass']), run(['a', 'fail'], ['b', 'pass'])]).map((x) => x.status), ['fail', 'pass']);
  assert.deepEqual(M.mergeSeedRuns([run(['a', 'pass']), run(['a', 'skip'])]).map((x) => x.status), ['skip'], 'bỏ qua ở một seed ⇒ không PASS');
  assert.deepEqual(M.mergeSeedRuns([run(['a', 'pass'], ['b', 'pass']), run(['a', 'pass'])]).map((x) => x.status), ['pass', 'skip'], 'thiếu ca ở một seed ⇒ không PASS');
  assert.deepEqual(M.mergeSeedRuns([run(['STAB X-01 systematic: seed 1 ⇒ ok', 'pass']), run(['STAB X-01 systematic: seed 7 ⇒ ok', 'pass'])]).map((x) => [x.name, x.status]), [['STAB X-01 systematic: seed <seed> ⇒ ok', 'pass']], 'số seed trong tên ca không tách thành ca riêng');
});

const hasKeygen = !spawnSync('ssh-keygen', ['-?'], { encoding: 'utf8' }).error;
test('chữ ký ảnh chụp: không .sig ⇒ UNSIGNED; người ký chưa có khoá ⇒ NO_SIGNERS; đúng khoá ⇒ VERIFIED; sửa bằng chứng / khoá khác / namespace phát hành ⇒ BAD_SIGNATURE', { skip: hasKeygen ? false : 'không có ssh-keygen' }, async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'); const path = await import('node:path');
  const d = mkdtempSync(path.join(tmpdir(), 'stab-sig-'));
  try {
    const ev = path.join(d, 'ev.json'); const sig = `${ev}.sig`; const signers = path.join(d, 'signers');
    writeFileSync(ev, '{"a":1}\n'); writeFileSync(signers, '# chưa có khoá\n');
    const st = () => M.snapshotSignature({ evidenceFile: ev, sigFile: sig, signersFile: signers });
    assert.equal(st(), 'UNSIGNED');
    const key = (n) => { const k = path.join(d, n); spawnSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', '', '-f', k]); return k; };
    const good = key('good'); const other = key('other');
    const sign = (k, ns = M.SIG_NAMESPACE) => { rmSync(sig, { force: true }); spawnSync('ssh-keygen', ['-Y', 'sign', '-f', k, '-n', ns, ev]); };
    sign(good); assert.equal(st(), 'NO_SIGNERS');
    writeFileSync(signers, `${M.SIG_PRINCIPAL} namespaces="${M.SIG_NAMESPACE}" ${readFileSync(`${good}.pub`, 'utf8').trim()}\n`);
    assert.equal(st(), 'VERIFIED');
    writeFileSync(ev, '{"a":2}\n'); assert.equal(st(), 'BAD_SIGNATURE', 'sửa bằng chứng sau khi ký');
    writeFileSync(ev, '{"a":1}\n'); sign(other); assert.equal(st(), 'BAD_SIGNATURE', 'khoá không có trong danh sách');
    sign(good, 'opensilk-release'); assert.equal(st(), 'BAD_SIGNATURE', 'chữ ký namespace phát hành không dùng được cho ảnh chụp');
    const md = M.render(JSON.parse(readFileSync(new URL('../../../docs/trust/stability-properties.json', import.meta.url), 'utf8')), null, () => null, 'VERIFIED');
    assert.match(md, /Mức bằng chứng: \*\*LOCAL_SIGNED\*\*/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

// [2026-12-18 08:06 PM Johnny Chu - Chu Hoàng Anh] STAB L-160 — crash gốc Windows chưa chạy ca nào ⇒ chạy lại đúng một lần; mọi trường hợp khác giữ kết quả
test('stability-maturity: chạy lại một lần chỉ khi node chết khi khởi động (L-160)', () => {
  const run = (exit, run_status, tests = []) => ({ exit, run_status, tests });
  assert.equal(M.WIN_NATIVE_CRASH, 0xC0000409);
  assert.equal(M.nativeCrashRetry(run(3221226505, 'FAIL')), true, 'crash gốc, 0 ca ⇒ chạy lại');
  assert.equal(M.nativeCrashRetry(run(3221226505, 'FAIL'), true), false, 'đã chạy lại một lần ⇒ không chạy lần ba');
  assert.equal(M.nativeCrashRetry(run(3221226505, 'FAIL', [{ name: 'a', status: 'fail' }])), false, 'đã có ca chạy ⇒ kết quả thật, không chạy lại');
  assert.equal(M.nativeCrashRetry(run(1, 'FAIL')), false, 'mã thoát khác ⇒ không chạy lại');
  assert.equal(M.nativeCrashRetry(run(3221226505, 'PASS')), false);
});

// [2026-12-18 08:51 PM Johnny Chu - Chu Hoàng Anh] STAB Q-STAB A — ngân sách chủ duyệt phải nói ai, ngày, quyết định nào, nguồn; catalog thật có đủ bốn quyết định
test('approved_budget: thiếu ai duyệt / ngày / mã quyết định / nguồn ⇒ catalog sai; catalog thật ghi đủ Q-STAB-1…4', () => {
  const cat = JSON.parse(readFileSync(new URL('../../../docs/trust/stability-properties.json', import.meta.url), 'utf8'));
  const got = cat.properties.filter((p) => p.approved_budget).map((p) => [p.id, p.approved_budget.decision]);
  assert.deepEqual(got.sort(), [['BC-03', 'Q-STAB-4 A'], ['PS-01', 'Q-STAB-2 A'], ['PS-03', 'Q-STAB-3 A'], ['RS-01', 'Q-STAB-1 A']]);
  for (const p of cat.properties.filter((x) => x.approved_budget)) assert.ok((p.blocked || p.verifiers?.length) && !p.review, p.id + ': ngân sách duyệt không thay verifier, không phải review mức');
  const broken = structuredClone(cat);
  delete broken.properties.find((p) => p.id === 'RS-01').approved_budget.by;
  broken.properties.find((p) => p.id === 'PS-01').approved_budget.date = 'hôm nay';
  const bad = M.validateCatalog(broken).filter((x) => /approved_budget/.test(x));
  assert.deepEqual(bad.map((x) => x.split(':')[0]).sort(), ['PS-01', 'RS-01']);
});

// [2026-12-18 09:00 PM Johnny Chu - Chu Hoàng Anh] STAB RS-01 / PS-01 — --only nhận đúng mã thuộc tính, mã lạ thì dừng (không đoán)
test('--only: đọc danh sách mã; không có cờ ⇒ null; mã lạ hoặc rỗng ⇒ ném lỗi', () => {
  const cat = JSON.parse(readFileSync(new URL('../../../docs/trust/stability-properties.json', import.meta.url), 'utf8'));
  assert.equal(M.onlyIds(['node', 'x'], cat), null);
  assert.deepEqual(M.onlyIds(['--only=RS-01, PS-01'], cat), ['RS-01', 'PS-01']);
  assert.throws(() => M.onlyIds(['--only=RS-01,XX-09'], cat), /XX-09/);
  assert.throws(() => M.onlyIds(['--only='], cat), /rỗng/);
});

// [2026-12-18 09:24 PM Johnny Chu - Chu Hoàng Anh] STAB L-214 — skip: null vẫn chạy thân test nhưng báo SKIP ⇒ điều kiện bỏ qua của verifier tải không bao giờ là null / false
test('boQua: chỉ trả lý do (chuỗi) hoặc undefined — không bao giờ null / false (L-214)', async () => {
  const { boQua } = await import('./_stab-load.mjs');
  assert.equal(boQua(false), undefined);
  assert.equal(boQua(false, true, () => null), undefined, 'đúng linux-ref ⇒ chạy và báo đúng');
  assert.equal(boQua(false, true, () => 'không phải linux-ref'), 'không phải linux-ref');
  assert.equal(boQua('không có TEST_DATABASE_URL', true, () => null), 'không có TEST_DATABASE_URL');
  for (const f of ['stab-rs01-memory-budget', 'stab-ps01-latency-slo', 'stab-ps03-queue-drain']) {
    const src = readFileSync(new URL(`./${f}.test.mjs`, import.meta.url), 'utf8');
    assert.ok(!/skip: skip \|\| may|skip: null/.test(src) && /skip: boQua\(/.test(src), f + ' phải dùng boQua()');
  }
});
