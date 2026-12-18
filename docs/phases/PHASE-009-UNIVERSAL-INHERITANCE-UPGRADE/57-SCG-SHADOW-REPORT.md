<!-- [2026-12-18 06:39 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05c SCG-6 — báo cáo chạy bóng + đề xuất bắt buộc, chờ chủ duyệt -->
# SCG-6 — Báo cáo chạy bóng Silk Completion Gate và đề xuất bắt buộc

> Thuộc [56-SILK-COMPLETION-GATE.md](56-SILK-COMPLETION-GATE.md), nghiệm thu **AT-SCG-2**.
> Báo cáo này **không bật** bắt buộc ở đâu cả. Mọi quyết định chặn là của chủ dự án (Q-SCG-2).

## 1. Đã chạy gì

- **Repo:** open-ketoan.
- **Phạm vi:** 130 PR đã merge, 16–18/12/2026. Bỏ 8 PR đẩy nhánh (Dev → main, nhánh `dev` / `main` / `sync/*`) vì chúng chỉ mang lại mã đã xét. Còn **122 PR** được xét.
- **Lệnh:** `silk gate --repo <open-ketoan> --shadow prs.json`, với `prs.json` lấy từ `gh pr list --state merged --json number,title,body,author,headRefName,baseRefName,baseRefOid,headRefOid,mergeCommit`.
- **Công cụ:** bizcity-platform ở commit gồm SCG-1 và SCG-2 (#294, #295). SCG-3 và SCG-4a không đổi logic cổng. Từ open-silk #798, app gọi đúng công cụ này qua `bizcity tool run silk.shadow <prs.json>`.
- **Thời gian:** khoảng 7 phút cho 130 PR trên máy dev.
- **Token:** UNKNOWN. Chạy bóng không gọi AI. Chi phí token của vòng đời đầy đủ chờ opensilk-benchmarks đo.

## 2. Kết quả

Có hai cấu hình đường nghiệp vụ.

### 2a. Theo dấu hiệu mặc định

| Trạng thái | Số PR |
|---|---|
| NOT_BUSINESS | 62 |
| COVERED | 38 |
| MISSING | 13 |
| INVALID | 9 |
| UNKNOWN | 0 |

- Có **22 PR bị gắn cờ** (MISSING hoặc INVALID).
- Mã lỗi:
  - VERSION_NOT_BUMPED 5
  - INDEX_STALE 2
  - EVOLVE_WITHOUT_CHANGE 2
  - REUSE_UNRESOLVED 1
- Tỉ lệ đúng trong số bị gắn cờ: 20 đúng, 1 còn tranh luận, 1 báo nhầm (bảng 3).

### 2b. Thêm đường đo thử `apps/api/src/phan-he/**` (Q-SCG-1)

- Thêm 5 PR MISSING, cả 5 đều đúng: #1969, #1951, #1930, #1915, #1905.
- Có **32 PR nghiệp vụ**:

| Trạng thái | Số PR |
|---|---|
| MISSING | 18 |
| INVALID | 6 |
| COVERED | 8 |

- Nếu thêm cả `apps/web/src/phan-he/**`: thêm 2 PR MISSING (#1932, #1917). Cả hai chỉ đổi giao diện nên là **báo nhầm**. Đề xuất vẫn là chỉ tính đường API.

## 3. Rà từng PR bị gắn cờ

| PR | Tác giả | Trạng thái / mã | Đánh giá |
|---|---|---|---|
| #2014, #2000, #1939, #1888 | TrongKien125 | MISSING | **Đúng.** Kiểm kê quét mã (NT-KHO-017), ACC85, KHO08, phân bổ chi phí: có quy tắc mới nhưng không có dòng `Silk:` |
| #1978, #1974, #1972, #1947, #1934, #1933, #1906, #1893 | H-Joyy | MISSING | **Đúng.** NT-BH-127…132, NT-DM-028: quy tắc bán hàng và giá bán mới, không có quyết định Silk |
| #2017, #1986, #1965, #1946, #1943 | WizardTDK | INVALID VERSION_NOT_BUMPED | **Đúng.** `hr.payroll` thêm quy tắc R10–R24 mà vẫn ở 0.1.0 (Q-SCG-4) |
| #1981 | hoanganh8389 | INVALID INDEX_STALE, REUSE_UNRESOLVED | **Đúng.** Chỉ mục Silk chưa có id mới; REUSE ngoài repo không giải được ⇒ không được tính là qua |
| #1940 | hoanganh8389 | INVALID EVOLVE_WITHOUT_CHANGE | **Đúng.** Khai EVOLVE mà nội dung tri thức không đổi; đúng ra là REUSE hoặc ghim lại |
| #1899 | hoanganh8389 | INVALID EVOLVE_WITHOUT_CHANGE | **Tranh luận.** Chỉ đổi trường đồng ý công bố. Theo khóa tri thức, đây không phải EVOLVE. Nên khai REUSE |
| #1988 | H-Joyy | INVALID INDEX_STALE | **Báo nhầm.** PR nhận chỉ mục cũ qua một lần đồng bộ từ main, không do PR tự làm |
| #1955 (mặc định); #1969, #1951, #1930, #1915, #1905 (đường API) | Thuy2k, TrongKien125 | MISSING | **Đúng.** Điều chỉnh chứng từ, chính sách thương mại, phân bổ chi phí |

**Bỏ sót (FN):** khoảng 10 PR có mã nghiệp vụ trong `apps/api/src/phan-he/**`. Đường này chưa nằm trong dấu hiệu mặc định. Thêm đường API (2b) thu lại 5 PR. Phần còn lại cần người rà, không tự đoán.

**Không chặn bất hợp lý:**
- 62 PR thuần giao diện, tài liệu, test hoặc refactor ra NOT_BUSINESS (cấu hình mặc định).
- 30 PR không phải nghiệp vụ có dòng `Silk:` thì COVERED. Ba PR còn lại (#1981, #1940, #1899) bị INVALID có lý do, xem bảng trên.
- Mọi NO-OP thật trong mẫu đều có lý do nghiệp vụ rõ, ví dụ "giao diện, không đổi luật nghiệp vụ". Không có ca NOOP_REASON_TECHNICAL nào.

## 4. Chỉ số (đúng định nghĩa §5 của tài liệu 56; mẫu 32 PR nghiệp vụ, cấu hình 2b)

| Hàng | Giá trị | Ghi chú |
|---|---|---|
| Business Task Coverage | 8 / 32 = **25 %** | PR nghiệp vụ COVERED |
| Missing Silk Decision Rate | 18 / 32 = **56 %** | không có quyết định |
| Quyết định có mặt | 14 / 32 | NO-OP 5 · CREATE 4 · EVOLVE 5 · REUSE 1 (một PR có thể nhiều quyết định) |
| Version Integrity | EVOLVE đúng version: **0 / 5** | cả 5 là `hr.payroll` |
| Cross-repo Reuse | **0** | REUSE duy nhất (#1943 `sales.pos-line-money`) cùng repo |
| Native Capture Rate | **UNKNOWN** | chưa có biên nhận `intake.start` nào trong mẫu; UIU-05b chưa có contributor thật |
| Rediscovery Avoided | **0 đếm được** | không REUSE nào có `find` / `dupes` trước mã |
| Chi phí | khoảng 7 phút / 130 PR; token UNKNOWN | không ước lượng |

Kết luận đo:
- Tri thức bị bỏ phí là thật: 18 PR nghiệp vụ trong 3 ngày không ghi quyết định.
- Cổng gần như không báo nhầm trên phần nó gắn cờ: 1 báo nhầm trên 22 với dấu hiệu mặc định, 0 báo nhầm trên 5 với đường API.
- Báo nhầm chính rơi vào **đường web** và **chỉ mục cũ kế thừa qua đồng bộ**.

## 5. Đề xuất bắt buộc (chủ duyệt từng bậc)

Bậc 0 là hiện trạng. Từ bậc 1 trở đi mỗi bậc cần chủ duyệt riêng (Q-SCG-2).

| Bậc | Nội dung | Điều kiện |
|---|---|---|
| **0, đang chạy** | Chỉ nhắc khắp nơi. `tool run silk.gate` báo MISSING / INVALID / UNKNOWN; hook app in ra, không chặn | có từ 0.9.6 khi app nâng CLI (SCG-5) |
| **1** | Chặn ở hook trước khi đẩy của **open-ketoan** cho các mã đã chứng minh không báo nhầm: `VERSION_NOT_BUMPED`, `NOOP_NO_REASON`, `NOOP_PLACEHOLDER`, `SOURCE_MISSING`, `CREATE_EXISTED`, `REUSE_VERSION_MISMATCH`, `REUSE_RULE_UNKNOWN` | chủ duyệt; 0.9.6 đã phát hành và open-ketoan đã nâng |
| **2** | Chặn thêm **MISSING** trên đường nghiệp vụ của repo (`docs/silk/gate.json`, chỉ đường API) | sau ≥ 2 tuần có dòng `Silk:` trong mẫu PR; chạy bóng lại cho báo nhầm ≤ 5 % |
| **3** | Đưa cùng luật lên CI (khi có lại thanh toán) và sang open-cake | chủ duyệt; open-kiot chỉ khi chủ mở lại |

**Giữ chỉ nhắc, không chặn:**
- `INDEX_STALE`, do có báo nhầm #1988. Sửa trước ở Platform: chỉ tính khi chính PR đổi sợi hoặc chỉ mục.
- `EVOLVE_WITHOUT_CHANGE`, vì #1899 còn tranh luận.
- `REUSE_UNRESOLVED`: vẫn UNKNOWN, không bao giờ PASS, nhưng không chặn khi thư viện ngoài không truy cập được.
- `NOOP_REASON_TECHNICAL` (Q-SCG-3): mẫu hiện tại không có ca nào, chưa đủ dữ liệu để chặn.

**Ngoại lệ không chặn (mọi bậc):**
- PR NOT_BUSINESS: giao diện, tài liệu, test, refactor ngoài đường nghiệp vụ.
- Bản vá khẩn cấp không đổi quy tắc: khai `Silk: NO-OP — <lý do>` là đủ.
- PR đẩy nhánh Dev → main.

**Không làm:** không bật `--strict` toàn hệ sinh thái; allowlist của `bizcity tool run` không có `--strict` (#798). SKIP / UNKNOWN không bao giờ là PASS.

## 5b. Sau bản sửa SCG-6b (bizcity-platform #298)

<!-- [2026-12-18 06:51 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05c SCG-6b -->
Sợi chỉ đổi qua lần gộp nhánh khác không còn được tính là quyết định của PR; gate nhắc `INHERITED_VIA_MERGE`. Chạy bóng lại cùng 122 PR (đường API), chỉ ba dòng đổi:

| PR | Trước | Sau | Đánh giá |
|---|---|---|---|
| #1988 | INVALID INDEX_STALE | MISSING | hết báo nhầm duy nhất; PR không có quyết định Silk của mình |
| #1901 | COVERED | MISSING | hết **COVERED giả**: `sales.pos-line-money` đến qua gộp main (tác giả khác); mô tả viết `Silk NO-OP` thiếu dấu hai chấm nên máy không đọc |
| #1943 | INVALID VERSION_NOT_BUMPED | giữ nguyên + nhắc | lỗi `hr.payroll` là của chính PR |

Số mới (đường API): MISSING 20 · INVALID 8 · COVERED 37 · NOT_BUSINESS 57. Trên 28 PR bị gắn cờ: **0 báo nhầm**, 1 còn tranh luận (#1899). `INDEX_STALE` có thể vào bậc 1 khi chủ duyệt.

## 6. Việc tiếp theo

- **SCG-5:** hook app gọi `tool run silk.gate` ở chế độ chỉ nhắc, sau khi 0.9.6 phát hành (chủ ký). PR app chờ chủ rà.
- **SCG-7:** sợi hồi cứu cho tri thức bị bỏ phí ở bảng 3, có `--contributor` và `--from`. Mỗi PR app chờ chủ rà. `hr.payroll` theo Q-SCG-4.
- **SCG-8:** đưa các hàng bảng 4 vào Evidence Ledger.
- Sửa `INDEX_STALE` do kế thừa (#1988) ở Platform trước khi đề xuất chặn mã này.
