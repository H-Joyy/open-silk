// [2026-12-18 10:09 PM Johnny Chu - Chu Hoàng Anh] STAB BC-03 (Q-STAB-4 A, chủ duyệt 2026-12-18) — app đã chứng nhận qua smoke nghiệp vụ khi dùng artifact lõi ĐÃ PHÁT HÀNH.
//   Danh sách app đọc từ approved_budget.certify_first (hiện: personal-assets); open-cake / open-ketoan thêm sau UAR-05A/B.
//   Mỗi app × bản phát hành: (1) tools/app-tren-ban-phat-hanh.mjs — toàn bộ test của app trên worktree của thẻ v* (tạo / đọc lại / sửa / lưu trữ, sổ Trust…),
//   bỏ qua ⇒ KHÔNG ĐẠT; (2) examples/<app>/test/smoke/restore.smoke.mjs với OPENSILK_CORE = worktree đó — tạo → đọc lại → sổ yêu cầu + sổ kiểm toán →
//   pg_dump → khôi phục vào CSDL cách ly → vân dữ liệu của lõi phát hành khớp. Oracle: cả hai kết luận ĐẠT, smoke có ca qua và 0 ca bỏ qua.
//   positive = thẻ mới nhất; systematic = thẻ liền trước (ma trận 2 bản lõi, như T04); negative = đột biến: lõi trỏ vào thư mục rỗng, và một dòng bị xoá sau khôi phục.
//   Không phụ thuộc seed (tất định theo thẻ). Không có container có pg_dump ⇒ bỏ qua ⇒ BLOCKED, không PASS.
//   Chạy lại: TEST_PG_CONTAINER=<container> node --test packages/platform/test/stab-bc03-app-smoke.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { skip } from './_csdl.mjs';
import { nganSach, boQua } from './_stab-load.mjs';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const B = nganSach('BC-03');
const CT = process.env.TEST_PG_CONTAINER || 'oc-test-pg';
const coDocker = !skip && spawnSync('docker', ['exec', CT, 'pg_dump', '--version'], { encoding: 'utf8' }).status === 0;
const lyDo = boQua(skip || (!coDocker && `không có container ${CT} có pg_dump (đặt TEST_PG_CONTAINER)`));
const tags = spawnSync('git', ['tag', '--list', 'v*', '--sort=-creatordate'], { cwd: ROOT, encoding: 'utf8' }).stdout.split(/\r?\n/).filter(Boolean);
// tiến trình con chạy node --test riêng: bỏ NODE_TEST_CONTEXT của bộ chạy cha, không thì con in định dạng nội bộ thay cho TAP (mọi tệp thành "hỏng khi nạp")
const envCon = (extra = {}) => { const e = { ...process.env, ...extra }; delete e.NODE_TEST_CONTEXT; return e; };
const workOf = (ref) => path.join(tmpdir(), `open-silk-ban-${ref.replace(/[^A-Za-z0-9.-]/g, '_')}`); // cùng mặc định với tools/app-tren-ban-phat-hanh.mjs

function boApp(app, ref) {
  const r = spawnSync(process.execPath, ['tools/app-tren-ban-phat-hanh.mjs', '--app', `examples/${app}`, '--ref', ref], { cwd: ROOT, encoding: 'utf8', env: envCon(), maxBuffer: 64 << 20, timeout: 1_500_000 });
  return { ok: r.status === 0 && /KẾT LUẬN: ĐẠT/.test(r.stdout), tail: String(r.stdout).trim().split(/\r?\n/).slice(-4).join(' / ') };
}
function smoke(app, core, env = {}) {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', `examples/${app}/test/smoke/restore.smoke.mjs`], { cwd: ROOT, encoding: 'utf8', env: envCon({ OPENSILK_CORE: core, ...env }), maxBuffer: 64 << 20, timeout: 600_000 });
  const top = String(r.stdout).split(/\r?\n/).filter((l) => /^(not ok|ok) \d+ - /.test(l));
  const pass = top.filter((l) => l.startsWith('ok') && !/# (SKIP|TODO)/.test(l)).length; const skipped = top.filter((l) => /# (SKIP|TODO)/.test(l)).length;
  return { ok: r.status === 0 && pass > 0 && !skipped, pass, skipped, out: String(r.stdout).split(/\r?\n/).filter((l) => /lệch|Error|not ok/.test(l)).slice(0, 4).join(' / ') };
}
const chungNhan = (ref) => B.certify_first.map((app) => ({ app, ref, bo: boApp(app, ref), smoke: null })).map((x) => ({ ...x, smoke: x.bo.ok ? smoke(x.app, workOf(ref)) : null }));

test(`STAB BC-03 positive: app được duyệt (${B.certify_first.join(', ')}) qua bộ test + smoke khôi phục trên bản phát hành mới nhất`, { skip: lyDo, timeout: 1_800_000 }, async (t) => {
  assert.ok(tags.length >= 1, 'không có thẻ v*');
  for (const x of chungNhan(tags[0])) {
    t.diagnostic(`${x.app} @ ${x.ref}: bộ test ${x.bo.ok ? 'ĐẠT' : 'KHÔNG ĐẠT'} · smoke ${x.smoke?.ok ? 'ĐẠT' : 'KHÔNG ĐẠT'}`);
    assert.ok(x.bo.ok, `${x.app} @ ${x.ref}: ${x.bo.tail}`);
    assert.ok(x.smoke.ok, `${x.app} @ ${x.ref} smoke: ${JSON.stringify(x.smoke)}`);
  }
});

test('STAB BC-03 systematic: cùng chứng nhận trên bản phát hành liền trước (ma trận 2 bản lõi)', { skip: lyDo, timeout: 1_800_000 }, async (t) => {
  assert.ok(tags.length >= 2, 'cần ít nhất 2 thẻ v*');
  for (const x of chungNhan(tags[1])) {
    t.diagnostic(`${x.app} @ ${x.ref}: bộ test ${x.bo.ok ? 'ĐẠT' : 'KHÔNG ĐẠT'} · smoke ${x.smoke?.ok ? 'ĐẠT' : 'KHÔNG ĐẠT'}`);
    assert.ok(x.bo.ok, `${x.app} @ ${x.ref}: ${x.bo.tail}`);
    assert.ok(x.smoke.ok, `${x.app} @ ${x.ref} smoke: ${JSON.stringify(x.smoke)}`);
  }
});

test('STAB BC-03 negative: lõi trỏ vào thư mục rỗng ⇒ smoke không đạt; một dòng mất sau khôi phục ⇒ đối soát báo lệch', { skip: lyDo, timeout: 900_000 }, async () => {
  const app = B.certify_first[0];
  const rong = smoke(app, mkdtempSync(path.join(tmpdir(), 'stab-bc03-rong-')));
  assert.equal(rong.ok, false, 'lõi không có ⇒ không được ĐẠT');
  const mat = smoke(app, workOf(tags[0]), { PA_SMOKE_MUTANT: 'drop-row' });
  assert.equal(mat.ok, false); assert.match(mat.out, /lệch/, `phải bắt đúng lý do (bản khôi phục lệch): ${mat.out}`);
});
