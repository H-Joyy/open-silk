// [2026-12-18 10:44 PM Johnny Chu - Chu Hoàng Anh] PERF-PS01 — kế hoạch truy vấn thật của bước list golden trên đơn vị có N dòng sẵn (auto_explain, CSDL thử cách ly).
//   Chạy: TEST_DATABASE_URL=… node packages/platform/test/inspect/do-ps01-plan.mjs [N=10000]; kế hoạch nằm trong log máy chủ Postgres thử (docker logs).
import { readFileSync } from 'node:fs';
const { csdlMoi, nguoi } = await import('../_csdl.mjs');
const url = await csdlMoi('do_ps01_plan');
if (!url) { console.log('SKIP: không có TEST_DATABASE_URL'); process.exit(0); }
const pg = (await import('pg')).default;
const { donViTai } = await import('../_stab-load.mjs');
const db = new URL(url).pathname.slice(1);
const c = new pg.Client({ connectionString: url }); await c.connect();
await c.query(readFileSync(new URL('../golden/0001_golden.sql', import.meta.url), 'utf8'));
for (const s of ["session_preload_libraries = 'auto_explain'", 'auto_explain.log_min_duration = 0', 'auto_explain.log_analyze = on', 'auto_explain.log_buffers = on', 'auto_explain.log_nested_statements = on']) await c.query(`ALTER DATABASE ${db} SET ${s}`);
await c.end();
const N = Number(process.argv[2] ?? 10000);
const t = await donViTai(url, 'plan', N);
const { runAction } = await import('../../dist/core/actions.js');
const { db: kdb } = await import('../../dist/db/client.js');
const nk = await import('../golden/nhom-khach.mjs');
const ai = nguoi(t, 'plan', 'documents:read', 'documents:write');
await runAction(nk.nhomKhachList.list, {}, { auth: ai, requestId: 'r-plan-1' });
console.log(`xong: CSDL ${db}, đơn vị ${t}, ${N} dòng — đọc kế hoạch: docker logs --since 1m <container> | grep -A30 golden_nhom_khach`);
await kdb.destroy();
