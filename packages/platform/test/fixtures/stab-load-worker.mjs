// [2026-12-18 09:00 PM Johnny Chu - Chu Hoàng Anh] STAB RS-01 / PS-01 (Q-STAB-1 A, Q-STAB-2 A) — tiến trình con chạy tải trên module golden thật,
//   cùng lượt với test/inspect/do-moc.mjs (thêm Nhóm khách + đọc lại + đọc danh sách qua runAction), để heap / RSS / độ trễ không lẫn với bộ chạy test.
//   Đầu vào: biến môi trường STAB_LOAD (JSON) — { tenant, rounds, warmup, concurrency, heapPoints, seed, getEvery, listEvery, mutant }.
//     mutant: null | 'leak' (giữ một mảng 512 số (~4 KB heap) mỗi lượt, không bao giờ thả) | 'slow' (lượt bội của 10 chờ thêm 80 ms) | 'error' (một lượt ném lỗi) — đột biến cho ca âm.
//   DATABASE_URL / NODE_ENV / OTEL_SDK_DISABLED kế thừa từ tiến trình cha (đã gọi csdlMoi). Chạy với --expose-gc.
//   Đầu ra: MỘT dòng JSON cuối { n, errors, ms[], heap[] (MB, sau khi ép dọn rác, heapPoints điểm cách đều), heap0, heap1, rss0, rss1 }.
const cfg = JSON.parse(process.env.STAB_LOAD ?? '{}');
const { nguoi } = await import('../_csdl.mjs');
const { runAction } = await import('../../dist/core/actions.js');
const { db, pool } = await import('../../dist/db/client.js');
const nk = await import('../golden/nhom-khach.mjs');

const ai = nguoi(cfg.tenant, 1, 'documents:read', 'documents:write');
// [2026-12-18 10:38 PM Johnny Chu - Chu Hoàng Anh] PERF-PS01 — split: thời gian từng bước (tạo / đọc lại / danh sách) + số yêu cầu chờ pool lớn nhất (đo, không đổi tải)
const buocMs = { create: [], get: [], list: [] }; let poolChoMax = 0;
const doBuoc = async (ten, fn) => { const s = performance.now(); const r = await fn(); if (cfg.split) buocMs[ten].push(performance.now() - s); return r; };
const giu = []; // chỉ đột biến 'leak' ghi vào đây
let k = 0;
const luot = async () => {
  const i = ++k;
  if (cfg.mutant === 'error' && i === cfg.warmup + 7) throw new Error('đột biến: lượt hỏng');
  const a = (await doBuoc('create', () => runAction(nk.createNhomKhach, { code: `L${cfg.seed % 1000}X${i}`.slice(0, 20), name: `Nhóm ${i}`, discount: String(i % 100) }, { auth: ai, requestId: `r-ld-${i}`, idempotencyKey: `ld-${cfg.seed}-${String(i).padStart(7, '0')}` }))).data;
  if (i % cfg.getEvery === 0) await doBuoc('get', () => runAction(nk.getNhomKhach, { id: a.id }, { auth: ai, requestId: `r-ld-g${i}` }));
  if (i % cfg.listEvery === 0) await doBuoc('list', () => runAction(nk.nhomKhachList.list, {}, { auth: ai, requestId: `r-ld-l${i}` }));
  if (cfg.mutant === 'leak') giu.push(Array.from({ length: 512 }, (_, j) => i + j)); // trong heap V8 (Buffer nằm ngoài heapUsed, chỉ RSS thấy)
  if (cfg.mutant === 'slow' && i % 10 === 0) await new Promise((r) => setTimeout(r, 80));
};
const mb = (x) => x / 1048576;
const gc = () => { global.gc(); global.gc(); };

let errors = 0;
const ms = [];
const chay = async (n, doDo) => {
  let con = n;
  const luong = async () => {
    while (con > 0) {
      con--;
      const s = performance.now();
      try { await luot(); } catch { errors += doDo ? 1 : 0; }
      if (doDo) ms.push(performance.now() - s);
    }
  };
  await Promise.all(Array.from({ length: cfg.concurrency }, luong));
};

const theoDoi = cfg.split ? setInterval(() => { poolChoMax = Math.max(poolChoMax, pool.waitingCount); }, 5) : null;
await chay(cfg.warmup, false);
if (cfg.split) { for (const k of Object.keys(buocMs)) buocMs[k] = []; poolChoMax = 0; }
gc();
const heap0 = mb(process.memoryUsage().heapUsed); const rss0 = mb(process.memoryUsage().rss);
const heap = [];
const buoc = Math.ceil(cfg.rounds / cfg.heapPoints);
for (let da = 0; da < cfg.rounds; da += buoc) {
  await chay(Math.min(buoc, cfg.rounds - da), true);
  gc(); heap.push(mb(process.memoryUsage().heapUsed));
}
const heap1 = heap.at(-1); const rss1 = mb(process.memoryUsage().rss);
if (theoDoi) clearInterval(theoDoi);
await db.destroy();
console.log(JSON.stringify({ n: ms.length, errors, ms, heap, heap0, heap1, rss0, rss1, kept: giu.length, ...(cfg.split ? { buocMs, poolChoMax, poolMax: pool.options.max } : {}) }));
