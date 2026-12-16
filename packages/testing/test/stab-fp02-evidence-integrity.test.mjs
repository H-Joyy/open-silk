// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 09:24 PM Johnny Chu - Chu Hoàng Anh] STAB-P1 FP-02 (OpenSilk Property Stability, lane I) — "bằng chứng thiếu / hỏng / bị sửa không được nhận là PASS".
//   Dùng lại sổ bằng chứng thật (recordCommand + verifyRun của @bizcity/testing/evidence), không viết bộ kiểm thứ hai.
//   Ba vai của verifier (docs/trust/stability-properties.json):
//     positive   — một lượt thật, không đụng gì ⇒ được nhận (không chặn nhầm);
//     systematic — N phép sửa sinh từ seed (lật byte, thêm byte, xoá artifact, sửa manifest, hỏng JSON, xoá manifest, artifact thoát thư mục) ⇒ không phép nào được nhận;
//     negative   — đột biến bộ kiểm (bỏ kiểm băm artifact) ⇒ thuộc tính PHẢI tìm ra phản ví dụ, kèm seed để chạy lại.
//   Phép thử của thuộc tính là oracle độc lập: "nhận là PASS" = verifyRun ok + đủ (complete) + manifest PASS — đúng điều kiện bên dùng sổ cần, không đọc mã bộ kiểm.
//   Chạy lại một phản ví dụ: STAB_SEED=<seed> STAB_CASES=<n> node --test packages/testing/test/stab-fp02-evidence-integrity.test.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { recordCommand, verifyRun } from '../dist/evidence/index.js';

const TMP = mkdtempSync(path.join(tmpdir(), 'stab-fp02-'));
after(() => rmSync(TMP, { recursive: true, force: true }));
const SEED = Number(process.env.STAB_SEED ?? 20261216);
const CASES = Number(process.env.STAB_CASES ?? 140);

/** PRNG có seed (mulberry32) — tất định, đủ cho chọn phép sửa; không phải mật mã. */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, xs) => xs[Math.floor(r() * xs.length)];

/** Một lượt THẬT trong sổ tạm: node --test trên tệp đạt, có JUnit (artifact) + output.log. */
async function baseRun() {
  const root = path.join(TMP, 'base');
  const file = path.join(TMP, 'pass.test.mjs');
  writeFileSync(file, "import { test } from 'node:test';\ntest('một', () => {});\ntest('hai', () => {});\n");
  const junit = path.join(TMP, 'junit.xml');
  const r = await recordCommand({
    argv: [process.execPath, '--test', '--test-reporter=spec', '--test-reporter-destination=stdout', '--test-reporter=junit', `--test-reporter-destination=${junit}`, file],
    root, repo: 'open-silk', kind: 'test', scope: { mode: 'full', name: 'stab-fp02' }, reportFile: junit, toolVersion: '0.0.0-test', echo: false,
  });
  return { root, id: r.run_id, status: r.status };
}

/** Oracle độc lập của FP-02: bên dùng sổ chỉ được nhận lượt là PASS khi cả ba điều kiện đúng. */
function acceptedAsPass(verify, root, id) {
  const v = verify(root, id);
  if (!v.ok || !v.complete) return false;
  try { return JSON.parse(readFileSync(path.join(root, 'runs', id, 'manifest.json'), 'utf8')).status === 'PASS'; } catch { return false; }
}

/** Các phép sửa (mỗi phép một cách làm hỏng / giả bằng chứng mà bên ngoài có thể làm). `r` = PRNG để chọn byte / trường. */
const TAMPERS = {
  flipArtifactByte(dir, r) { const f = artifactFile(dir, r); const b = readFileSync(f); const i = Math.floor(r() * b.length); b[i] = b[i] ^ (1 + Math.floor(r() * 254)); writeFileSync(f, b); },
  appendArtifact(dir, r) { appendFileSync(artifactFile(dir, r), pick(r, ['x', '\n', 'ok 3 - giả\n'])); },
  truncateArtifact(dir, r) { const f = artifactFile(dir, r); writeFileSync(f, readFileSync(f).subarray(0, Math.floor(r() * 4))); },
  deleteArtifact(dir, r) { unlinkSync(artifactFile(dir, r)); },
  editManifestCounts(dir, r) { editManifest(dir, (m) => { m.counts.passed += 1 + Math.floor(r() * 3); m.counts.total = m.counts.passed + m.counts.failed + m.counts.skipped + m.counts.todo + m.counts.cancelled; }); },
  editManifestCommit(dir) { editManifest(dir, (m) => { m.source.commit = '0'.repeat(40); }); },
  editManifestArtifactHash(dir, r) { editManifest(dir, (m) => { const a = pick(r, m.artifacts); a.sha256 = `sha256:${'f'.repeat(64)}`; }); },
  escapeArtifactPath(dir, r) { editManifest(dir, (m) => { pick(r, m.artifacts).path = '../../../outside.txt'; }); },
  breakManifestJson(dir) { writeFileSync(path.join(dir, 'manifest.json'), '{"status":"PASS"'); },
  removeManifest(dir) { unlinkSync(path.join(dir, 'manifest.json')); },
};
function artifactFile(dir, r) {
  const files = readdirSync(path.join(dir, 'artifacts')).sort();
  return path.join(dir, 'artifacts', pick(r, files));
}
function editManifest(dir, fn) { const f = path.join(dir, 'manifest.json'); const m = JSON.parse(readFileSync(f, 'utf8')); fn(m); writeFileSync(f, `${JSON.stringify(m, null, 2)}\n`); }

/**
 * Thuộc tính FP-02 trên `verify`: với CASES phép sửa sinh từ SEED, không lượt nào bị sửa được nhận là PASS.
 * Trả phản ví dụ đầu tiên { case, op, seed, problems } hoặc null; `variants` = các phép đã chạy (để đối chiếu độ phủ).
 */
async function propertyFP02(verify, base, seed = SEED, cases = CASES) {
  const r = rng(seed); const variants = new Set();
  const ops = Object.keys(TAMPERS);
  for (let i = 0; i < cases; i++) {
    const op = ops[i % ops.length] ?? pick(r, ops); // vòng đủ mọi phép trước, rồi PRNG chọn byte / trường
    variants.add(op);
    const root = path.join(TMP, `c-${seed}-${i}`);
    cpSync(base.root, root, { recursive: true });
    TAMPERS[op](path.join(root, 'runs', base.id), r);
    const ok = acceptedAsPass(verify, root, base.id);
    rmSync(root, { recursive: true, force: true });
    if (ok) return { counterexample: { case: i, op, seed, replay: `STAB_SEED=${seed} STAB_CASES=${i + 1}` }, variants: [...variants] };
  }
  return { counterexample: null, variants: [...variants] };
}

let BASE;
test('STAB FP-02 positive: lượt thật không bị sửa ⇒ được nhận là PASS (bộ kiểm không chặn nhầm)', async () => {
  BASE = await baseRun();
  assert.equal(BASE.status, 'PASS');
  assert.equal(acceptedAsPass(verifyRun, BASE.root, BASE.id), true);
});

test(`STAB FP-02 systematic: ${CASES} phép sửa sinh từ seed ${SEED} ⇒ không phép nào được nhận là PASS, đủ ${Object.keys(TAMPERS).length} loại phép sửa`, async () => {
  const res = await propertyFP02(verifyRun, BASE);
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  assert.deepEqual(res.variants.sort(), Object.keys(TAMPERS).sort(), 'thiếu biến thể bắt buộc');
});

test('STAB FP-02 negative: đột biến bỏ kiểm băm artifact ⇒ thuộc tính tìm ra phản ví dụ có seed chạy lại được', async () => {
  // Đột biến chỉ trong test: bộ kiểm "quên" lỗi băm / cỡ artifact. Không sửa mã thật.
  const mutant = (root, id) => { const v = verifyRun(root, id); const problems = v.problems.filter((p) => p.code !== 'ARTIFACT_TAMPERED'); return { ok: !problems.some((p) => p.level === 'error'), complete: !problems.some((p) => p.level === 'unavailable'), problems }; };
  // bản gốc qua trên cùng kịch bản (đối chứng), đột biến thì không
  assert.equal(acceptedAsPass(mutant, BASE.root, BASE.id), true, 'đột biến vẫn phải nhận lượt sạch — nếu không, phép đo đột biến vô nghĩa');
  const res = await propertyFP02(mutant, BASE);
  assert.ok(res.counterexample, 'đột biến lọt qua thuộc tính — oracle không đủ nhạy');
  assert.match(res.counterexample.op, /Artifact/);
  // chạy lại đúng phản ví dụ bằng seed + số ca ⇒ ra cùng phép sửa (replay tất định)
  const again = await propertyFP02(mutant, BASE, res.counterexample.seed, res.counterexample.case + 1);
  assert.deepEqual(again.counterexample?.op, res.counterexample.op);
});

test('STAB FP-02 known-limit: sửa manifest RỒI ghi lại băm ở chỉ mục ⇒ sổ cục bộ KHÔNG phát hiện (sổ không ký) — giới hạn đã khai trong catalog', async () => {
  // Không phải lỗi: sổ cục bộ chống sửa ngây thơ / hỏng đĩa, không chống người ghi lại cả chỉ mục. Khi sổ có chữ ký, ca này phải đổi thành "bị chặn" + sửa catalog FP-02.
  const root = path.join(TMP, 'forge'); cpSync(BASE.root, root, { recursive: true });
  const dir = path.join(root, 'runs', BASE.id);
  editManifest(dir, (m) => { m.source.commit = 'a'.repeat(40); });
  const { createHash } = await import('node:crypto');
  const text = readFileSync(path.join(dir, 'manifest.json'), 'utf8');
  const hist = path.join(root, 'history.jsonl');
  const lines = readFileSync(hist, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).map((e) => (e.run_id === BASE.id ? { ...e, manifest_sha256: `sha256:${createHash('sha256').update(text).digest('hex')}` } : e));
  writeFileSync(hist, lines.map((e) => JSON.stringify(e)).join('\n') + '\n');
  assert.equal(acceptedAsPass(verifyRun, root, BASE.id), true);
});
