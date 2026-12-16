// [2026-12-16 10:17 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 BC-01 (OpenSilk Property Stability, lane I) — "API công khai tương thích với cặp phiên bản đã tuyên bố, trừ thay đổi đã duyệt".
//   Dùng lại tools/be-mat.mjs (T01.public-api): bề mặt đã duyệt docs/trust/be-mat-cong-khai.json + chữ ký đọc từ dist/*.d.ts bằng trình biên dịch TypeScript. Chỉ test.
//   positive: bề mặt THẬT của bản hiện tại so với bản đã duyệt ⇒ không MẤT, không ĐỔI (mức chữ ký).
//   systematic: "phiên bản kế tiếp" giả lập từ seed trên CHÍNH chữ ký thật — xoá tên, thêm tham số bắt buộc, đổi kiểu trả về, thêm tên mới, kết hợp;
//         oracle viết tay theo hợp đồng semver của bề mặt: xoá / đổi chữ ký = phá vỡ (phải báo đúng khoá đó); thêm tên mới = không phá.
//   negative: đột biến bộ so chỉ kiểm "tên còn hay mất" (bỏ so chữ ký) ⇒ đổi chữ ký lọt qua ⇒ thuộc tính phải bắt được.
//   Giới hạn đã biết: chỉ mức CHỮ KÝ. Hành vi khác nhau giữa hai bản (cùng chữ ký, khác kết quả) cần chạy song song hai bản (tools/dien-tap/do-api.mjs) — chưa chạy.
//   Cần `pnpm -r build` (dist/*.d.ts). Chạy lại: STAB_SEED=<seed> node --test packages/platform/test/stab-bc01-public-surface.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const SEED = Number(process.env.STAB_SEED ?? 20261216);
const built = existsSync(`${ROOT}packages/platform/dist/core/actions.d.ts`);
const skip = !built && 'chưa build dist/*.d.ts';
const BM = await import('../../../tools/be-mat.mjs');
const snap = JSON.parse(readFileSync(`${ROOT}docs/trust/be-mat-cong-khai.json`, 'utf8'));

let realNow = null;
/** Chữ ký thật của mọi mục trong bề mặt đã duyệt (đọc .d.ts một lần). */
function now() {
  if (!realNow) realNow = BM.signatures(snap.entries.map((e) => { const [ps, name] = e.key.split('#'); const i = ps.indexOf('/'); return { pkg: ps.slice(0, i), sub: ps.slice(i + 1), name }; }));
  return realNow;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));

/** Bản kế tiếp giả lập + kỳ vọng viết tay. */
function nextVersion(r, base) {
  const m = new Map(base); const keys = [...base.keys()].filter((k) => base.get(k) != null); const want = { lost: new Set(), changed: new Set() }; const ops = [];
  for (let j = int(r, 1, 4); j > 0; j--) {
    const op = ['remove', 'addParam', 'changeReturn', 'addName'][int(r, 0, 3)]; ops.push(op);
    const k = keys[int(r, 0, keys.length - 1)];
    if (op === 'remove' && !want.changed.has(k)) { m.delete(k); want.lost.add(k); }
    if (op === 'addParam' && !want.lost.has(k)) { m.set(k, `(stabBatBuoc: string) => ${m.get(k)}`); want.changed.add(k); }
    if (op === 'changeReturn' && !want.lost.has(k)) { m.set(k, `${m.get(k)} | StabKieuMoi`); want.changed.add(k); }
    if (op === 'addName') m.set(`platform/stab#tenMoi${int(r, 0, 1e6)}`, '() => void');
  }
  return { m, want, ops };
}
const eqSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

function propertyBC01({ seed, cases, cmp = BM.compare }) {
  const r = rng(seed); const base = now(); const seen = new Set();
  for (let i = 0; i < cases; i++) {
    const { m, want, ops } = nextVersion(r, base); ops.forEach((o) => seen.add(o));
    const got = cmp(snap, m, new Map());
    const gotLost = new Set(got.lost); const gotChanged = new Set(got.changed.map((c) => c.key));
    if (!eqSet(gotLost, want.lost) || !eqSet(gotChanged, want.changed)) return { counterexample: { seed, case: i, ops, want: { lost: [...want.lost], changed: [...want.changed] }, got: { lost: [...gotLost], changed: [...gotChanged] }, replay: `STAB_SEED=${seed}` }, variants: [...seen] };
  }
  return { counterexample: null, variants: [...seen] };
}

test('STAB BC-01 positive: bề mặt thật của bản hiện tại khớp bản đã duyệt (không MẤT, không ĐỔI)', { skip }, () => {
  const r = BM.compare(snap, now(), new Map());
  assert.deepEqual([r.lost, r.changed.map((c) => c.key)], [[], []], JSON.stringify({ lost: r.lost, changed: r.changed.slice(0, 3) }));
  assert.ok(snap.entries.length > 50, `bề mặt quá nhỏ (${snap.entries.length}) — hạt giống import có đọc được không?`);
});

test(`STAB BC-01 systematic: 60 "bản kế tiếp" sinh từ seed ${SEED} trên chữ ký thật ⇒ cổng báo đúng từng khoá phá vỡ, không báo thêm tên mới`, { skip }, () => {
  const res = propertyBC01({ seed: SEED, cases: 60 });
  assert.equal(res.counterexample, null, `phản ví dụ: ${JSON.stringify(res.counterexample)}`);
  for (const v of ['remove', 'addParam', 'changeReturn', 'addName']) assert.ok(res.variants.includes(v), `thiếu biến thể ${v}`);
});

test('STAB BC-01 negative: đột biến bộ so bỏ kiểm chữ ký ⇒ đổi chữ ký lọt, thuộc tính bắt được', { skip }, () => {
  const presenceOnly = (s, m) => ({ lost: s.entries.filter((e) => m.get(e.key) == null).map((e) => e.key), changed: [], undeclared: [], appMissing: [] });
  const res = propertyBC01({ seed: SEED, cases: 60, cmp: presenceOnly });
  assert.ok(res.counterexample && res.counterexample.want.changed.length > res.counterexample.got.changed.length, `phải bắt đúng lý do (đổi chữ ký lọt): ${JSON.stringify(res.counterexample)}`);
});
