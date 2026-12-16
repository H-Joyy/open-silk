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
  const i = broken.properties.findIndex((p) => !p.verifiers?.length && !p.blocked);
  broken.properties[i].blocked = { reason: 'x' };
  const j = broken.properties.findIndex((p) => p.verifiers?.length);
  broken.properties[j].blocked = b;
  const bad = M.validateCatalog(broken);
  assert.ok(bad.some((x) => /blocked cần/.test(x)) && bad.some((x) => /không khai blocked/.test(x)), bad.join('\n'));
});
