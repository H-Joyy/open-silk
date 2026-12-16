// [2026-12-16 10:28 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 FP-01 (OpenSilk Property Stability, lane I) — dùng lại máy kiểm sổ lỗi tools/kiem-loi-da-gap.mjs (parse · check · learningStateOf),
//   không viết bộ kiểm thứ hai. Thuộc tính: "lỗi đã đóng có nguyên nhân, test hồi quy và bằng chứng chạy thật; mức phòng không vượt bằng chứng".
//   Phần A — sổ lỗi sinh từ seed (trạng thái · GỐC · P0–P4 · bằng chứng ở cột Cách phòng: không / tên test / máy kiểm --check / thiết kế loại bỏ; thỉnh thoảng mã trùng,
//     trạng thái lạ, GỐC lạ). Oracle viết tay theo luật đã ghi ở docs/LOI-DA-GAP.md: dòng nào phải bị báo lỗi, dòng "đã sửa" nào thành nợ "chưa có test".
//   Phần B — bản ghi tri thức + biên nhận chạy sinh từ seed (test found / missing / ambiguous; biên nhận PASS / FAIL / UNKNOWN, thiếu commit, dirty, stale, của lỗi khác).
//     Oracle: `verified` ⇔ có test, mọi test tra ra đúng một tệp, và mỗi tệp có biên nhận PASS sạch (commit, runId, không dirty, không stale) của CHÍNH lỗi đó.
//   Đột biến: (1) máy kiểm bỏ luật "P vượt bằng chứng" ⇒ dòng P2 không có tên test lọt; (2) trạng thái học nhận biên nhận dirty ⇒ "đã sửa" không có bằng chứng sạch thành verified.
//   Không cần CSDL. Chạy lại: STAB_SEED=<seed> node --test packages/platform/test/stab-fp01-failure-ledger.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

const T = await import(new URL('../../../tools/kiem-loi-da-gap.mjs', import.meta.url).href);
const SEED = Number(process.env.STAB_SEED ?? 20261216);
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const pick = (r, xs) => xs[int(r, 0, xs.length - 1)];

// ── Phần A: sổ lỗi ───────────────────────────────────────────────────────────
const HEAD = '## A. Lõi\n\n| Mã | Loại | Triệu chứng | Nguyên nhân | Đã làm | Cách phòng | Trạng thái |\n|---|---|---|---|---|---|---|\n';
const EVIDENCE = { 1: 'nhớ kỹ khi làm', 2: 'test `stab-x.test.mjs` ca 1', 3: '`node tools/kiem-dem.mjs --check`', 4: '**thiết kế loại bỏ**: kiểu không cho viết; `node tools/kiem-tien.mjs --check`' };
const STATUSES = ['mở', 'đường vòng', 'đã sửa', 'đã sửa', 'luật', '**đã sửa** (#12)', 'hoãn'];
function genLedger(r) {
  const rows = []; const n = int(r, 3, 9);
  for (let i = 0; i < n; i++) {
    const dup = i > 0 && r() < 0.08;
    const id = dup ? rows[int(r, 0, i - 1)].id : `L-${100 + i}`;
    const goc = r() < 0.08 ? 'ZZ' : pick(r, Object.keys(T.GOC));
    rows.push({ id, goc, p: int(r, 0, 4), ev: int(r, 1, 4), status: pick(r, STATUSES), dup });
  }
  return rows;
}
const toMd = (rows) => HEAD + rows.map((x) => `| ${x.id} | ${x.goc} · P${x.p} | thấy lỗi | vì thế | sửa | ${EVIDENCE[x.ev]} | ${x.status} |`).join('\n') + '\n';
/** Oracle viết tay: từ luật chữ của sổ, không gọi máy kiểm. */
function expectLedger(rows) {
  const bad = new Set(); const debt = new Set(); const seen = new Set();
  for (const x of rows) {
    if (seen.has(x.id)) bad.add(x.id); seen.add(x.id);
    const st = /^\**(mở|đường vòng|đã sửa|luật)(?!\p{L})/u.exec(x.status)?.[1] ?? null;
    if (!st) bad.add(x.id);
    if (!T.GOC[x.goc]) { bad.add(x.id); continue; }
    if (x.p > x.ev) bad.add(x.id);
    if (st === 'mở' && x.p > 0) bad.add(x.id);
    if (st === 'đường vòng' && x.p > 1) bad.add(x.id);
    if ((st === 'đã sửa' || st === 'luật') && x.p === 0) bad.add(x.id);
    if (st === 'đã sửa' && x.p < 2) debt.add(x.id);
  }
  return { bad, debt };
}
/** Máy kiểm thật (hoặc đột biến) ⇒ tập mã có lỗi + tập nợ. */
function actualLedger(rows, checker = T.check) {
  const res = checker(T.parse(toMd(rows)));
  return { bad: new Set(res.errors.map((e) => /^(L-\d+)/.exec(e)[1])), debt: new Set(res.fixedNoTest) };
}
/** Đột biến 1: cùng máy kiểm, bỏ luật "P vượt bằng chứng" (lọc lỗi đó ra). */
const checkNoEvidenceRule = (rows) => { const r = T.check(rows); return { ...r, errors: r.errors.filter((e) => !/vượt bằng chứng/.test(e)) }; };
const eqSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
function propertyLedger({ seed, cases, checker }) {
  const r = rng(seed); const seen = new Set();
  for (let i = 0; i < cases; i++) {
    const rows = genLedger(r); const want = expectLedger(rows); const got = actualLedger(rows, checker);
    for (const x of rows) { seen.add(x.p > x.ev ? 'over-evidence' : `P${x.p}`); if (x.dup) seen.add('duplicate'); if (x.goc === 'ZZ') seen.add('bad-goc'); if (x.status === 'hoãn') seen.add('bad-status'); }
    if (!eqSet(want.bad, got.bad) || !eqSet(want.debt, got.debt)) {
      const diff = [...new Set([...want.bad, ...got.bad])].filter((id) => want.bad.has(id) !== got.bad.has(id));
      return { counterexample: { seed, case: i, rows: rows.filter((x) => diff.includes(x.id) || want.debt.has(x.id) !== got.debt.has(x.id)), wantBad: [...want.bad], gotBad: [...got.bad], wantDebt: [...want.debt], gotDebt: [...got.debt], replay: `STAB_SEED=${seed}` }, variants: [...seen] };
    }
  }
  return { counterexample: null, variants: [...seen] };
}

// ── Phần B: trạng thái học từ biên nhận ─────────────────────────────────────
function genRecord(r, i) {
  const failureId = `open-silk:L-${200 + i}`;
  const testRefs = Array.from({ length: int(r, 0, 3) }, (_, j) => {
    const status = pick(r, ['found', 'found', 'found', 'missing', 'ambiguous']);
    return { name: `t${j}.test.mjs`, paths: status === 'found' ? [`packages/x/test/t${i}-${j}.test.mjs`] : status === 'ambiguous' ? ['a/t.test.mjs', 'b/t.test.mjs'] : [], status };
  });
  const receipts = [];
  for (const t of testRefs) {
    if (t.status !== 'found' || r() < 0.15) continue;
    receipts.push({ failureId: r() < 0.1 ? 'open-silk:L-999' : failureId, path: t.paths[0], result: pick(r, ['PASS', 'PASS', 'PASS', 'FAIL', 'UNKNOWN']),
      commit: r() < 0.1 ? null : 'c'.repeat(40), runId: r() < 0.05 ? null : `r${i}`, dirty: r() < 0.15, stale: r() < 0.15 });
  }
  const rec = { failureId, status: pick(r, ['đã sửa', 'đã sửa', 'luật', 'mở']), rootCauseStatus: 'hypothesis', testRefs, preventionTests: testRefs.map((t) => t.name), checkers: [], missingTests: [], controlProof: 'none' };
  return { rec, receipts };
}
const expectVerified = ({ rec, receipts }) => rec.testRefs.length > 0 && rec.testRefs.every((t) => t.status === 'found' &&
  receipts.some((x) => x.failureId === rec.failureId && x.path === t.paths[0] && x.result === 'PASS' && x.commit && x.runId && !x.dirty && !x.stale));
/** Đột biến 2: nhận biên nhận dirty / stale như sạch. */
const learnLoose = (rec, receipts) => T.learningStateOf(rec, receipts.map((x) => ({ ...x, dirty: false, stale: false })));
function propertyLearning({ seed, cases, learn = T.learningStateOf }) {
  const r = rng(seed ^ 0x5bd1e995); const seen = new Set();
  for (let i = 0; i < cases; i++) {
    const g = genRecord(r, i); const want = expectVerified(g); const got = learn(g.rec, g.receipts).state === 'verified';
    seen.add(want ? 'verified' : 'not-verified');
    for (const x of g.receipts) { if (x.dirty) seen.add('dirty'); if (x.stale) seen.add('stale'); if (x.result !== 'PASS') seen.add('not-pass'); if (x.failureId.endsWith('999')) seen.add('foreign'); }
    if (g.rec.testRefs.some((t) => t.status !== 'found')) seen.add('unresolved-test');
    if (want !== got) return { counterexample: { seed, case: i, rec: { failureId: g.rec.failureId, testRefs: g.rec.testRefs.map((t) => [t.status, t.paths[0]]) }, receipts: g.receipts, want, got, replay: `STAB_SEED=${seed}` }, variants: [...seen] };
  }
  return { counterexample: null, variants: [...seen] };
}

test('STAB FP-01 positive: "đã sửa · P2" có tên test ⇒ không lỗi; bỏ tên test ⇒ "vượt bằng chứng" + nợ; biên nhận PASS sạch ⇒ verified, dirty ⇒ không', () => {
  const ok = [{ id: 'L-1', goc: 'SO', p: 2, ev: 2, status: 'đã sửa' }];
  assert.deepEqual([...actualLedger(ok).bad], []);
  const thieu = [{ ...ok[0], ev: 1 }];
  assert.deepEqual([[...actualLedger(thieu).bad], [...actualLedger(thieu).debt]], [['L-1'], []]);
  assert.match(T.check(T.parse(toMd(thieu))).errors[0], /vượt bằng chứng \(P1\)/);
  const rec = { failureId: 'f', status: 'đã sửa', rootCauseStatus: 'hypothesis', testRefs: [{ name: 'a.test.mjs', paths: ['x/a.test.mjs'], status: 'found' }], preventionTests: ['a.test.mjs'], checkers: [], missingTests: [], controlProof: 'none' };
  const rc = { failureId: 'f', path: 'x/a.test.mjs', result: 'PASS', commit: 'c'.repeat(40), runId: 'r', dirty: false, stale: false };
  assert.equal(T.learningStateOf(rec, [rc]).state, 'verified');
  assert.equal(T.learningStateOf(rec, [{ ...rc, dirty: true }]).state, 'candidate');
});

test(`STAB FP-01 systematic: 150 sổ lỗi + 300 bản ghi tri thức sinh từ seed ${SEED} ⇒ lỗi khuôn, nợ "chưa có test" và trạng thái verified khớp oracle`, () => {
  const a = propertyLedger({ seed: SEED, cases: 150 });
  assert.equal(a.counterexample, null, `phản ví dụ (sổ): ${JSON.stringify(a.counterexample)}`);
  for (const v of ['P0', 'P1', 'P2', 'P3', 'P4', 'over-evidence', 'duplicate', 'bad-goc', 'bad-status']) assert.ok(a.variants.includes(v), `thiếu biến thể ${v}`);
  const b = propertyLearning({ seed: SEED, cases: 300 });
  assert.equal(b.counterexample, null, `phản ví dụ (học): ${JSON.stringify(b.counterexample)}`);
  for (const v of ['verified', 'not-verified', 'dirty', 'stale', 'not-pass', 'foreign', 'unresolved-test']) assert.ok(b.variants.includes(v), `thiếu biến thể ${v}`);
});

test('STAB FP-01 negative: đột biến bỏ luật "P vượt bằng chứng" ⇒ P cao không có bằng chứng lọt; đột biến nhận biên nhận dirty/stale ⇒ verified giả — đều bị bắt', () => {
  const a = propertyLedger({ seed: SEED, cases: 150, checker: checkNoEvidenceRule });
  assert.ok(a.counterexample, 'đột biến 1 phải bị bắt');
  assert.ok(a.counterexample.rows.some((x) => x.p > x.ev) && a.counterexample.wantBad.length > a.counterexample.gotBad.length, `phải bắt đúng lý do (P vượt bằng chứng lọt): ${JSON.stringify(a.counterexample)}`);
  const b = propertyLearning({ seed: SEED, cases: 300, learn: learnLoose });
  assert.ok(b.counterexample && b.counterexample.want === false && b.counterexample.got === true && b.counterexample.receipts.some((x) => x.dirty || x.stale), `phải bắt đúng lý do (biên nhận bẩn thành verified): ${JSON.stringify(b.counterexample)}`);
});
