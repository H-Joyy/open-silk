---
silk: bizcity_silk_thread@1
kind: trust
property_refs: [BC-03]
id: trust.app-compatibility
title: App chạy trên artifact lõi
intent: app đã chứng nhận chạy đúng trên artifact lõi phù hợp
keywords: [BC-03, app, chứng nhận app, artifact lõi, smoke, app compatibility, upgrade]
version: 0.1.0
language: vi
repo: hoanganh8389/open-silk
commit: aa5f43cb85bb9485593cbe337f1b38b2c47d56e9
updated: 2026-12-17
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
  concepts: [app-compatibility, app-smoke, core-artifact]
  aliases: [nâng lõi xong app lỗi]
---

<!-- SINH TỰ ĐỘNG bởi tools/stability-silk.mjs từ docs/trust/stability-properties.json (BC-03, revision 1) — không sửa tay; sửa catalog rồi chạy lại -->

# Silk — App chạy trên artifact lõi

## Ý định

app đã chứng nhận chạy đúng trên artifact lõi phù hợp. Trust Silk gốc cho thuộc tính BC-03 (nhóm BC Backward Compatibility, Trust T01, T04). Chủ sở hữu kỹ thuật: tools (ma-tran-app), app. Bất biến, phạm vi và oracle có thẩm quyền nằm ở catalog; tệp này là bản chiếu sinh máy.

## Quy tắc hiện hành

| ID | Quy tắc | Loại | Nguồn |
|---|---|---|---|
| R01 | App đã chứng nhận qua smoke runtime / nghiệp vụ khi dùng artifact lõi tương thích (BC-03, revision 1) | invariant | `docs/trust/stability-properties.json#BC-03` |

## Phạm vi áp dụng

- Phạm vi đã kiểm: chưa khai (chưa có verifier)
- Oracle độc lập: chưa khai
- Bắt buộc ở cổng phát hành: chưa (chờ chủ duyệt) · phạm vi / oracle đã duyệt: chưa

## Cảnh báo

- BLOCKED: chứng nhận app cần chạy smoke nghiệp vụ của app thật (open-ketoan, open-cake) trên CSDL có dữ liệu, ghim đúng artifact lõi; repo app thuộc lane khác và chưa có bộ smoke dữ liệu được chủ duyệt — cần: chủ duyệt danh sách app được chứng nhận + bộ smoke dữ liệu; môi trường có repo app (OPENSILK_KETOAN_DIR, OPENSILK_CAKE_DIR) + CSDL dữ liệu mẫu; T04.matrix-* chạy --strict trên cùng artifact (từ 2026-12-16)
- Kết quả PASS của verifier chỉ đúng trong phạm vi ở trên; không suy rộng, không chuyển sang repo khác. Độ trưởng thành và health đọc ở docs/trust/STABILITY-MATURITY.md (máy sinh), không ghi ở đây.

## Tests

- Chưa có verifier.

## Dùng lại

Repo khác: dẫn `hoanganh8389/open-silk:trust.app-compatibility` kèm phiên bản và commit ghim; chạy verifier trên artifact lõi ghim với CSDL thử riêng của mình. PASS ở repo này không chứng minh repo khác.

## Nguồn

`docs/trust/stability-properties.json` · `docs/trust/STABILITY.md`
