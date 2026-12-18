// [2026-12-18 10:38 PM Johnny Chu - Chu Hoàng Anh] PERF-PS01 — đo PHÂN RÃ độ trễ của hồ sơ PS-01 (Q-STAB-2 A) để biết tối ưu chỗ nào; không phải test, không chấm PASS / FAIL.
//   Mỗi cấu hình: một đơn vị mới (có hoặc không 10 000 dòng sẵn), fixtures/stab-load-worker.mjs với split ⇒ p50 / p95 / p99 cả lượt và p95 từng bước
//   (tạo / đọc lại / danh sách), số yêu cầu chờ pool lớn nhất (pool max). Cấu hình đầu là hồ sơ đã duyệt; các cấu hình sau đổi MỘT yếu tố.
//   Chạy (cần Postgres thử như pnpm test; số chỉ có nghĩa trên máy linux-ref — sh tools/stab-linux-ref.sh --script packages/platform/test/inspect/do-ps01.mjs):
//     TEST_DATABASE_URL=postgres://… node packages/platform/test/inspect/do-ps01.mjs
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { csdlMoi } from '../_csdl.mjs';
import { nganSach, donViTai, chayTai, phanVi } from '../_stab-load.mjs';

const B = nganSach('PS-01');
const url = await csdlMoi('oc_t_do_ps01');
if (!url) { console.error('cần TEST_DATABASE_URL'); process.exit(2); }
const c0 = new pg.Client({ connectionString: url }); await c0.connect();
try { await c0.query(readFileSync(new URL('../golden/0001_golden.sql', import.meta.url), 'utf8')); } finally { await c0.end(); }

const HO_SO = { rounds: B.rounds, concurrency: B.concurrency, seedRows: B.seed_rows, getEvery: 1, listEvery: 1 };
const CAU_HINH = [
  ['hồ sơ đã duyệt', {}],
  ['1 luồng', { concurrency: 1 }],
  ['2 luồng', { concurrency: 2 }],
  ['không đọc danh sách', { listEvery: 1e9 }],
  ['không đọc lại', { getEvery: 1e9 }],
  ['không có dòng sẵn', { seedRows: 0 }],
  // [2026-12-18 10:44 PM Johnny Chu - Chu Hoàng Anh] PERF-PS01 — ANALYZE ngay sau khi nạp dòng sẵn: tách phần chậm do thống kê bảng cũ (do-ps01-plan.mjs) khỏi phần chậm thật.
  ['hồ sơ đã duyệt + ANALYZE sau nạp', { analyze: true }],
  ['hồ sơ đã duyệt (lặp lại)', {}],
];
const f = (x) => (x == null ? '—' : x.toFixed(1).replace('.', ','));
console.log(`PS-01 phân rã · ${B.rounds} lượt · Node ${process.version} · ${process.platform} · máy ${process.env.STAB_MACHINE ?? 'không khai'}\n`);
console.log('| Cấu hình | p50 | p95 | p99 | p95 tạo | p95 đọc lại | p95 danh sách | chờ pool lớn nhất | lỗi |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const [i, [ten, doi]] of CAU_HINH.entries()) {
  const h = { ...HO_SO, ...doi };
  const tenant = await donViTai(url, `ps01d${i}`, h.seedRows);
  if (h.analyze) { const c = new pg.Client({ connectionString: url }); await c.connect(); try { await c.query('ANALYZE golden_nhom_khach'); } finally { await c.end(); } }
  const r = chayTai({ tenant, rounds: h.rounds, warmup: 100, concurrency: h.concurrency, heapPoints: 1, seed: 20261218 + i, getEvery: h.getEvery, listEvery: h.listEvery, mutant: null, split: true });
  const b = r.buocMs;
  console.log(`| ${ten} | ${f(phanVi(r.ms, 50))} | ${f(phanVi(r.ms, 95))} | ${f(phanVi(r.ms, 99))} | ${f(phanVi(b.create, 95))} | ${f(phanVi(b.get, 95))} | ${f(phanVi(b.list, 95))} | ${r.poolChoMax} / ${r.poolMax} | ${r.errors} |`);
}
console.log(`\nSLO đã duyệt: p95 ≤ ${B.p95_ms_max} ms, p99 ≤ ${B.p99_ms_max} ms (đơn vị bảng: ms).`);
