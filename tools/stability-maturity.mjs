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
 *   --budget=quick|pr|deep (với --run; mặc định pr) — [2026-12-16 10:43 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 lát 4:
 *     quick  chỉ ca positive + negative, một seed, KHÔNG ghi bằng chứng (kiểm nhanh trước commit)
 *     pr     mọi vai, seed mặc định của từng tệp, ghi bằng chứng (mức dùng cho PR)
 *     deep   mọi vai × 5 seed (STAB_SEED), mỗi seed một lượt sổ bằng chứng; một ca hỏng ở BẤT KỲ seed nào ⇒ ca đó hỏng
 *   Chữ ký ảnh chụp: docs/trust/stability-evidence-latest.json.sig (ssh-keygen -Y sign, namespace opensilk-stability, người ký trong docs/trust/stability-signers).
 *     Công cụ chỉ KIỂM, không ký (khoá ở người chủ); --run xoá chữ ký cũ vì bằng chứng đã đổi. VERIFIED ⇒ mức LOCAL_SIGNED, còn lại LOCAL_REPORTED.
 */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkResult, parseTap, sha256 } from './trust-scoreboard.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = 'docs/trust/stability-properties.json';
const EVIDENCE = 'docs/trust/stability-evidence-latest.json';
const OUT = 'docs/trust/STABILITY-MATURITY.md';
const SIG = `${EVIDENCE}.sig`; const SIGNERS = 'docs/trust/stability-signers';
export const SIG_NAMESPACE = 'opensilk-stability'; export const SIG_PRINCIPAL = 'hoanganh8389';
// [2026-12-16 10:43 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 lát 4 — ba mức ngân sách chạy; seed DEEP cố định (tất định, chạy lại được), seed đầu = mặc định của tệp (không đặt STAB_SEED)
export const BUDGETS = Object.freeze({
  quick: { roles: ['positive', 'negative'], seeds: [null], persist: false },
  pr: { roles: ['positive', 'systematic', 'negative', 'limit'], seeds: [null], persist: true },
  deep: { roles: ['positive', 'systematic', 'negative', 'limit'], seeds: [null, 7, 99, 3, 20270101], persist: true },
});
// [2026-12-18 08:06 PM Johnny Chu - Chu Hoàng Anh] STAB L-160 — node chết khi khởi động trên Windows (0xC0000409, chưa chạy ca nào) là lỗi môi trường, không phải kết quả của verifier
export const WIN_NATIVE_CRASH = 3221226505;
/** Có chạy lại lượt này đúng MỘT lần không: chỉ khi mã thoát là crash gốc Windows (L-160) VÀ chưa có ca nào trong TAP. Lượt chạy lại hỏng tiếp ⇒ giữ nguyên, không PASS. */
export function nativeCrashRetry(run, retried = false) {
  return !retried && run.exit === WIN_NATIVE_CRASH && run.run_status !== 'PASS' && run.tests.length === 0;
}
// [2026-12-18 09:00 PM Johnny Chu - Chu Hoàng Anh] STAB RS-01 / PS-01 — đọc --only=RS-01,PS-01; mã lạ ⇒ thoát, không đoán
export function onlyIds(argv, cat) {
  const a = argv.find((x) => x.startsWith('--only='));
  if (!a) return null;
  const ids = a.slice(7).split(',').map((x) => x.trim()).filter(Boolean);
  const bad = ids.filter((id) => !cat.properties.some((p) => p.id === id));
  if (!ids.length || bad.length) throw new Error(`--only: mã thuộc tính lạ ${bad.join(', ') || '(rỗng)'}`);
  return ids;
}
/** Gộp kết quả nhiều seed của một tệp: ca hỏng / bỏ qua ở bất kỳ seed nào thắng; ca thiếu ở một seed ⇒ không PASS. */
export function mergeSeedRuns(runs) {
  if (runs.length === 1) return runs[0].tests;
  // [2026-12-16 10:52 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 lát 4 — tên ca systematic chứa số seed ("sinh từ seed 20261216") ⇒ chuẩn hoá trước khi gộp, kẻo cùng một ca thành 5 ca "thiếu ở seed khác"
  const norm = (name) => name.replace(/seed \d+/g, 'seed <seed>');
  runs = runs.map((r) => ({ ...r, tests: r.tests.map((t) => ({ ...t, name: norm(t.name) })) }));
  const rank = { fail: 3, skip: 2, todo: 2, pass: 1 }; const names = [...new Set(runs.flatMap((r) => r.tests.map((t) => t.name)))];
  return names.map((name) => {
    const st = runs.map((r) => r.tests.find((t) => t.name === name)?.status ?? 'skip');
    return { name, status: st.reduce((a, b) => ((rank[b] ?? 3) > (rank[a] ?? 3) ? b : a)) };
  });
}
/** Trạng thái chữ ký ảnh chụp. Không có .sig ⇒ UNSIGNED; tệp người ký chưa có khoá ⇒ NO_SIGNERS; không có ssh-keygen ⇒ UNKNOWN. */
export function snapshotSignature({ evidenceFile, sigFile, signersFile, exec = spawnSync }) {
  if (!existsSync(sigFile)) return 'UNSIGNED';
  if (!existsSync(signersFile) || !readFileSync(signersFile, 'utf8').split(/\r?\n/).some((l) => l.trim() && !l.trim().startsWith('#'))) return 'NO_SIGNERS';
  const r = exec('ssh-keygen', ['-Y', 'verify', '-f', signersFile, '-I', SIG_PRINCIPAL, '-n', SIG_NAMESPACE, '-s', sigFile], { input: readFileSync(evidenceFile), encoding: 'utf8' });
  if (r.error) return 'UNKNOWN';
  return r.status === 0 ? 'VERIFIED' : 'BAD_SIGNATURE';
}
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
    // [2026-12-18 08:51 PM Johnny Chu - Chu Hoàng Anh] STAB Q-STAB A — ngân sách chủ duyệt phải ghi ai duyệt, ngày, mã quyết định, nguồn; không phải review mức M0–M5
    if (p.approved_budget && (!p.approved_budget.by || !/^\d{4}-\d{2}-\d{2}$/.test(p.approved_budget.date ?? '') || !p.approved_budget.decision || !p.approved_budget.source)) bad.push(`${p.id}: approved_budget cần { by, date, decision, source }`);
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
export function render(cat, evidence, current, signature = 'UNSIGNED') {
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
    `Mức bằng chứng: **${signature === 'VERIFIED' ? 'LOCAL_SIGNED' : 'LOCAL_REPORTED'}** — run_id trỏ sổ bằng chứng cục bộ của máy đo (\`.bizcity/evidence\`, không công khai); CI GitHub không chạy. Không phải CI_VERIFIED.`,
    `Ngân sách lượt đo: **${evidence?.budget ?? 'pr'}**${evidence?.seeds ? ` (seed: ${evidence.seeds.map((x) => x ?? 'mặc định').join(', ')})` : ''} · chữ ký ảnh chụp: **${signature}** (\`${SIG}\`, người ký \`${SIGNERS}\`).`, '',
    ...(evidence?.partial ?? []).map((x) => `Lượt bổ sung (\`--only\`): **${x.only.join(', ')}** · ${x.budget} · ${x.platform}${x.machine ? ` / ${x.machine}` : ''} · node ${x.node} · \`${x.commit.slice(0, 10)}\`${x.dirty ? ' (cây làm việc có thay đổi chưa commit)' : ''} · ${x.at.slice(0, 16)}Z.`), // [2026-12-18 09:00 PM Johnny Chu - Chu Hoàng Anh] STAB RS-01 / PS-01 — lượt --only nói rõ máy và commit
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
  const budgetName = (process.argv.find((a) => a.startsWith('--budget=')) ?? '--budget=pr').slice(9);
  const budget = BUDGETS[budgetName];
  if (!budget) { console.log(`✗ --budget=${budgetName}: chỉ nhận ${Object.keys(BUDGETS).join(' | ')}`); process.exit(1); }
  if (process.argv.includes('--run')) {
    const { recordCommand } = await import(pathToFileURL(path.join(ROOT, 'packages/testing/dist/evidence/index.js')).href);
    const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
    const dirty = git('status', '--porcelain').split(/\r?\n/).filter((l) => l.trim() && !/docs\/trust\/(STABILITY-MATURITY\.md|stability-evidence-latest\.json)$/.test(l.trim())).length > 0;
    const before = evidence ? Object.fromEntries(cat.properties.map((p) => { const x = propertyResult(p, evidence, current); return [p.id, { level: x.level, health: x.health }]; })) : null;
    const next = { tool: 'tools/stability-maturity.mjs', budget: budgetName, ...(budget.seeds.length > 1 ? { seeds: budget.seeds } : {}), catalog: cat.version, rubric: cat.rubric.version, commit: git('rev-parse', 'HEAD'), dirty, node: process.version, db: !!process.env.TEST_DATABASE_URL, at: new Date().toISOString(), files: {},
      ...(before ? { previous: { at: evidence.at, commit: evidence.commit, levels: before } } : {}) };
    // [2026-12-18 09:00 PM Johnny Chu - Chu Hoàng Anh] STAB RS-01 / PS-01 — --only=ID,ID chạy riêng verifier của vài thuộc tính (vd trên máy linux-ref) và GỘP vào bằng chứng đã có; mỗi tệp ghi máy / commit của lượt bổ sung
    const only = onlyIds(process.argv, cat);
    if (only && (!evidence || !budget.persist)) { console.log('✗ --only cần bằng chứng đã có và --budget=pr|deep'); process.exit(1); }
    const files = [...new Set(cat.properties.filter((p) => !only || only.includes(p.id)).flatMap((p) => (p.verifiers ?? []).map((v) => v.file)))].sort();
    if (only && !files.length) { console.log(`✗ --only=${only.join(',')}: không thuộc tính nào có verifier`); process.exit(1); }
    const tmp = mkdtempSync(path.join(tmpdir(), 'stab-run-'));
    try {
      const pattern = budget.roles.length < ROLES.length ? budget.roles.flatMap((role) => ['--test-name-pattern', `^STAB [A-Z]{2}-0[1-3] ${role}`]) : [];
      for (const [i, f] of files.entries()) {
        const runs = [];
        for (const seed of budget.seeds) {
          const tap = path.join(tmp, `${i}-${runs.length}.tap`); const junit = path.join(tmp, `${i}-${runs.length}.xml`);
          if (seed === null) delete process.env.STAB_SEED; else process.env.STAB_SEED = String(seed); // tiến trình test kế thừa môi trường
          // Một lượt sổ bằng chứng thật cho mỗi tệp × seed: JUnit ⇒ số ca của lượt; TAP ⇒ tên ca để chọn theo verifier.
          const args = {
            argv: [process.execPath, '--test', '--test-concurrency=1', ...pattern, '--test-reporter=tap', `--test-reporter-destination=${tap}`, '--test-reporter=junit', `--test-reporter-destination=${junit}`, f],
            root: path.join(ROOT, '.bizcity', 'evidence'), cwd: ROOT, repo: 'open-silk', kind: 'test', scope: { mode: budget.roles.length < ROLES.length ? 'partial' : 'full', name: `stability:${budgetName}:${f}` }, reportFile: junit, toolVersion: cat.version, echo: false,
          };
          const r = await recordCommand({ ...args });
          let run = { seed, run_id: r.run_id, run_status: r.status, exit: r.exitCode ?? -1, tests: existsSync(tap) ? parseTap(readFileSync(tap, 'utf8')) : [] };
          // [2026-12-18 08:06 PM Johnny Chu - Chu Hoàng Anh] STAB L-160 — một lượt crash gốc chưa chạy ca nào ⇒ chạy lại seed đó một lần, giữ run_id lượt hỏng trong bằng chứng
          if (nativeCrashRetry(run)) {
            console.log(`  ! ${f} seed ${seed ?? 'mặc định'}: node chết khi khởi động (${WIN_NATIVE_CRASH}, L-160) lượt ${run.run_id} — chạy lại một lần`);
            rmSync(tap, { force: true }); rmSync(junit, { force: true });
            const r2 = await recordCommand({ ...args });
            run = { seed, run_id: r2.run_id, run_status: r2.status, exit: r2.exitCode ?? -1, tests: existsSync(tap) ? parseTap(readFileSync(tap, 'utf8')) : [], crash_run_id: run.run_id };
          }
          // [2026-12-18 09:24 PM Johnny Chu - Chu Hoàng Anh] STAB RS-01 / PS-01 — STAB_TAP_DIR: giữ TAP của từng lượt (dòng chẩn đoán: số đo heap / p95 / hạn xả) theo run_id; mặc định không giữ
          if (process.env.STAB_TAP_DIR && existsSync(tap)) { mkdirSync(process.env.STAB_TAP_DIR, { recursive: true }); copyFileSync(tap, path.join(process.env.STAB_TAP_DIR, `${run.run_id}.tap`)); }
          runs.push(run);
        }
        delete process.env.STAB_SEED;
        const tests = mergeSeedRuns(runs); const worst = runs.find((x) => x.run_status !== 'PASS') ?? runs[0];
        next.files[f] = { ...(only ? { at: new Date().toISOString(), commit: next.commit, dirty, node: process.version, platform: process.platform, machine: process.env.STAB_MACHINE ?? null } : {}), sha: current(f), exit: worst.exit, run_id: worst.run_id, run_status: worst.run_status, tests, ...(runs.some((x) => x.crash_run_id) ? { native_crash_retries: runs.filter((x) => x.crash_run_id).map(({ seed, crash_run_id }) => ({ seed, crash_run_id })) } : {}), ...(runs.length > 1 ? { seed_runs: runs.map(({ seed, run_id, run_status, crash_run_id }) => ({ seed, run_id, run_status, ...(crash_run_id ? { crash_run_id } : {}) })) } : {}) };
        console.log(`  ${worst.run_status === 'PASS' ? '✓' : '✗'} ${f} — ${tests.length} ca · ${runs.map((x) => `lượt ${x.run_id} ${x.run_status}`).join(' · ')}`);
      }
    } finally { rmSync(tmp, { recursive: true, force: true }); }
    if (!budget.persist) {
      const bad = Object.entries(next.files).filter(([, e]) => e.run_status !== 'PASS');
      console.log(`stability --budget=${budgetName}: ${files.length - bad.length}/${files.length} tệp PASS — không ghi bằng chứng (chỉ một phần vai)`); process.exit(bad.length ? 1 : 0);
    }
    if (only) {
      const files2 = { ...evidence.files, ...next.files };
      evidence = { ...evidence, files: files2, partial: [...(evidence.partial ?? []), { at: next.at, commit: next.commit, dirty, budget: budgetName, only, node: process.version, platform: process.platform, machine: process.env.STAB_MACHINE ?? null, files: Object.keys(next.files) }] };
    } else evidence = next;
    writeFileSync(path.join(ROOT, EVIDENCE), JSON.stringify(evidence, null, 2) + '\n');
    rmSync(path.join(ROOT, SIG), { force: true }); // bằng chứng đã đổi ⇒ chữ ký cũ không còn đúng
  }
  const signature = evidence ? snapshotSignature({ evidenceFile: path.join(ROOT, EVIDENCE), sigFile: path.join(ROOT, SIG), signersFile: path.join(ROOT, SIGNERS) }) : 'UNSIGNED';
  const md = render(cat, evidence, current, signature);
  if (process.argv.includes('--check')) {
    const have = existsSync(path.join(ROOT, OUT)) ? readFileSync(path.join(ROOT, OUT), 'utf8') : '';
    if (have !== md) { console.log(`✗ ${OUT} khác bản dựng lại (sửa tay, hoặc catalog / test đổi sau lần đo) — chạy: node tools/stability-maturity.mjs${evidence ? '' : ' --run'}`); console.log('KẾT LUẬN: KHÔNG ĐẠT'); process.exit(1); }
    console.log(`stability-maturity: catalog ${cat.version} · ${cat.properties.length} thuộc tính — ĐẠT`); process.exit(0);
  }
  writeFileSync(path.join(ROOT, OUT), md);
  const s = score(cat.properties.map((p) => propertyResult(p, evidence, current)));
  console.log(`stability: maturity ${r1(s.maturity)} · ready ${r1(s.ready)} · có kết quả ${s.coverage}/${s.n} · cổng ${cat.rubric.gate}`);
}
