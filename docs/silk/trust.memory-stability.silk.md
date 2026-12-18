---
silk: bizcity_silk_thread@1
kind: trust
property_refs: [RS-01]
id: trust.memory-stability
title: Bộ nhớ trong ngân sách
intent: heap và RSS không tăng ngoài ngân sách theo tải và thời lượng
keywords: [RS-01, bộ nhớ, rò bộ nhớ, heap, rss, memory leak, memory]
version: 0.1.0
language: vi
repo: hoanganh8389/open-silk
commit: 89f8bd6310b682922f7259fb988cc7e88a9952dd
updated: 2026-12-18
origin: retrospective
spec: proposed
implementation: spec-only
verification: none
acceptance: not-recorded
sharing: repo
contributors: [Johnny Chu - Chu Hoàng Anh]
neuralese:
  schema: open_neuralese@1
  asset_type: trust-silk
  concepts: [memory-stability, memory-leak, heap-budget]
  aliases: [rò bộ nhớ, tiến trình phình ra]
---

<!-- SINH TỰ ĐỘNG bởi tools/stability-silk.mjs từ docs/trust/stability-properties.json (RS-01, revision 1) — không sửa tay; sửa catalog rồi chạy lại -->

# Silk — Bộ nhớ trong ngân sách

## Ý định

heap và RSS không tăng ngoài ngân sách theo tải và thời lượng. Trust Silk gốc cho thuộc tính RS-01 (nhóm RS Runtime Stability, Trust T07). Chủ sở hữu kỹ thuật: packages/platform (runtime). Bất biến, phạm vi và oracle có thẩm quyền nằm ở catalog; tệp này là bản chiếu sinh máy.

## Quy tắc hiện hành

| ID | Quy tắc | Loại | Nguồn |
|---|---|---|---|
| R01 | Heap / RSS không tăng ngoài ngân sách đã duyệt trong tải và thời lượng xác định (RS-01, revision 1) | invariant | `docs/trust/stability-properties.json#RS-01` |

## Phạm vi áp dụng

- Phạm vi đã kiểm: chưa khai (chưa có verifier)
- Oracle độc lập: chưa khai
- Bắt buộc ở cổng phát hành: chưa (chờ chủ duyệt) · phạm vi / oracle đã duyệt: chưa

## Cảnh báo

- BLOCKED: ngân sách đã duyệt (Q-STAB-1 A, 2026-12-18) nhưng chưa có verifier và chưa có lượt đo trên máy linux-ref; số đo trên máy dev không tính — cần: verifier stab-rs01 dùng lại lượt do-moc, đọc ngân sách từ approved_budget; định nghĩa máy linux-ref cố định (ảnh, CPU, RAM) để chạy lượt DEEP (từ 2026-12-18)
- Kết quả PASS của verifier chỉ đúng trong phạm vi ở trên; không suy rộng, không chuyển sang repo khác. Độ trưởng thành và health đọc ở docs/trust/STABILITY-MATURITY.md (máy sinh), không ghi ở đây.

## Tests

- Chưa có verifier.
- Test nền liên quan: `packages/platform/test/inspect.test.mjs`

## Dùng lại

Repo khác: dẫn `hoanganh8389/open-silk:trust.memory-stability` kèm phiên bản và commit ghim; chạy verifier trên artifact lõi ghim với CSDL thử riêng của mình. PASS ở repo này không chứng minh repo khác.

## Nguồn

`docs/trust/stability-properties.json` · `docs/trust/STABILITY.md`
