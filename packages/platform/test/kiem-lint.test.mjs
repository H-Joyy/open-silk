// [2026-12-15 01:40 PM Johnny Chu - Chu Hoàng Anh] LINT-13 — OpenSilk Lint tự chạy trong `pnpm test`: bước `kiem-lint.mjs --in-test` nằm trong test:chuoi,
//   và lớp bọc giữ đúng nghĩa của mã thoát. Dùng một `tools/lint.mjs` giả nên không cần bizcity-platform thật.
//   Thiếu bizcity-platform: máy dev ⇒ SKIP (in rõ, không phải đạt), CI ⇒ thoát 2. Lint KHÔNG ĐẠT / BỊ CHẶN / CHƯA ĐO (thoát 1) ⇒ chuỗi đỏ. Chỉ cảnh báo ⇒ qua.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const WRAP = path.join(ROOT, 'tools/kiem-lint.mjs');
const tmp = mkdtempSync(path.join(tmpdir(), 'kiem-lint-'));
after(() => rmSync(tmp, { recursive: true, force: true }));

function fake(name, body) {
  const dir = path.join(tmp, name);
  mkdirSync(path.join(dir, 'tools'), { recursive: true });
  writeFileSync(path.join(dir, 'tools/lint.mjs'), body);
  return dir;
}
const run = (args, env) => spawnSync(process.execPath, [WRAP, ...args], { encoding: 'utf8', env: { ...process.env, CI: '', ...env } });

test('pnpm test chạy Lint: test:chuoi có bước kiem-lint --in-test', () => {
  const chuoi = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts['test:chuoi'];
  assert.match(chuoi, /node tools\/kiem-lint\.mjs --in-test &&/);
});

test('thiếu bizcity-platform trên máy dev: SKIP, in rõ không phải đạt', () => {
  const r = run(['--in-test'], { BIZCITY_PLATFORM_DIR: path.join(tmp, 'khong-co') });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /SKIP — chưa đo Lint, KHÔNG phải đạt/);
});

test('thiếu bizcity-platform trong CI: đỏ', () => {
  const r = run(['--in-test'], { BIZCITY_PLATFORM_DIR: path.join(tmp, 'khong-co'), CI: 'true' });
  assert.equal(r.status, 2);
  assert.doesNotMatch(r.stdout, /SKIP/);
});

test('gọi tay (không --in-test) mà thiếu bizcity-platform: thoát 2 như trước', () => {
  assert.equal(run([], { BIZCITY_PLATFORM_DIR: path.join(tmp, 'khong-co') }).status, 2);
});

test('Lint không đạt / bị chặn / chưa đo: chuỗi đỏ', () => {
  const dir = fake('fail', "console.log('lint: CHƯA ĐO — thiếu TypeScript'); process.exit(1);\n");
  const r = run(['--in-test'], { BIZCITY_PLATFORM_DIR: dir });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /kiem-lint: CHƯA ĐO/);
});

test('chỉ có cảnh báo của luật shadow: qua, cờ --in-test không lọt xuống lint', () => {
  const dir = fake('warn', "console.log(`argv ${JSON.stringify(process.argv.slice(2))}`); console.log('lint: ĐẠT ⚠ 1 cảnh báo mới'); process.exit(0);\n");
  const r = run(['--in-test'], { BIZCITY_PLATFORM_DIR: dir });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /kiem-lint: ĐẠT ⚠ 1/);
  assert.doesNotMatch(r.stdout, /--in-test/);
  assert.match(r.stdout, /"check","--repo"/);
});
