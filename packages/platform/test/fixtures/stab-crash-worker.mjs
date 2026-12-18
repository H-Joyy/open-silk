// [2026-12-16 10:05 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 DI-01 / RC-02 (lane I) — tiến trình con bị giết thật (SIGKILL) cho stab-crash-durability.test.mjs. Chỉ dùng trong test.
//   STAB_MODE=emit     phát STAB_N sự kiện, mỗi sự kiện một giao dịch; in "ACK <i>" SAU commit (đột biến STAB_MUTANT=1: in TRƯỚC commit rồi nghỉ trong giao dịch).
//   STAB_MODE=dispatch giao sự kiện cho subscriber 'stab.rc02' lặp tới khi bị giết; handler ghi hiệu ứng qua ctx.tx rồi nghỉ (đột biến: ghi qua kết nối tự commit).
//   STAB_MODE=dispatch-rs03 (RS-03) giao cho 'stab.rs03': sự kiện độc (data.poison) ném lỗi; còn lại ghi hiệu ứng qua ctx.tx. Đột biến STAB_MUTANT=1: đánh dấu "đã nhận"
//     bằng kết nối tự commit trước khi làm, gặp dấu của tiến trình khác thì từ chối ⇒ bản bị giết để lại dấu không bao giờ gỡ.
//   [2026-12-16 10:38 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 RS-03 — thêm chế độ dispatch-rs03.
//   STAB_MODE=dispatch-ps03 (PS-03) giao cho 'stab.ps03', đột biến STAB_FAIL_FIRST / STAB_WORK_MS — [2026-12-18 09:14 PM Johnny Chu - Chu Hoàng Anh] STAB PS-03.
//   Lịch nghỉ sinh từ STAB_SEED. In "READY" khi sẵn sàng.
const { emitEvent, defineSubscriber, registerSubscribers, dispatchOnce } = await import('../../dist/core/events.js');
const { db } = await import('../../dist/db/client.js');
const { sql } = await import('kysely');

const mode = process.env.STAB_MODE; const tenantId = process.env.STAB_TENANT; const mutant = process.env.STAB_MUTANT === '1';
let a = Number(process.env.STAB_SEED ?? 1) >>> 0;
const r = () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const out = (line) => process.stdout.write(`${line}\n`);

if (mode === 'emit') {
  const tag = process.env.STAB_TAG; const n = Number(process.env.STAB_N ?? 100);
  out('READY');
  for (let i = 0; i < n; i++) {
    await db.transaction().execute(async (trx) => {
      await emitEvent(trx, { tenantId, type: 'stab.di01.da-tao', subject: `stab.crash:${tag}:${i}`, source: 'stab', data: { tag, i }, actor: { kind: 'system', id: 'stab' } });
      // [2026-12-16 11:11 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 lát 4 — DEEP seed 99: cửa sổ ACK-trước-commit 4–15 ms quá hẹp, 12 lần giết đều trượt
      //   (≈25%/lần). Giữ giao dịch mở 40–80 ms sau ACK ⇒ cửa sổ chiếm phần lớn vòng lặp; đột biến vẫn đúng bản chất (ACK rồi mới commit).
      if (mutant) { out(`ACK ${i}`); await sleep(40 + Math.floor(r() * 40)); }
    });
    if (!mutant) out(`ACK ${i}`);
    await sleep(Math.floor(r() * 6));
  }
  out('DONE');
  await db.destroy();
} else if (mode === 'dispatch') {
  registerSubscribers([defineSubscriber({
    id: 'stab.rc02', module: 'stab', on: ['stab.rc02.da-tao'], retry: { maxAttempts: 20, baseDelayMs: 0, maxDelayMs: 0 },
    async handle(ctx, e) {
      await sql`INSERT INTO stab_crash_effects (event_id, pid) VALUES (${e.id}::uuid, ${process.pid})`.execute(mutant ? db : ctx.tx);
      // [2026-12-17 10:02 AM Johnny Chu - Chu Hoàng Anh] STAB-P2 RC-02 (L-212) — đột biến báo hiệu ứng đã tự commit: ca âm giết đúng lúc giao dịch giao việc còn mở
      if (mutant) out(`EFFECT ${e.id}`);
      await sleep(5 + Math.floor(r() * 30));
    },
  })]);
  out('READY');
  for (;;) {
    const res = await dispatchOnce({ tenantId, consumers: ['stab.rc02'], limit: 5 });
    if (res.done + res.failed + res.dead === 0) await sleep(20);
  }
} else if (mode === 'dispatch-ps03') {
  // [2026-12-18 09:14 PM Johnny Chu - Chu Hoàng Anh] STAB PS-03 (Q-STAB-3 A) — giao cho 'stab.ps03' tới khi bị giết; hiệu ứng qua ctx.tx, việc dài STAB_WORK_MS (mặc định 5–35 ms).
  //   Đột biến STAB_FAIL_FIRST=<tỉ lệ>: lần đầu của tỉ lệ đó sự kiện ném lỗi (dấu ghi qua kết nối tự commit) ⇒ thử lại; STAB_WORK_MS lớn ⇒ xả chậm.
  const failFirst = Number(process.env.STAB_FAIL_FIRST ?? 0); const work = process.env.STAB_WORK_MS ? Number(process.env.STAB_WORK_MS) : null;
  registerSubscribers([defineSubscriber({
    id: 'stab.ps03', module: 'stab', on: ['stab.ps03.da-tao'], retry: { maxAttempts: 3, baseDelayMs: 0, maxDelayMs: 0 },
    async handle(ctx, e) {
      if (failFirst && ((e.data?.i ?? 0) * 2654435761 % 1000) / 1000 < failFirst) {
        const first = (await sql`INSERT INTO stab_ps03_fails (event_id) VALUES (${e.id}::uuid) ON CONFLICT DO NOTHING RETURNING event_id`.execute(db)).rows.length;
        if (first) throw new Error('stab-ps03 đột biến: lần đầu hỏng');
      }
      await sql`INSERT INTO stab_ps03_effects (event_id) VALUES (${e.id}::uuid)`.execute(ctx.tx);
      await sleep(work ?? 5 + Math.floor(r() * 30));
    },
  })]);
  out('READY');
  for (;;) {
    const res = await dispatchOnce({ tenantId, consumers: ['stab.ps03'], limit: 5 });
    if (res.done + res.failed + res.dead === 0) await sleep(20);
  }
} else if (mode === 'dispatch-rs03') {
  registerSubscribers([defineSubscriber({
    id: 'stab.rs03', module: 'stab', on: ['stab.rs03.da-tao'], retry: { maxAttempts: 3, baseDelayMs: 0, maxDelayMs: 0 },
    async handle(ctx, e) {
      if (e.data?.poison) throw new Error('stab-rs03 sự kiện độc');
      if (mutant) {
        await sql`INSERT INTO stab_rs03_claims (event_id, pid) VALUES (${e.id}::uuid, ${process.pid}) ON CONFLICT (event_id) DO NOTHING`.execute(db);
        const owner = (await sql`SELECT pid FROM stab_rs03_claims WHERE event_id = ${e.id}::uuid`.execute(db)).rows[0]?.pid;
        if (owner !== process.pid) throw new Error('stab-rs03 đã có tiến trình khác nhận');
        // [2026-12-17 09:42 AM Johnny Chu - Chu Hoàng Anh] STAB-P2 RS-03 (L-212) — báo đã giữ dấu: ca âm giết đúng lúc này, không trông vào lịch giết theo seed (dưới tải lịch đó có thể trượt cả 12 lần)
        out(`CLAIM ${e.id}`);
        await sleep(30 + Math.floor(r() * 50)); // đột biến giữ dấu trong lúc làm việc dài
      }
      await sql`INSERT INTO stab_rs03_effects (event_id, pid) VALUES (${e.id}::uuid, ${process.pid})`.execute(ctx.tx);
      await sleep(5 + Math.floor(r() * 30));
    },
  })]);
  out('READY');
  for (;;) {
    const res = await dispatchOnce({ tenantId, consumers: ['stab.rs03'], limit: 3 });
    if (res.done + res.failed + res.dead === 0) await sleep(20);
  }
}
