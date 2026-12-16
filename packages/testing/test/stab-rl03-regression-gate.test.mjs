// [2026-12-16 10:22 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 RL-03 (OpenSilk Property Stability, lane I) — "hồi quy đã biết không tái xuất hiện mà không bị bắt".
//   Dùng lại sổ bằng chứng (recordCommand) + compareRuns như el-so-sanh.test.mjs (UIU-AT-14), lượt THẬT của node --test. Chỉ test.
//   Thuộc tính: bộ N ca; tập ca hỏng ở lượt nền B và ở lượt ứng viên C sinh từ seed (gồm ca "đổi chỗ": số ca hỏng bằng nhau nhưng khác ca).
//   Oracle viết tay theo tập hợp: REGRESSION ⇔ C \ B ≠ ∅; new = C \ B, existing = C ∩ B, fixed = B \ C — đúng từng ca.
//   Đột biến: bộ so chỉ so SỐ ca hỏng (không so tên ca) ⇒ ca đổi chỗ lọt ⇒ thuộc tính phải bắt được.
//   Chạy lại: STAB_SEED=<seed> node --test packages/testing/test/stab-rl03-regression-gate.test.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { recordCommand, compareRuns } = await import('../dist/evidence/index.js');
const SEED = Number(process.env.STAB_SEED ?? 20261216);
const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const TMP = mkdtempSync(path.join(tmpdir(), 'stab-rl03-'));
after(() => rmSync(TMP, { recursive: true, force: true }));
const LEDGER = path.join(TMP, 'ledger');
const SUITE = path.join(TMP, 'app', 'tinh-gia.test.mjs');
const JUNIT = path.join(TMP, 'report', 'junit.xml');
mkdirSync(path.dirname(SUITE), { recursive: true }); mkdirSync(path.dirname(JUNIT), { recursive: true });
const N = 6;

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
/** Một lượt THẬT của cùng một lệnh: chỉ nội dung tệp test đổi (ca i hỏng nếu i ∈ failing). */
async function run(failing) {
  writeFileSync(SUITE, `import { test } from 'node:test';\nimport assert from 'node:assert/strict';\n${Array.from({ length: N }, (_, i) => `test('ca ${i}', () => { assert.equal(${failing.has(i) ? 1 : 0}, 0); });`).join('\n')}\n`);
  const r = await recordCommand({ argv: [process.execPath, '--test', '--test-reporter=spec', '--test-reporter-destination=stdout', '--test-reporter=junit', `--test-reporter-destination=${JUNIT}`, SUITE],
    root: LEDGER, cwd: REPO, repo: 'open-silk', kind: 'test', scope: { mode: 'full', name: 'stab-rl03' }, reportFile: JUNIT, toolVersion: 'stab', echo: false });
  return r.run_id;
}
const ids = (set) => [...set].map((i) => `tinh-gia.test.mjs › ca ${i}`).sort();
const countsOnly = (root, b, c) => { const x = compareRuns(root, b, c); return { ...x, status: x.reasons.length ? 'UNKNOWN' : x.new.length + x.existing.length > x.existing.length + x.fixed.length ? 'REGRESSION' : 'CLEAR' }; };

async function propertyRL03({ seed, cases, cmp = compareRuns }) {
  const r = rng(seed); const seen = new Set();
  for (let i = 0; i < cases; i++) {
    const B = new Set([...Array(N).keys()].filter(() => r() < 0.35));
    let C;
    const kind = ['same', 'fixOne', 'breakOne', 'swap', 'random'][i % 5]; seen.add(kind);
    if (kind === 'same') C = new Set(B);
    else if (kind === 'fixOne') { C = new Set(B); C.delete([...B][0]); }
    else if (kind === 'breakOne') { C = new Set(B); C.add([...Array(N).keys()].find((x) => !B.has(x)) ?? 0); }
    else if (kind === 'swap') { C = new Set(B); const out = [...B][0]; const inn = [...Array(N).keys()].find((x) => !B.has(x)); if (out !== undefined && inn !== undefined) { C.delete(out); C.add(inn); } }
    else C = new Set([...Array(N).keys()].filter(() => r() < 0.35));
    const b = await run(B); const c = await run(C);
    const got = cmp(LEDGER, b, c);
    const want = { status: [...C].some((x) => !B.has(x)) ? 'REGRESSION' : 'CLEAR', new: ids(new Set([...C].filter((x) => !B.has(x)))), existing: ids(new Set([...C].filter((x) => B.has(x)))), fixed: ids(new Set([...B].filter((x) => !C.has(x)))) };
    const same = got.status === want.status && JSON.stringify([...got.new].sort()) === JSON.stringify(want.new) && JSON.stringify([...got.existing].sort()) === JSON.stringify(want.existing) && JSON.stringify([...got.fixed].sort()) === JSON.stringify(want.fixed);
    if (!same) return { counterexample: { seed, case: i, kind, B: [...B], C: [...C], want, got: { status: got.status, new: got.new, existing: got.existing, fixed: got.fixed, reasons: got.reasons }, replay: `STAB_SEED=${seed}` }, variants: [...seen] };
  }
  return { counterexample: null, variants: [...seen] };
}

test('STAB RL-03 positive: lượt nền một ca hỏng, ứng viên hỏng thêm ca khác ⇒ REGRESSION, ca cũ là existing', async () => {
  const b = await run(new Set([0])); const c = await run(new Set([0, 3]));
  const x = compareRuns(LEDGER, b, c);
  assert.equal(x.status, 'REGRESSION', x.reasons.join('; '));
  assert.deepEqual([x.new, x.existing], [ids(new Set([3])), ids(new Set([0]))]);
});

test(`STAB RL-03 systematic: 15 cặp lượt thật (giữ nguyên / sửa một / hỏng thêm / đổi chỗ / ngẫu nhiên) sinh từ seed ${SEED} ⇒ đúng từng ca theo oracle tập hợp`, async () => {
  const res = await propertyRL03({ seed: SEED, cases: 15 });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  for (const v of ['same', 'fixOne', 'breakOne', 'swap', 'random']) assert.ok(res.variants.includes(v), `thiếu biến thể ${v}`);
});

test('STAB RL-03 negative: đột biến bộ so chỉ so số ca hỏng ⇒ ca đổi chỗ lọt, thuộc tính bắt được', async () => {
  const res = await propertyRL03({ seed: SEED, cases: 15, cmp: countsOnly });
  assert.ok(res.counterexample && res.counterexample.want.status === 'REGRESSION' && res.counterexample.got.status === 'CLEAR', `phải bắt đúng lý do (hồi quy lọt): ${JSON.stringify(res.counterexample)}`);
});
