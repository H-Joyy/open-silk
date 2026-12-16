// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 12:27 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-06b — sổ bằng chứng đọc JUnit CHUẨN (vitest — open-cake, open-kiot, open-ketoan đều dùng):
//   lượt cake 221/221 đạt từng bị ghi UNKNOWN vì bộ đọc chỉ hiểu chú thích đếm của node:test. Nay: đếm từng <testcase>, đối chiếu tổng ở thẻ gốc
//   (lệch / cụt / thiếu tổng ⇒ vẫn UNKNOWN); runner ghi "vitest"; compare nhận ra ca mới hỏng theo tệp ở classname. Báo cáo theo đúng khuôn vitest 2.1 viết ra.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { failedCases, junitRunner, parseJunit } from '../dist/evidence/index.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..', '..', '..');
const BIN = path.join(HERE, '..', 'bin', 'bizcity-evidence.mjs');
const TMP = mkdtempSync(path.join(tmpdir(), 'el-junit-'));
after(() => rmSync(TMP, { recursive: true, force: true }));
const LEDGER = path.join(TMP, 'ledger');
const JUNIT = path.join(TMP, 'report', 'junit.xml');
const SPEC = path.join(TMP, 'cases.json');
const FAKE = path.join(TMP, 'fake-vitest.mjs');
mkdirSync(path.dirname(JUNIT), { recursive: true });

/** Báo cáo khuôn vitest: một testsuite mỗi tệp, classname = đường tệp, tên "khối > ca"; `rootTests` cho phép làm lệch tổng. */
function vitestXml(cases, { rootTests } = {}) {
  const files = [...new Set(cases.map((c) => c.file))];
  const failures = cases.filter((c) => c.state === 'fail').length;
  const body = (c) => (c.state === 'fail' ? `\n            <failure message="expected 1 to be 2" type="AssertionError">AssertionError: expected 1 to be 2</failure>\n` : c.state === 'skip' ? '\n            <skipped/>\n' : '\n');
  const suites = files.map((f) => {
    const own = cases.filter((c) => c.file === f);
    return `    <testsuite name="${f}" timestamp="2026-12-16T05:26:33.389Z" hostname="h" tests="${own.length}" failures="${own.filter((c) => c.state === 'fail').length}" errors="0" skipped="${own.filter((c) => c.state === 'skip').length}" time="0.1">\n${own.map((c) => `        <testcase classname="${f}" name="${c.name.replace(/>/g, '&gt;')}" time="0.004">${body(c)}        </testcase>`).join('\n')}\n    </testsuite>`;
  });
  return `<?xml version="1.0" encoding="UTF-8" ?>\n<testsuites name="vitest tests" tests="${rootTests ?? cases.length}" failures="${failures}" errors="0" time="0.5">\n${suites.join('\n')}\n</testsuites>\n`;
}
writeFileSync(FAKE, `import { readFileSync, writeFileSync } from 'node:fs';
const { cases, xml } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
writeFileSync(process.argv[3], xml);
console.log(' Tests  ' + cases.length);
process.exit(cases.some((c) => c.state === 'fail') ? 1 : 0);
`);

function ev(args) {
  const r = spawnSync(process.execPath, [BIN, ...args], { cwd: REPO, env: { ...process.env, BIZCITY_EVIDENCE_DIR: LEDGER }, encoding: 'utf8', timeout: 120_000 });
  const id = /bằng chứng: (\d{8}T\d{9}Z-[0-9a-f]{16}) /.exec(r.stderr)?.[1];
  const mf = id ? path.join(LEDGER, 'runs', id, 'manifest.json') : null;
  return { code: r.status, out: r.stdout, err: r.stderr, id, manifest: mf && existsSync(mf) ? JSON.parse(readFileSync(mf, 'utf8')) : null };
}
/** Một lượt của cùng một lệnh: "vitest" giả ghi báo cáo theo danh sách ca. */
function runCases(cases, opts) {
  writeFileSync(SPEC, JSON.stringify({ cases, xml: vitestXml(cases, opts) }));
  return ev(['run', '--kind', 'test', '--report-file', JUNIT, '--', process.execPath, FAKE, SPEC, JUNIT]);
}
const A = 'apps/api/test/don-hang.test.ts'; const B = 'packages/care-kernel/test/kernel.test.ts';
const GREEN = [{ file: A, name: 'đơn > tạo đơn', state: 'pass' }, { file: A, name: 'đơn > huỷ đơn', state: 'pass' }, { file: B, name: 'nhắc chăm sóc', state: 'skip' }];

test('UIU-06b: standard (vitest) JUnit is counted case by case and cross-checked with its root totals', () => {
  assert.deepEqual(parseJunit(vitestXml(GREEN)), { level: 'case', total: 3, passed: 2, failed: 0, skipped: 1, todo: 0, cancelled: 0 });
  const red = [...GREEN, { file: B, name: 'tính hạn', state: 'fail' }];
  assert.equal(parseJunit(vitestXml(red)).failed, 1);
  assert.equal(parseJunit(vitestXml(GREEN, { rootTests: 4 })), null, 'root total ≠ cases');
  assert.equal(parseJunit(vitestXml(red).replace('failures="1" errors="0" time="0.5"', 'failures="0" errors="0" time="0.5"')), null, 'a failure the root does not declare');
  assert.equal(parseJunit(vitestXml(GREEN).replace(/<\/testsuites>\n$/, '')), null, 'truncated');
  assert.equal(parseJunit(vitestXml(GREEN).replace(' tests="3"', '')), null, 'no root total');
  const err = vitestXml(GREEN).replace('time="0.004">\n        </testcase>', 'time="0.004"><error message="hook">x</error></testcase>').replace('failures="0" errors="0" time="0.5"', 'failures="0" errors="1" time="0.5"');
  assert.equal(parseJunit(err).failed, 1);
  assert.deepEqual(failedCases(err), ['don-hang.test.ts › apps/api/test/don-hang.test.ts › đơn > tạo đơn']);
  // node:test giữ nguyên đường cũ (chú thích đếm)
  const node = '<?xml version="1.0" encoding="utf-8"?>\n<testsuites>\n\t<testcase name="a" time="0.1" classname="test" file="/x/a.test.mjs"/>\n\t<!-- tests 1 -->\n\t<!-- suites 0 -->\n\t<!-- pass 1 -->\n\t<!-- fail 0 -->\n\t<!-- cancelled 0 -->\n\t<!-- skipped 0 -->\n\t<!-- todo 0 -->\n\t<!-- duration_ms 1 -->\n</testsuites>\n';
  assert.equal(parseJunit(node).total, 1);
  assert.deepEqual([junitRunner(node), junitRunner(vitestXml(GREEN)), junitRunner(vitestXml(GREEN).replace('name="vitest tests" ', ''))], ['node:test', 'vitest', 'junit']);
});

let baseline;
test('UIU-06b: a vitest run is PASS with its counts and runner; a mismatched report stays UNKNOWN', () => {
  const r = runCases(GREEN);
  assert.equal(r.manifest.status, 'PASS', r.err);
  assert.equal(r.manifest.runner, 'vitest');
  assert.deepEqual(r.manifest.counts, { level: 'case', total: 3, passed: 2, failed: 0, skipped: 1, todo: 0, cancelled: 0 });
  assert.ok(r.manifest.artifacts.some((a) => a.path.endsWith('junit.xml')));
  const bad = runCases(GREEN, { rootTests: 9 });
  assert.equal(bad.manifest.status, 'UNKNOWN'); assert.equal(bad.manifest.reason.code, 'REPORT_UNREADABLE');
  const debt = runCases([...GREEN, { file: B, name: 'tính hạn', state: 'fail' }]);
  assert.equal(debt.manifest.status, 'FAIL'); assert.equal(debt.manifest.reason.code, 'TESTS_FAILED');
  baseline = debt.id;
});

test('UIU-06b: compare on vitest runs names the new failure by file and keeps the old one listed', () => {
  const cand = runCases([...GREEN.map((c) => (c.name === 'đơn > huỷ đơn' ? { ...c, state: 'fail' } : c)), { file: B, name: 'tính hạn', state: 'fail' }]);
  const r = ev(['compare', baseline, cand.id, '--json']);
  const c = JSON.parse(r.out);
  assert.equal(r.code, 1); assert.equal(c.status, 'REGRESSION');
  assert.deepEqual(c.new, ['don-hang.test.ts › apps/api/test/don-hang.test.ts › đơn > huỷ đơn']);
  assert.deepEqual(c.existing, ['kernel.test.ts › packages/care-kernel/test/kernel.test.ts › tính hạn']);
});
