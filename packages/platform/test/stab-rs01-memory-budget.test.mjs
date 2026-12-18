// [2026-12-18 09:00 PM Johnny Chu - Chu Hoàng Anh] STAB RS-01 (Q-STAB-1 A, chủ duyệt 2026-12-18) — heap / RSS trong ngân sách đã duyệt dưới tải xác định.
//   Tải: lượt module golden của inspect/do-moc.mjs (thêm Nhóm khách + đọc lại + danh sách) trong tiến trình con riêng (fixtures/stab-load-worker.mjs, --expose-gc).
//   Ngân sách đọc từ approved_budget của RS-01 trong docs/trust/stability-properties.json — verifier không tự đặt số.
//   Oracle viết tay (_stab-load.mjs viPhamBoNho): heap sau ép dọn rác cuối − đầu ≤ heap_growth_mb_max; độ dốc heap (bình phương tối thiểu, heap_points điểm) ≤ heap_slope_mb_per_1000_max;
//   RSS cuối − đầu ≤ rss_growth_mb_max. positive / systematic chỉ tính trên máy linux-ref (ngoài linux-ref ⇒ bỏ qua ⇒ BLOCKED, không PASS).
//   Đột biến (negative): worker giữ ~4 KB mỗi lượt không thả ⇒ oracle phải bắt (chạy trên mọi máy: bắt được rò là tính chất của oracle, không của máy).
//   Chạy lại: STAB_SEED=<seed> node --test packages/platform/test/stab-rs01-memory-budget.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { csdlMoi, skip } from './_csdl.mjs';
import { nganSach, laLinuxRef, donViTai, chayTai, viPhamBoNho, rng } from './_stab-load.mjs';

const SEED = Number(process.env.STAB_SEED ?? 20261218);
const B = nganSach('RS-01');
const url = await csdlMoi('oc_t_stab_rs01');
if (url) { const pg = (await import('pg')).default; const c = new pg.Client({ connectionString: url }); await c.connect(); try { await c.query(readFileSync(new URL('./golden/0001_golden.sql', import.meta.url), 'utf8')); } finally { await c.end(); } }
const may = laLinuxRef();
const base = { warmup: B.warmup, concurrency: 1, heapPoints: B.heap_points, getEvery: 1, listEvery: 1, mutant: null };

test('STAB RS-01 positive: hồ sơ tải đã duyệt (tuần tự, đủ số lượt) nằm trong ngân sách heap / RSS', { skip: skip || may }, async (t) => {
  const r = chayTai({ ...base, tenant: await donViTai(url, `rs01p${SEED % 1000}`), rounds: B.rounds, seed: SEED });
  t.diagnostic(`lượt ${r.n} · heap ${r.heap0.toFixed(2)}→${r.heap1.toFixed(2)} MB · RSS ${r.rss0.toFixed(0)}→${r.rss1.toFixed(0)} MB · lỗi ${r.errors}`);
  assert.equal(r.n, B.rounds); assert.equal(r.errors, 0, 'lượt hỏng ⇒ tải không đúng hồ sơ');
  assert.deepEqual(viPhamBoNho(r, B, B.rounds), []);
});

test(`STAB RS-01 systematic: 3 biến thể tải sinh từ seed ${SEED} (song song 1–4, tỉ lệ đọc / danh sách) giữ ngân sách heap / RSS`, { skip: skip || may }, async (t) => {
  const r0 = rng(SEED); const n = Math.round(B.rounds * 0.3);
  for (let i = 0; i < 3; i++) {
    const v = { concurrency: 1 + Math.floor(r0() * 4), getEvery: 1 + Math.floor(r0() * 3), listEvery: 1 + Math.floor(r0() * 5) };
    const r = chayTai({ ...base, ...v, tenant: await donViTai(url, `rs01s${SEED % 1000}${i}`), rounds: n, seed: SEED + i });
    t.diagnostic(`biến thể ${JSON.stringify(v)} · heap ${r.heap0.toFixed(2)}→${r.heap1.toFixed(2)} MB · RSS ${r.rss0.toFixed(0)}→${r.rss1.toFixed(0)} MB`);
    assert.equal(r.errors, 0);
    assert.deepEqual(viPhamBoNho(r, B, n), [], `biến thể ${JSON.stringify(v)}`);
  }
});

test('STAB RS-01 negative: đột biến giữ ~4 KB mỗi lượt bị oracle bắt (heap tăng và độ dốc vượt ngân sách)', { skip }, async () => {
  const n = 2000;
  const r = chayTai({ ...base, tenant: await donViTai(url, `rs01n${SEED % 1000}`), rounds: n, warmup: 50, seed: SEED, mutant: 'leak' });
  assert.equal(r.kept, n + 50, 'đột biến phải thật sự giữ dữ liệu');
  const v = viPhamBoNho(r, B, n);
  assert.ok(v.some((x) => x.startsWith('heap tăng')) && v.some((x) => x.startsWith('độ dốc heap')), `oracle phải bắt rò: ${v.join('; ') || 'không bắt'}`);
});
