---
silk: bizcity_silk_thread@1
kind: trust
property_refs: [PS-01]
id: trust.latency-budget
title: Độ trễ trong SLO
intent: độ trễ và tỉ lệ lỗi trong SLO cho tải và cỡ dữ liệu đã khai
keywords: [PS-01, độ trễ, slo, chậm, p95, latency, performance]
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
  concepts: [latency-budget, slo, p95]
  aliases: [hệ thống chậm khi đông người]
---

<!-- SINH TỰ ĐỘNG bởi tools/stability-silk.mjs từ docs/trust/stability-properties.json (PS-01, revision 1) — không sửa tay; sửa catalog rồi chạy lại -->

# Silk — Độ trễ trong SLO

## Ý định

độ trễ và tỉ lệ lỗi trong SLO cho tải và cỡ dữ liệu đã khai. Trust Silk gốc cho thuộc tính PS-01 (nhóm PS Performance Stability, Trust T02, T07). Chủ sở hữu kỹ thuật: packages/server. Bất biến, phạm vi và oracle có thẩm quyền nằm ở catalog; tệp này là bản chiếu sinh máy.

## Quy tắc hiện hành

| ID | Quy tắc | Loại | Nguồn |
|---|---|---|---|
| R01 | Độ trễ / tỉ lệ lỗi trong SLO cho tải, máy và cỡ dữ liệu đã khai (PS-01, revision 1) | invariant | `docs/trust/stability-properties.json#PS-01` |

## Phạm vi áp dụng

- Phạm vi đã kiểm: chưa khai (chưa có verifier)
- Oracle độc lập: chưa khai
- Bắt buộc ở cổng phát hành: chưa (chờ chủ duyệt) · phạm vi / oracle đã duyệt: chưa

## Cảnh báo

- BLOCKED: SLO đã duyệt (Q-STAB-2 A, 2026-12-18) nhưng chưa có verifier và chưa có lượt đo trên máy linux-ref; p95 / p99 trên máy dev không tính — cần: verifier stab-ps01 dùng lại lượt do-moc, 4 luồng, đọc SLO từ approved_budget; định nghĩa máy linux-ref cố định (ảnh, CPU, RAM) để chạy lượt DEEP (từ 2026-12-18)
- Kết quả PASS của verifier chỉ đúng trong phạm vi ở trên; không suy rộng, không chuyển sang repo khác. Độ trưởng thành và health đọc ở docs/trust/STABILITY-MATURITY.md (máy sinh), không ghi ở đây.

## Tests

- Chưa có verifier.

## Dùng lại

Repo khác: dẫn `hoanganh8389/open-silk:trust.latency-budget` kèm phiên bản và commit ghim; chạy verifier trên artifact lõi ghim với CSDL thử riêng của mình. PASS ở repo này không chứng minh repo khác.

## Nguồn

`docs/trust/stability-properties.json` · `docs/trust/STABILITY.md`
