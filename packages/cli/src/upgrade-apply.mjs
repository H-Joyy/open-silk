// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-16 08:58 AM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-02c (ADR-0019 D1, D4, D7) — `bizcity upgrade apply --plan` và `upgrade rollback --plan`.
//   apply: đọc kế hoạch đã duyệt, phát hiện kế hoạch bị sửa tay, LẬP LẠI kế hoạch trên cây hiện tại với cùng đầu vào và đòi đúng băm (cây bẩn, HEAD / nhánh khác,
//   bộ phát hành khác ⇒ từ chối), rồi chỉ đổi chữ ghim @bizcity/* trong package.json / danh mục pnpm. Mọi tệp sẽ sửa được ghi trước vào nhật ký (băm trước / sau +
//   bản gốc) trong thư mục git của worktree — không cần .gitignore mới, không CSDL, không tiến trình nền. Mỗi tệp thay bằng ghi tạm + đổi tên.
//   Không cài gói, không stash, không reset, không commit, không push; CSDL không thuộc apply (D7).
//   apply lần hai ⇒ ALREADY_APPLIED, không ghi gì; apply bị ngắt ⇒ chạy lại sẽ hoàn tất theo nhật ký; tệp bị sửa sau apply ⇒ từ chối, không ghi đè.
//   rollback: chỉ trả tệp của chính lượt apply về bản gốc khi tệp còn đúng băm sau-apply; tệp bị sửa ⇒ từ chối toàn bộ trước khi ghi.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { canonical, DIMENSIONS, git, gitState, PLAN_FORMAT, planDigest, upgradePlan } from './upgrade.mjs';

export const JOURNAL_FORMAT = 'opensilk-upgrade-journal/0';
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const fail = (code, message, { remedy, exit = 1, details } = {}) => Object.assign(new Error(message), { code, remedy, exit, details });
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SAME_INPUTS = 'make a new plan with the same --to / --release / --platform / --core you pass to apply, review it, then apply it';

// ── kế hoạch ─────────────────────────────────────────────────────────────────────
/** Đọc tệp kế hoạch (`plan --out`, hoặc nguyên đầu ra `--json`). Sai khuôn ⇒ lỗi dùng; nội dung không khớp băm của chính nó ⇒ UIU_PLAN_TAMPERED. */
export function readPlanFile(file) {
  let j;
  try { j = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw fail('CLI_USAGE', `cannot read plan ${file}: ${e.message}`, { remedy: 'bizcity upgrade plan --out <file>', exit: 2 }); }
  const plan = j?.format ? j : j?.data;
  if (plan?.format !== PLAN_FORMAT || typeof plan.digest !== 'string') throw fail('CLI_USAGE', `${file} is not an ${PLAN_FORMAT} plan`, { remedy: 'bizcity upgrade plan --out <file>', exit: 2 });
  if (planDigest(plan) !== plan.digest) throw fail('UIU_PLAN_TAMPERED', 'the plan file was edited after it was made: its content does not match its digest', { remedy: SAME_INPUTS });
  return plan;
}

/** Phần nào của kế hoạch khác với cây hiện tại — để người chạy biết vì sao kế hoạch đã cũ. */
function staleParts(plan, fresh) {
  const top = ['app', 'target', 'git', 'packageManager', 'workspaces', 'pins', 'installed'].filter((k) => canonical(plan[k]) !== canonical(fresh[k]));
  return [...top, ...DIMENSIONS.filter((d) => canonical(plan.dimensions?.[d]) !== canonical(fresh.dimensions[d])).map((d) => `dimensions.${d}`)];
}

// ── sửa tệp (trong bộ nhớ, chưa ghi) ─────────────────────────────────────────────
/** Đổi đúng chữ `"<tên>": "<spec cũ>"` ⇒ spec mới; số chỗ khớp phải bằng số thay đổi; JSON sau sửa phải đúng bằng JSON trước + các thay đổi. */
function editPackageJson(text, changes) {
  const expected = JSON.parse(text);
  let out = text;
  for (const [key, group] of Map.groupBy(changes, (c) => `${c.name}\0${c.fromSpec}`)) {
    const [name, fromSpec] = key.split('\0');
    const re = new RegExp(`("${escRe(name)}"\\s*:\\s*)${escRe(JSON.stringify(fromSpec))}`, 'g');
    const hits = out.match(re)?.length ?? 0;
    if (hits !== group.length) throw fail('UIU_APPLY_AMBIGUOUS', `${name} "${fromSpec}" appears ${hits} time(s), the plan changes ${group.length}`, { remedy: 'edit this pin by hand, or make the file unambiguous, then plan again' });
    out = out.replace(re, (_, k) => `${k}${JSON.stringify(group[0].spec)}`);
    for (const c of group) expected[c.field][c.name] = c.spec;
  }
  if (canonical(JSON.parse(out)) !== canonical(expected)) throw fail('UIU_APPLY_EDIT_MISMATCH', 'the edited package.json does not equal the original plus the planned pin changes');
  return out;
}

/** Đổi giá trị đúng một dòng `<tên>: <spec cũ>` trong khối `catalog:` của pnpm-workspace.yaml, giữ nguyên dấu nháy. */
function editCatalog(text, changes) {
  let out = text;
  for (const c of changes) {
    const re = new RegExp(`^(\\s+['"]?${escRe(c.name)}['"]?\\s*:\\s*)(['"]?)${escRe(c.fromSpec)}\\2(\\s*(#.*)?)$`, 'gm');
    const hits = out.match(re)?.length ?? 0;
    if (hits !== 1) throw fail('UIU_APPLY_AMBIGUOUS', `pnpm-workspace.yaml catalog entry ${c.name}: ${c.fromSpec} found ${hits} time(s)`, { remedy: 'edit the catalog entry by hand, then plan again' });
    out = out.replace(re, (_, k, q, tail) => `${k}${q}${c.spec}${q}${tail}`);
  }
  return out;
}

const EDITORS = { catalog: editCatalog };
/** Mỗi tệp bị đổi: { path, pre, post, preText, postText }. Tệp ngoài thư mục app ⇒ từ chối (D4). */
export function computeEdits(appDir, changes) {
  return [...Map.groupBy(changes, (c) => c.file)].map(([file, group]) => {
    const abs = path.resolve(appDir, file);
    if (path.relative(appDir, abs).startsWith('..')) throw fail('UIU_APPLY_PATH_ESCAPE', `${file} is outside the app folder`);
    const preText = readFileSync(abs, 'utf8');
    const postText = (EDITORS[group[0].field] ?? editPackageJson)(preText, group);
    return { path: file, pre: sha256(preText), post: sha256(postText), preText, postText };
  }).filter((e) => e.pre !== e.post);
}

// ── nhật ký ──────────────────────────────────────────────────────────────────────
/** Thư mục nhật ký: <git-dir của worktree>/bizcity-upgrade — git không bao giờ theo dõi, mỗi worktree một nơi. */
export function journalDir(appDir) {
  const p = git(appDir, ['rev-parse', '--git-path', 'bizcity-upgrade'])?.trim();
  if (!p) throw fail('UIU_APPLY_NOT_GIT', `${appDir} is not a git work tree; apply needs one for its journal and clean-tree check`);
  return path.resolve(appDir, p);
}
const journalFile = (appDir, digest) => path.join(journalDir(appDir), `${digest.replace(/^sha256:/, '')}.json`);
const readJournal = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null);
function writeAtomic(file, text) {
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.bizcity-upgrade.tmp`);
  writeFileSync(tmp, text);
  renameSync(tmp, file);
}
const saveJournal = (f, j) => writeAtomic(f, `${JSON.stringify(j, null, 2)}\n`);
const hashOf = (appDir, rel) => (existsSync(path.join(appDir, rel)) ? sha256(readFileSync(path.join(appDir, rel), 'utf8')) : null);
const publicFiles = (files) => files.map(({ path: p, pre, post }) => ({ path: p, pre, post }));

/** Tệp mà băm hiện tại không phải băm nào trong `allowed` (sửa song song) — không bao giờ ghi đè chúng. */
function foreignEdits(appDir, files, allowed) {
  return files.map((f) => ({ path: f.path, now: hashOf(appDir, f.path), ok: allowed(f) })).filter((x) => !x.ok.includes(x.now)).map((x) => x.path);
}

function nextSteps(plan) {
  const pm = plan.packageManager?.name ?? 'the package manager';
  return [`review the diff (git diff) on this development branch`, `${pm} install — the lockfile is not updated by apply`, 'run the app tests; commit and open a pull request yourself',
    'undo before committing: bizcity upgrade rollback --plan <same file>'];
}

/** Ghi các tệp còn ở bản trước theo nhật ký, rồi đánh dấu đã xong. Dùng cho lượt đầu và lượt chạy tiếp sau khi bị ngắt. */
function finishApply(appDir, jf, journal) {
  const conflicts = foreignEdits(appDir, journal.files, (f) => [f.pre, f.post]);
  if (conflicts.length) throw fail('UIU_APPLY_CONCURRENT_EDIT', `file(s) changed outside the upgrade: ${conflicts.join(', ')} — nothing written`, { remedy: 'inspect them; rollback or restore by hand', details: { files: conflicts } });
  const todo = journal.files.filter((f) => hashOf(appDir, f.path) === f.pre);
  for (const f of todo) writeAtomic(path.join(appDir, f.path), f.postText);
  saveJournal(jf, { ...journal, status: 'applied' });
  return todo.length;
}

function alreadyApplied(appDir, jf, journal, plan) {
  const changed = foreignEdits(appDir, journal.files, (f) => [f.post]);
  if (changed.length) throw fail('UIU_APPLY_CONCURRENT_EDIT', `plan was applied, but ${changed.join(', ')} changed since — nothing written`, { remedy: 'inspect the change; it is not overwritten', details: { files: changed } });
  return { status: 'ALREADY_APPLIED', digest: plan.digest, written: 0, files: publicFiles(journal.files), journal: jf, next: [] };
}

/**
 * Áp dụng một kế hoạch đã duyệt. `plan` là kế hoạch đã đọc (readPlanFile); `inputs` = { platformDir, releaseDir, coreDir } như lúc lập kế hoạch.
 * Trả { status: APPLIED | RESUMED | ALREADY_APPLIED | NOTHING_TO_APPLY, digest, written, files, journal, next }.
 */
export function upgradeApply({ appDir, plan, platformDir, releaseDir, coreDir }) {
  const jf = journalFile(appDir, plan.digest);
  const journal = readJournal(jf);
  if (journal?.status === 'applied') return alreadyApplied(appDir, jf, journal, plan);
  if (journal?.status === 'applying') return { status: 'RESUMED', digest: plan.digest, written: finishApply(appDir, jf, journal), files: publicFiles(journal.files), journal: jf, next: nextSteps(plan) };
  const fresh = upgradePlan({ appDir, to: plan.target ?? undefined, platformDir, releaseDir, coreDir });
  if (fresh.digest !== plan.digest) throw fail('UIU_PLAN_STALE', `the plan no longer matches this work tree (differs in: ${staleParts(plan, fresh).join(', ') || 'unknown'}) — nothing written`, { remedy: SAME_INPUTS, details: { planned: plan.digest, now: fresh.digest } });
  if (!fresh.apply.allowed) throw fail('UIU_APPLY_NOT_ALLOWED', `the plan does not allow apply: ${fresh.apply.reasons.join('; ')}`, { details: { reasons: fresh.apply.reasons } });
  const files = computeEdits(appDir, fresh.dimensions.compatibility.changes);
  if (!files.length) return { status: 'NOTHING_TO_APPLY', digest: plan.digest, written: 0, files: [], journal: null, next: [] };
  const record = { format: JOURNAL_FORMAT, plan: plan.digest, target: plan.target, head: fresh.git.head, branch: fresh.git.branch, status: 'applying', files };
  saveJournal(jf, record); // nhật ký trước, tệp sau: ngắt giữa chừng thì chạy lại apply sẽ hoàn tất
  return { status: 'APPLIED', digest: plan.digest, written: finishApply(appDir, jf, record), files: publicFiles(files), journal: jf, next: nextSteps(plan) };
}

/**
 * Trả các tệp mà lượt apply của kế hoạch này đã đổi về bản gốc. Chỉ tệp còn đúng băm sau-apply (hoặc đã ở bản gốc); tệp khác ⇒ từ chối toàn bộ, không ghi.
 * Trả { status: ROLLED_BACK | ALREADY_ROLLED_BACK, restored, files, untouched } — `untouched` = thay đổi khác vẫn còn trong cây (vd. lockfile sau khi cài), không đụng tới.
 */
export function upgradeRollback({ appDir, plan }) {
  const jf = journalFile(appDir, plan.digest);
  const journal = readJournal(jf);
  if (!journal) throw fail('UIU_ROLLBACK_NO_JOURNAL', `no upgrade journal for plan ${plan.digest.slice(0, 19)}… in this work tree — nothing to roll back`, { remedy: 'roll back with the same plan file that was applied, in the same work tree' });
  const conflicts = foreignEdits(appDir, journal.files, (f) => [f.pre, f.post]);
  if (conflicts.length) throw fail('UIU_ROLLBACK_CONCURRENT_EDIT', `file(s) changed after the upgrade: ${conflicts.join(', ')} — nothing restored`, { remedy: 'keep or undo those edits by hand first; rollback never overwrites them', details: { files: conflicts } });
  const todo = journal.files.filter((f) => hashOf(appDir, f.path) === f.post && f.post !== f.pre);
  for (const f of todo) writeAtomic(path.join(appDir, f.path), f.preText);
  saveJournal(jf, { ...journal, status: 'rolled-back' });
  const owned = new Set(journal.files.map((f) => f.path));
  const g = gitState(appDir);
  return { status: todo.length ? 'ROLLED_BACK' : 'ALREADY_ROLLED_BACK', digest: plan.digest, restored: todo.length, files: publicFiles(journal.files), untouched: (g.changedSample ?? []).filter((p) => !owned.has(p)), journal: jf };
}

/** Bản in cho người. */
export function renderApply(r) {
  return [`upgrade ${r.status.toLowerCase().replace(/_/g, ' ')} — plan ${r.digest.slice(0, 19)}…, ${r.written ?? r.restored ?? 0} file(s) written`,
    ...r.files.map((f) => `  ${f.path}  ${f.pre.slice(0, 12)} → ${f.post.slice(0, 12)}`),
    ...(r.untouched?.length ? ['other changes left untouched:', ...r.untouched.map((p) => `  ${p}`)] : []),
    ...(r.next?.length ? ['next:', ...r.next.map((s) => `  - ${s}`)] : []),
    ...(r.journal ? [`journal ${r.journal}`] : [])].join('\n');
}
