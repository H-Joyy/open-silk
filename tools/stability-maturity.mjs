#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 09:24 PM Johnny Chu - Chu Hoàng Anh] STAB-P0 (lane I) — Stability Maturity view MÁY SINH, bổ sung cho Trust Engine (không phải engine thứ hai):
//   thước đo + thuộc tính ở docs/trust/stability-properties.json; kết quả test đọc bằng checkResult / parseTap của tools/trust-scoreboard.mjs; mỗi tệp verifier
//   chạy qua recordCommand của Sổ bằng chứng (@bizcity/testing/evidence) ⇒ có run_id thật trong sổ cục bộ. Không đổi trọng số / điểm Trust.
/**
 * Luật (rubric 0.1-draft, docs/trust/stability-properties.json › rubric):
 *   mức bằng chứng (proven) = 1 nếu mọi verifier `positive` PASS; +1 nếu thêm mọi `systematic` PASS; +1 nếu thêm mọi `negative` PASS (tích luỹ, thiếu vai ⇒ dừng);
 *   M4 / M5 cần cổng bắt buộc + lịch sử nhiều ngày + vận hành ⇒ CHƯA CẤU HÌNH, không bao giờ cấp tự động;
 *   mức tính điểm (level) = proven nếu `review` có (chủ duyệt phạm vi + oracle), không thì 0 (hiện "chờ duyệt");
 *   health: PASS khi mọi verifier (kể cả `limit`) PASS · FAIL khi có verifier FAIL · BLOCKED khi có BLOCKED / SKIPPED · UNKNOWN khi chưa chạy / bằng chứng cũ / không có verifier;
 *   maturity = 100 · Σ level / (5 · N) · ready = 100 · Σ (level nếu health PASS) / (5 · N) · coverage = số thuộc tính có kết quả hợp lệ (PASS / FAIL) / N;
 *   cổng: NOT_CONFIGURED tới khi chủ duyệt mandatory — không bao giờ "PASS" khi chưa cấu hình.
 *
 *   node tools/stability-maturity.mjs --run     chạy mọi tệp verifier (cần pnpm run build + TEST_DATABASE_URL), ghi stability-evidence-latest.json + STABILITY-MATURITY.md
 *   node tools/stability-maturity.mjs           dựng lại STABILITY-MATURITY.md từ bằng chứng đã lưu
 *   node tools/stability-maturity.mjs --check   catalog hợp lệ + bản .md khớp bản dựng lại — thoát 1 nếu sai
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkResult, parseTap, sha256 } from './trust-scoreboard.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = 'docs/trust/stability-properties.json';
const EVIDENCE = 'docs/trust/stability-evidence-latest.json';
const OUT = 'docs/trust/STABILITY-MATURITY.md';
export const ROLES = ['positive', 'systematic', 'negative', 'limit'];
export const HEALTH = ['PASS', 'FAIL', 'UNKNOWN', 'BLOCKED', 'N/A'];

/** Kiểm catalog; trả danh sách lỗi. */
export function validateCatalog(cat, exists = (f) => existsSync(path.join(ROOT, f))) {
  const bad = [];
  if (!cat.version) bad.push('thiếu version');
  const pillars = new Set((cat.pillars ?? []).map((p) => p.id));
  if (pillars.size !== 10) bad.push(`cần 10 nhóm, có ${pillars.size}`);
  const seen = new Set();
  for (const p of cat.properties ?? []) {
    if (!/^[A-Z]{2}-0[1-3]$/.test(p.id)) bad.push(`${p.id}: mã sai khuôn XX-0n`);
    if (seen.has(p.id)) bad.push(`${p.id}: mã trùng`); seen.add(p.id);
    if (!pillars.has(p.pillar) || !p.id.startsWith(p.pillar)) bad.push(`${p.id}: nhóm lạ ${p.pillar}`);
    if (!(p.revision >= 1)) bad.push(`${p.id}: thiếu revision`);
    if (!p.invariant || !p.owner) bad.push(`${p.id}: thiếu invariant / owner`);
    if (!['REUSE', 'EXTEND', 'NEW'].includes(p.reuse)) bad.push(`${p.id}: reuse phải là REUSE / EXTEND / NEW`);
    if (typeof p.mandatory !== 'boolean') bad.push(`${p.id}: thiếu mandatory`);
    if (p.review && (!p.review.by || !/^\d{4}-\d{2}-\d{2}$/.test(p.review.date ?? ''))) bad.push(`${p.id}: review cần { by, date }`);
    if (p.verifiers?.length && (!p.oracle || !p.scope)) bad.push(`${p.id}: có verifier thì phải khai oracle + scope`);
    // [2026-12-16 09:24 PM Johnny Chu - Chu Hoàng Anh] STAB-P0 — verifier chọn ca theo TIỀN TỐ tên (như trust-rubric); thiếu tên ⇒ cả tệp, không cho (tránh "PASS" nhờ ca khác)
    for (const v of p.verifiers ?? []) {
      if (!ROLES.includes(v.role)) bad.push(`${p.id}: vai verifier lạ ${v.role}`);
      if (!v.names?.length) bad.push(`${p.id}: verifier ${v.role} phải chọn ca theo tên`);
      if (!exists(v.file)) bad.push(`${p.id}: không có tệp verifier ${v.file}`);
    }
    for (const r of p.related ?? []) if (!exists(r.file)) bad.push(`${p.id}: không có tệp test nền ${r.file}`);
    // [2026-12-16 10:05 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 — thuộc tính chưa kiểm được trong môi trường hiện có khai `blocked: { reason, needs[], since }` (không verifier) ⇒ health BLOCKED + lý do, không bao giờ PASS
    if (p.blocked && (!p.blocked.reason || !p.blocked.needs?.length || !/^\d{4}-\d{2}-\d{2}$/.test(p.blocked.since ?? ''))) bad.push(`${p.id}: blocked cần { reason, needs[], since }`);
    if (p.blocked && p.verifiers?.length) bad.push(`${p.id}: đã có verifier thì không khai blocked`);
  }
  if (seen.size !== 30) bad.push(`cần 30 thuộc tính, có ${seen.size}`);
  return bad;
}

/** Kết quả một thuộc tính từ bằng chứng đã lưu. `current(file)` = sha256 hiện tại. */
export function propertyResult(p, evidence, current) {
  const byRole = Object.fromEntries(ROLES.map((role) => [role, (p.verifiers ?? []).filter((v) => v.role === role).map((v) => ({ ...v, ...checkResult({ evidence: { kind: 'test', file: v.file, names: v.names } }, evidence, current) }))]));
  const all = ROLES.flatMap((r) => byRole[r]);
  const ok = (role) => byRole[role].length > 0 && byRole[role].every((v) => v.status === 'PASS');
  let proven = 0;
  if (ok('positive')) { proven = 1; if (ok('systematic')) { proven = 2; if (ok('negative')) proven = 3; } }
  let health = 'UNKNOWN';
  if (!all.length) health = p.blocked ? 'BLOCKED' : 'UNKNOWN';
  else if (all.some((v) => v.status === 'FAIL')) health = 'FAIL';
  else if (all.some((v) => v.status === 'BLOCKED' || v.status === 'SKIPPED')) health = 'BLOCKED';
  else if (all.every((v) => v.status === 'PASS')) health = 'PASS';
  if (health === 'FAIL') proven = 0; // FAIL mới không bị che: mức chỉ tính khi không có verifier hỏng
  const level = p.review ? proven : 0;
  const next = !all.length && p.blocked ? `BLOCKED: ${p.blocked.reason} — cần: ${p.blocked.needs.join('; ')}` : !all.length ? 'cần verifier positive + oracle độc lập + phạm vi'
    : !p.review && proven ? `đủ bằng chứng M${proven}, chờ chủ duyệt phạm vi / oracle (review)`
      : proven < 1 ? 'verifier positive chưa PASS trên đích' : proven < 2 ? 'cần verifier systematic PASS' : proven < 3 ? 'cần verifier negative (đột biến bị bắt) PASS'
        : 'M4: cổng bắt buộc fail-closed + ≥ 3 lượt / 3 ngày trong 14 ngày (chưa cấu hình)';
  return { id: p.id, pillar: p.pillar, level, proven, health, next, verifiers: all.map((v) => ({ role: v.role, status: v.status, reason: v.reason })) };
}

const r1 = (x) => (Math.round(x * 10) / 10).toFixed(1); // kiem-tien: bỏ qua — điểm phần trăm, không phải tiền
/** Điểm của một tập kết quả (toàn bộ hoặc một nhóm). N/A chỉ khi có lý do duyệt — catalog 0.1 không có. */
export function score(results) {
  const n = results.length;
  if (!n) return null;
  return {
    maturity: (100 * results.reduce((s, x) => s + x.level, 0)) / (5 * n),
    ready: (100 * results.reduce((s, x) => s + (x.health === 'PASS' ? x.level : 0), 0)) / (5 * n),
    coverage: results.filter((x) => x.health === 'PASS' || x.health === 'FAIL').length, n,
  };
}

/** Markdown người đọc, tất định từ catalog + bằng chứng. */
export function render(cat, evidence, current) {
  const res = cat.properties.map((p) => propertyResult(p, evidence, current));
  const all = score(res);
  const counts = Object.fromEntries(HEALTH.map((h) => [h, res.filter((x) => x.health === h).length]));
  const prev = evidence?.previous?.levels ?? null;
  const delta = (x) => { const was = prev?.[x.id]; return !was ? 'UNKNOWN' : was.level === x.level && was.health === x.health ? '=' : `${was.level}/${was.health} → ${x.level}/${x.health}`; };
  const runs = evidence ? Object.entries(evidence.files ?? {}) : [];
  const L = [
    '# OpenSilk Stability Maturity — bản máy sinh', '',
    '<!-- SINH TỰ ĐỘNG bởi tools/stability-maturity.mjs — không sửa tay; sửa catalog ở docs/trust/stability-properties.json rồi chạy lại -->', '',
    `Catalog **${cat.version}** · thước đo **${cat.rubric.version}** (${cat.rubric.approved ? 'chủ đã duyệt' : '**chưa duyệt**'}) · cổng **${cat.rubric.gate}**.`,
    `Đích: ${evidence ? `\`main@${evidence.commit.slice(0, 10)}\`${evidence.dirty ? ' (cây làm việc có thay đổi chưa commit lúc đo)' : ''} · node ${evidence.node} · CSDL thử ${evidence.db ? 'có' : '**không**'} · đo lúc ${evidence.at}` : '**chưa đo** — chạy `node tools/stability-maturity.mjs --run`'}. Bản phát hành: **chưa đo** (chưa có lượt nào trên artifact phát hành) ⇒ UNKNOWN.`,
    `Mức bằng chứng: **LOCAL_REPORTED** — run_id trỏ sổ bằng chứng cục bộ của máy đo (\`.bizcity/evidence\`, không công khai); CI GitHub không chạy. Không phải CI_VERIFIED.`, '',
    'Stability Maturity KHÔNG phải Trust Score và không đổi trọng số T01–T09. Mức phản ánh độ kiểm chứng, không phải xác suất không có lỗi.', '',
    `**Maturity ${r1(all.maturity)} / 100 · Ready ${r1(all.ready)} / 100 · có kết quả hợp lệ ${all.coverage} / ${all.n} · cổng ${cat.rubric.gate}**`, '',
    `Health: PASS ${counts.PASS} · FAIL ${counts.FAIL} · UNKNOWN ${counts.UNKNOWN} · BLOCKED ${counts.BLOCKED} · N/A ${counts['N/A']} · mức bằng chứng chờ duyệt: ${res.filter((x) => !x.level && x.proven).map((x) => `${x.id} (M${x.proven})`).join(', ') || 'không'}`, '',
    '## 10 nhóm', '', '| Nhóm | Trust | Maturity | Ready | Có kết quả | Thuộc tính |', '|---|---|---:|---:|---:|---|',
  ];
  for (const g of cat.pillars) {
    const xs = res.filter((x) => x.pillar === g.id); const s = score(xs);
    L.push(`| ${g.id} ${g.name} | ${g.trust.join(', ')} | ${r1(s.maturity)} | ${r1(s.ready)} | ${s.coverage} / ${s.n} | ${xs.map((x) => `${x.id} M${x.level} ${x.health}`).join(' · ')} |`);
  }
  L.push('', '## 30 thuộc tính', '', '| ID | Mức | Bằng chứng | Health | Bắt buộc | Reuse | Delta | Thiếu để lên mức |', '|---|---:|---:|---|---|---|---|---|');
  for (const p of cat.properties) {
    const x = res.find((y) => y.id === p.id);
    L.push(`| \`${p.id}\` ${p.invariant} | M${x.level} | M${x.proven} | ${x.health} | ${p.mandatory ? 'có' : 'chưa'} | ${p.reuse} | ${delta(x)} | ${x.next} |`);
  }
  L.push('', '## Verifier đã chạy', '', '| Thuộc tính | Vai | Trạng thái | Ghi chú |', '|---|---|---|---|');
  for (const x of res) for (const v of x.verifiers) L.push(`| ${x.id} | ${v.role} | ${v.status} | ${v.reason.replace(/\|/g, '/')} |`);
  L.push('', '## Lượt trong sổ bằng chứng', '', '| Tệp | run_id | Trạng thái lượt | Ca qua / tổng | sha256 tệp |', '|---|---|---|---:|---|');
  for (const [f, e] of runs) L.push(`| \`${f}\` | ${e.run_id ? `\`${e.run_id}\`` : '—'} | ${e.run_status ?? '—'} | ${(e.tests ?? []).filter((t) => t.status === 'pass').length} / ${(e.tests ?? []).length} | \`${e.sha.slice(0, 12)}\` |`);
  const blocked = cat.properties.filter((p) => p.blocked);
  if (blocked.length) L.push('', '## BLOCKED có lý do (chưa kiểm được trong môi trường hiện có — không tính PASS)', '', '| ID | Lý do | Cần | Từ |', '|---|---|---|---|', ...blocked.map((p) => `| ${p.id} | ${p.blocked.reason} | ${p.blocked.needs.join('; ')} | ${p.blocked.since} |`));
  const gaps = cat.properties.flatMap((p) => (p.known_gaps ?? []).map((g) => `- \`${p.id}\` ${g}`));
  if (gaps.length) L.push('', '## Giới hạn đã biết (không tính PASS cho phần này)', '', ...gaps);
  L.push('', '## Thay đổi catalog', '', ...cat.changelog.map((x) => `- ${x.version} (${x.date}): ${x.change}`), '');
  return L.join('\n');
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const cat = JSON.parse(readFileSync(path.join(ROOT, CATALOG), 'utf8'));
  const bad = validateCatalog(cat);
  if (bad.length) { for (const b of bad) console.log(`✗ ${b}`); console.log('KẾT LUẬN: KHÔNG ĐẠT (catalog sai)'); process.exit(1); }
  const current = (f) => (existsSync(path.join(ROOT, f)) ? sha256(readFileSync(path.join(ROOT, f))) : null);
  let evidence = existsSync(path.join(ROOT, EVIDENCE)) ? JSON.parse(readFileSync(path.join(ROOT, EVIDENCE), 'utf8')) : null;
  if (process.argv.includes('--run')) {
    const { recordCommand } = await import(pathToFileURL(path.join(ROOT, 'packages/testing/dist/evidence/index.js')).href);
    const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
    const dirty = git('status', '--porcelain').split(/\r?\n/).filter((l) => l.trim() && !/docs\/trust\/(STABILITY-MATURITY\.md|stability-evidence-latest\.json)$/.test(l.trim())).length > 0;
    const before = evidence ? Object.fromEntries(cat.properties.map((p) => { const x = propertyResult(p, evidence, current); return [p.id, { level: x.level, health: x.health }]; })) : null;
    const next = { tool: 'tools/stability-maturity.mjs', catalog: cat.version, rubric: cat.rubric.version, commit: git('rev-parse', 'HEAD'), dirty, node: process.version, db: !!process.env.TEST_DATABASE_URL, at: new Date().toISOString(), files: {},
      ...(before ? { previous: { at: evidence.at, commit: evidence.commit, levels: before } } : {}) };
    const files = [...new Set(cat.properties.flatMap((p) => (p.verifiers ?? []).map((v) => v.file)))].sort();
    const tmp = mkdtempSync(path.join(tmpdir(), 'stab-run-'));
    try {
      for (const [i, f] of files.entries()) {
        const tap = path.join(tmp, `${i}.tap`); const junit = path.join(tmp, `${i}.xml`);
        // Một lượt sổ bằng chứng thật cho mỗi tệp verifier: JUnit ⇒ số ca của lượt; TAP ⇒ tên ca để chọn theo verifier.
        const r = await recordCommand({
          argv: [process.execPath, '--test', '--test-concurrency=1', '--test-reporter=tap', `--test-reporter-destination=${tap}`, '--test-reporter=junit', `--test-reporter-destination=${junit}`, f],
          root: path.join(ROOT, '.bizcity', 'evidence'), cwd: ROOT, repo: 'open-silk', kind: 'test', scope: { mode: 'full', name: `stability:${f}` }, reportFile: junit, toolVersion: cat.version, echo: false,
        });
        const tests = existsSync(tap) ? parseTap(readFileSync(tap, 'utf8')) : [];
        next.files[f] = { sha: current(f), exit: r.exitCode ?? -1, run_id: r.run_id, run_status: r.status, tests };
        console.log(`  ${r.status === 'PASS' ? '✓' : '✗'} ${f} — ${tests.length} ca · lượt ${r.run_id} ${r.status}`);
      }
    } finally { rmSync(tmp, { recursive: true, force: true }); }
    evidence = next;
    writeFileSync(path.join(ROOT, EVIDENCE), JSON.stringify(evidence, null, 2) + '\n');
  }
  const md = render(cat, evidence, current);
  if (process.argv.includes('--check')) {
    const have = existsSync(path.join(ROOT, OUT)) ? readFileSync(path.join(ROOT, OUT), 'utf8') : '';
    if (have !== md) { console.log(`✗ ${OUT} khác bản dựng lại (sửa tay, hoặc catalog / test đổi sau lần đo) — chạy: node tools/stability-maturity.mjs${evidence ? '' : ' --run'}`); console.log('KẾT LUẬN: KHÔNG ĐẠT'); process.exit(1); }
    console.log(`stability-maturity: catalog ${cat.version} · ${cat.properties.length} thuộc tính — ĐẠT`); process.exit(0);
  }
  writeFileSync(path.join(ROOT, OUT), md);
  const s = score(cat.properties.map((p) => propertyResult(p, evidence, current)));
  console.log(`stability: maturity ${r1(s.maturity)} · ready ${r1(s.ready)} · có kết quả ${s.coverage}/${s.n} · cổng ${cat.rubric.gate}`);
}
