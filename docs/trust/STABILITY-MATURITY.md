# OpenSilk Stability Maturity — bản máy sinh

<!-- SINH TỰ ĐỘNG bởi tools/stability-maturity.mjs — không sửa tay; sửa catalog ở docs/trust/stability-properties.json rồi chạy lại -->

Catalog **0.6-draft** · thước đo **M0-M5 0.1-draft** (**chưa duyệt**) · cổng **NOT_CONFIGURED**.
Đích: `main@204f1a2810` · node v24.15.0 · CSDL thử có · đo lúc 2026-12-16T16:27:06.688Z. Bản phát hành: **chưa đo** (chưa có lượt nào trên artifact phát hành) ⇒ UNKNOWN.
Mức bằng chứng: **LOCAL_REPORTED** — run_id trỏ sổ bằng chứng cục bộ của máy đo (`.bizcity/evidence`, không công khai); CI GitHub không chạy. Không phải CI_VERIFIED.
Ngân sách lượt đo: **deep** (seed: mặc định, 7, 99, 3, 20270101) · chữ ký ảnh chụp: **UNSIGNED** (`docs/trust/stability-evidence-latest.json.sig`, người ký `docs/trust/stability-signers`).

Stability Maturity KHÔNG phải Trust Score và không đổi trọng số T01–T09. Mức phản ánh độ kiểm chứng, không phải xác suất không có lỗi.

**Maturity 0.0 / 100 · Ready 0.0 / 100 · có kết quả hợp lệ 26 / 30 · cổng NOT_CONFIGURED**

Health: PASS 26 · FAIL 0 · UNKNOWN 0 · BLOCKED 4 · N/A 0 · mức bằng chứng chờ duyệt: DI-01 (M3), DI-02 (M3), DI-03 (M3), TS-01 (M3), TS-02 (M3), TS-03 (M3), RS-02 (M3), RS-03 (M3), BC-01 (M3), BC-02 (M3), SM-01 (M3), SM-02 (M3), SM-03 (M3), RC-01 (M3), RC-02 (M3), RC-03 (M3), SI-01 (M3), SI-02 (M3), SI-03 (M3), PS-02 (M3), RL-01 (M3), RL-02 (M3), RL-03 (M3), FP-01 (M3), FP-02 (M3), FP-03 (M3)

## 10 nhóm

| Nhóm | Trust | Maturity | Ready | Có kết quả | Thuộc tính |
|---|---|---:|---:|---:|---|
| DI Data Integrity | T02 | 0.0 | 0.0 | 3 / 3 | DI-01 M0 PASS · DI-02 M0 PASS · DI-03 M0 PASS |
| TS Transaction Safety | T02, T06 | 0.0 | 0.0 | 3 / 3 | TS-01 M0 PASS · TS-02 M0 PASS · TS-03 M0 PASS |
| RS Runtime Stability | T07 | 0.0 | 0.0 | 2 / 3 | RS-01 M0 BLOCKED · RS-02 M0 PASS · RS-03 M0 PASS |
| BC Backward Compatibility | T01, T04 | 0.0 | 0.0 | 2 / 3 | BC-01 M0 PASS · BC-02 M0 PASS · BC-03 M0 BLOCKED |
| SM Safe Migration | T05 | 0.0 | 0.0 | 3 / 3 | SM-01 M0 PASS · SM-02 M0 PASS · SM-03 M0 PASS |
| RC Recovery | T05, T06 | 0.0 | 0.0 | 3 / 3 | RC-01 M0 PASS · RC-02 M0 PASS · RC-03 M0 PASS |
| SI Security & Isolation | T03 | 0.0 | 0.0 | 3 / 3 | SI-01 M0 PASS · SI-02 M0 PASS · SI-03 M0 PASS |
| PS Performance Stability | T02, T07 | 0.0 | 0.0 | 1 / 3 | PS-01 M0 BLOCKED · PS-02 M0 PASS · PS-03 M0 BLOCKED |
| RL Release Stability | T04, T09 | 0.0 | 0.0 | 3 / 3 | RL-01 M0 PASS · RL-02 M0 PASS · RL-03 M0 PASS |
| FP Failure Prevention | T07, T08, T09 | 0.0 | 0.0 | 3 / 3 | FP-01 M0 PASS · FP-02 M0 PASS · FP-03 M0 PASS |

## 30 thuộc tính

| ID | Mức | Bằng chứng | Health | Bắt buộc | Reuse | Delta | Thiếu để lên mức |
|---|---:|---:|---|---|---|---|---|
| `DI-01` Giao dịch đã commit và được xác nhận bền vững còn tồn tại trong phạm vi failure model cam kết | M0 | M3 | PASS | chưa | EXTEND | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `DI-02` Một thao tác nghiệp vụ không tạo hơn một hiệu ứng đã commit trong phạm vi định danh | M0 | M3 | PASS | chưa | REUSE | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `DI-03` Dữ liệu được nhận thoả ràng buộc, quan hệ và bất biến đã khai | M0 | M3 | PASS | chưa | EXTEND | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `TS-01` Giao dịch bị huỷ không để lại hiệu ứng nào thuộc giao dịch đó | M0 | M3 | PASS | chưa | REUSE | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `TS-02` Thao tác đồng thời không phá bất biến / chuyển trạng thái được bảo vệ | M0 | M3 | PASS | chưa | EXTEND | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `TS-03` Thử lại sau lỗi / hết giờ / sập không nhân đôi hiệu ứng nghiệp vụ | M0 | M3 | PASS | chưa | REUSE | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `RS-01` Heap / RSS không tăng ngoài ngân sách đã duyệt trong tải và thời lượng xác định | M0 | M0 | BLOCKED | chưa | NEW | = | BLOCKED: chưa có ngân sách heap / RSS đã duyệt cho tải và thời lượng xác định; đo xu hướng mà không có ngân sách thì không có oracle — cần: chủ duyệt ngân sách heap / RSS theo hồ sơ tải; máy đo cố định (cùng cấu hình) để so giữa các lượt; hồ sơ tải chuẩn (số yêu cầu, thời lượng, cỡ dữ liệu) |
| `RS-02` Kết nối / cursor / handle trở về mức đã định sau khi lặng; không cạn pool | M0 | M3 | PASS | chưa | NEW | 0/UNKNOWN → 0/PASS | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `RS-03` Worker sập được cô lập; việc bền vững xử lý theo chính sách sau khởi động lại | M0 | M3 | PASS | chưa | EXTEND | 0/UNKNOWN → 0/PASS | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `BC-01` Hành vi API công khai tương thích với cặp phiên bản đã tuyên bố, trừ thay đổi đã duyệt | M0 | M3 | PASS | chưa | EXTEND | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `BC-02` Payload sự kiện phiên bản được hỗ trợ cho kết quả đúng; phiên bản không hỗ trợ bị từ chối rõ | M0 | M3 | PASS | chưa | EXTEND | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `BC-03` App đã chứng nhận qua smoke runtime / nghiệp vụ khi dùng artifact lõi tương thích | M0 | M0 | BLOCKED | chưa | EXTEND | = | BLOCKED: chứng nhận app cần chạy smoke nghiệp vụ của app thật (open-ketoan, open-cake) trên CSDL có dữ liệu, ghim đúng artifact lõi; repo app thuộc lane khác và chưa có bộ smoke dữ liệu được chủ duyệt — cần: chủ duyệt danh sách app được chứng nhận + bộ smoke dữ liệu; môi trường có repo app (OPENSILK_KETOAN_DIR, OPENSILK_CAKE_DIR) + CSDL dữ liệu mẫu; T04.matrix-* chạy --strict trên cùng artifact |
| `SM-01` Migration chỉ đổi phần được duyệt, giữ nguyên dữ liệu cần bảo toàn | M0 | M3 | PASS | chưa | REUSE | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `SM-02` Chạy lại migration đã áp không lặp hiệu ứng và không đổi checksum trái phép | M0 | M3 | PASS | chưa | REUSE | 0/UNKNOWN → 0/PASS | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `SM-03` Migration lỗi dừng an toàn và có đường khôi phục / tiến tiếp đã kiểm chứng | M0 | M3 | PASS | chưa | EXTEND | 0/UNKNOWN → 0/PASS | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `RC-01` Khôi phục giữ bất biến tại điểm khôi phục | M0 | M3 | PASS | chưa | REUSE | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `RC-02` Khởi động lại không mất việc bền vững trong failure model đã khai | M0 | M3 | PASS | chưa | REUSE | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `RC-03` Đồng bộ sau phục hồi hội tụ đúng hợp đồng, không nhân đôi hiệu ứng | M0 | M3 | PASS | chưa | EXTEND | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `SI-01` Đơn vị không đọc / ghi được đối tượng của đơn vị khác ngoài quyền chia sẻ tường minh | M0 | M3 | PASS | chưa | REUSE | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `SI-02` Action không được cấp quyền bị từ chối và không có hiệu ứng | M0 | M3 | PASS | chưa | REUSE | 0/UNKNOWN → 0/PASS | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `SI-03` Quyền bị thu hồi không dùng được sau hạn thu hồi đã duyệt | M0 | M3 | PASS | chưa | EXTEND | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `PS-01` Độ trễ / tỉ lệ lỗi trong SLO cho tải, máy và cỡ dữ liệu đã khai | M0 | M0 | BLOCKED | chưa | NEW | = | BLOCKED: chưa có SLO độ trễ / tỉ lệ lỗi đã duyệt, chưa có máy tải và cỡ dữ liệu chuẩn; p95 / p99 trên máy dev không phải bằng chứng — cần: chủ duyệt SLO (p95, p99, tỉ lệ lỗi) theo hồ sơ tải; môi trường đo cách ly có cấu hình cố định; bộ dữ liệu chuẩn theo cỡ đã khai |
| `PS-02` Số câu / chi phí truy vấn tăng theo ngân sách đã duyệt, không N+1 ngoài dự kiến | M0 | M3 | PASS | chưa | EXTEND | 0/UNKNOWN → 0/PASS | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `PS-03` Độ sâu hàng đợi, tỉ lệ thử lại, tài nguyên trong ngân sách; tồn đọng xả trong hạn sau phục hồi | M0 | M0 | BLOCKED | chưa | EXTEND | = | BLOCKED: chưa có ngân sách độ sâu hàng đợi / tỉ lệ thử lại / hạn xả tồn đọng đã duyệt; phần "việc bền vững xử lý sau phục hồi" đã có ở RC-02 / RS-03 — cần: chủ duyệt ngân sách hàng đợi + hạn xả theo tải; hồ sơ tải + ngắt (thời lượng ngắt, tốc độ phát) chuẩn |
| `RL-01` Artifact phát hành trùng digest với artifact đã chạy kiểm bắt buộc, chữ ký hợp lệ | M0 | M3 | PASS | chưa | EXTEND | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `RL-02` Mọi phép kiểm bắt buộc được chạy và có bằng chứng hợp lệ; bỏ qua / một phần / rỗng không thành PASS đủ | M0 | M3 | PASS | chưa | REUSE | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `RL-03` Hồi quy nghiêm trọng đã biết không tái xuất hiện trong ứng viên thuộc phạm vi chứng nhận | M0 | M3 | PASS | chưa | REUSE | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `FP-01` Lỗi nghiêm trọng đã đóng có nguyên nhân gốc, test hồi quy và bằng chứng phân biệt trước / sau sửa | M0 | M3 | PASS | chưa | EXTEND | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `FP-02` Bằng chứng thiếu / hỏng / bị sửa không được nhận là PASS | M0 | M3 | PASS | chưa | REUSE | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |
| `FP-03` SelfFix chỉ sửa phạm vi được phép, kiểm lại độc lập; kế hoạch cũ / trái phép không gây hiệu ứng | M0 | M3 | PASS | chưa | REUSE | = | đủ bằng chứng M3, chờ chủ duyệt phạm vi / oracle (review) |

## Verifier đã chạy

| Thuộc tính | Vai | Trạng thái | Ghi chú |
|---|---|---|---|
| DI-01 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| DI-01 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| DI-01 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| DI-02 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| DI-02 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| DI-02 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| DI-03 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| DI-03 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| DI-03 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| TS-01 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| TS-01 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| TS-01 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| TS-02 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| TS-02 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| TS-02 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| TS-03 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| TS-03 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| TS-03 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RS-02 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RS-02 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RS-02 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RS-03 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RS-03 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RS-03 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| BC-01 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| BC-01 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| BC-01 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| BC-02 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| BC-02 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| BC-02 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| BC-02 | limit | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SM-01 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SM-01 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SM-01 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SM-02 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SM-02 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SM-02 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SM-03 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SM-03 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SM-03 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RC-01 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RC-01 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RC-01 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RC-02 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RC-02 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RC-02 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RC-03 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RC-03 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RC-03 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SI-01 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SI-01 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SI-01 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SI-01 | limit | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SI-02 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SI-02 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SI-02 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SI-03 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SI-03 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SI-03 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| SI-03 | limit | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| PS-02 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| PS-02 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| PS-02 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RL-01 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RL-01 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RL-01 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RL-02 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RL-02 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RL-02 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RL-03 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RL-03 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| RL-03 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| FP-01 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| FP-01 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| FP-01 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| FP-02 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| FP-02 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| FP-02 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| FP-02 | limit | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| FP-03 | positive | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| FP-03 | systematic | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| FP-03 | negative | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |
| FP-03 | limit | PASS | 1 ca: 1 qua · 0 trượt · 0 bỏ qua |

## Lượt trong sổ bằng chứng

| Tệp | run_id | Trạng thái lượt | Ca qua / tổng | sha256 tệp |
|---|---|---|---:|---|
| `packages/cli/test/stab-rl01-rl02-release.test.mjs` | `20261216T162706745Z-12c4930491d6fe34` | PASS | 6 / 6 | `908a2dc42278` |
| `packages/platform/test/stab-bc01-public-surface.test.mjs` | `20261216T162748823Z-a80230a1b9a31060` | PASS | 3 / 3 | `255e32af4bf8` |
| `packages/platform/test/stab-crash-durability.test.mjs` | `20261216T162812240Z-67864453833366da` | PASS | 6 / 6 | `755e68e4a371` |
| `packages/platform/test/stab-di02-idempotency.test.mjs` | `20261216T163039272Z-15875ec56851c787` | PASS | 3 / 3 | `bfb8cc4ff3be` |
| `packages/platform/test/stab-di03-data-invariants.test.mjs` | `20261216T163057929Z-d488321c42481311` | PASS | 3 / 3 | `15c03eaf1152` |
| `packages/platform/test/stab-fp01-failure-ledger.test.mjs` | `20261216T163114821Z-27e1e97629b8597c` | PASS | 3 / 3 | `d628947b3af3` |
| `packages/platform/test/stab-fp03-selffix-scope.test.mjs` | `20261216T163117083Z-73f020613f00192a` | PASS | 4 / 4 | `8d4c420af412` |
| `packages/platform/test/stab-ps02-query-budget.test.mjs` | `20261216T163129892Z-433579ec20990233` | PASS | 3 / 3 | `1bcfb8dc43ad` |
| `packages/platform/test/stab-rc01-restore.test.mjs` | `20261216T163151085Z-332bd4085c292249` | PASS | 3 / 3 | `0e83b448ed34` |
| `packages/platform/test/stab-rs02-connection-hygiene.test.mjs` | `20261216T163426583Z-55c6d0cc4c1f6370` | PASS | 3 / 3 | `97220e0c9ebf` |
| `packages/platform/test/stab-rs03-worker-isolation.test.mjs` | `20261216T163508209Z-cf5c47cfb3307f38` | PASS | 3 / 3 | `2e49841011c9` |
| `packages/platform/test/stab-si01-tenant-isolation.test.mjs` | `20261216T163735079Z-2254118361e0df58` | PASS | 4 / 4 | `0d557ae38a61` |
| `packages/platform/test/stab-si02-authorization.test.mjs` | `20261216T163807151Z-3023e69af6b7b67e` | PASS | 3 / 3 | `9e831b921f0c` |
| `packages/platform/test/stab-si03-revocation.test.mjs` | `20261216T163836113Z-3c21da9914f5dd7b` | PASS | 4 / 4 | `de9412a9febc` |
| `packages/platform/test/stab-sm01-migration-integrity.test.mjs` | `20261216T163852213Z-d7595c8d931a018a` | PASS | 3 / 3 | `3a0fadb92a14` |
| `packages/platform/test/stab-sm02-sm03-migration-runner.test.mjs` | `20261216T163914653Z-bf9f12dec31bbafd` | PASS | 6 / 6 | `031147d15a68` |
| `packages/platform/test/stab-sync-recovery-contract.test.mjs` | `20261216T164019204Z-414be527ce6d5fde` | PASS | 7 / 7 | `148f49bbfe3d` |
| `packages/platform/test/stab-ts-transaction.test.mjs` | `20261216T164044736Z-fec1f827382e0994` | PASS | 6 / 6 | `f26f43f29da9` |
| `packages/platform/test/stab-ts02-concurrent-transition.test.mjs` | `20261216T164107801Z-7336d36a7664d729` | PASS | 3 / 3 | `de674143cf1d` |
| `packages/testing/test/stab-fp02-evidence-integrity.test.mjs` | `20261216T164126403Z-8c6c884f90a1eae5` | PASS | 4 / 4 | `436e65b3af59` |
| `packages/testing/test/stab-rl03-regression-gate.test.mjs` | `20261216T164140043Z-b69ab438e8bd8e07` | PASS | 3 / 3 | `10f6d46aeb53` |

## BLOCKED có lý do (chưa kiểm được trong môi trường hiện có — không tính PASS)

| ID | Lý do | Cần | Từ |
|---|---|---|---|
| RS-01 | chưa có ngân sách heap / RSS đã duyệt cho tải và thời lượng xác định; đo xu hướng mà không có ngân sách thì không có oracle | chủ duyệt ngân sách heap / RSS theo hồ sơ tải; máy đo cố định (cùng cấu hình) để so giữa các lượt; hồ sơ tải chuẩn (số yêu cầu, thời lượng, cỡ dữ liệu) | 2026-12-16 |
| BC-03 | chứng nhận app cần chạy smoke nghiệp vụ của app thật (open-ketoan, open-cake) trên CSDL có dữ liệu, ghim đúng artifact lõi; repo app thuộc lane khác và chưa có bộ smoke dữ liệu được chủ duyệt | chủ duyệt danh sách app được chứng nhận + bộ smoke dữ liệu; môi trường có repo app (OPENSILK_KETOAN_DIR, OPENSILK_CAKE_DIR) + CSDL dữ liệu mẫu; T04.matrix-* chạy --strict trên cùng artifact | 2026-12-16 |
| PS-01 | chưa có SLO độ trễ / tỉ lệ lỗi đã duyệt, chưa có máy tải và cỡ dữ liệu chuẩn; p95 / p99 trên máy dev không phải bằng chứng | chủ duyệt SLO (p95, p99, tỉ lệ lỗi) theo hồ sơ tải; môi trường đo cách ly có cấu hình cố định; bộ dữ liệu chuẩn theo cỡ đã khai | 2026-12-16 |
| PS-03 | chưa có ngân sách độ sâu hàng đợi / tỉ lệ thử lại / hạn xả tồn đọng đã duyệt; phần "việc bền vững xử lý sau phục hồi" đã có ở RC-02 / RS-03 | chủ duyệt ngân sách hàng đợi + hạn xả theo tải; hồ sơ tải + ngắt (thời lượng ngắt, tốc độ phát) chuẩn | 2026-12-16 |

## Giới hạn đã biết (không tính PASS cho phần này)

- `DI-01` Thời điểm giết là thời gian thực: seed cố định lịch, không cố định điểm cắt
- `DI-01` Không kiểm sập Postgres / mất đĩa (cần môi trường riêng; RC-01 lo sao lưu)
- `DI-03` Chỉ tiền 0 chữ số lẻ, số tới 10^12; chưa sinh tiền nhiều chữ số lẻ / ngoại tệ
- `DI-03` Dòng âm hợp lệ theo R-MONEY-11 (giảm giá); oracle ban đầu sai ở điểm này và đã sửa theo hợp đồng
- `RS-02` Chưa huỷ yêu cầu từ phía khách (đóng socket HTTP giữa chừng) — chỉ lỗi và hết giờ phía CSDL
- `RS-02` Chưa đo cursor / handle tệp — chỉ kết nối CSDL
- `RS-03` Tiến trình API là tiến trình cha cùng máy, không phải máy chủ HTTP thật dưới tải
- `RS-03` Chưa giết B / cả hai cùng lúc (đã có ở RC-02: một dispatcher bị giết lặp)
- `BC-01` Chỉ mức CHỮ KÝ; hành vi khác nhau giữa hai bản cùng chữ ký cần chạy song song hai bản (tools/dien-tap/do-api.mjs) — chưa chạy
- `BC-02` Sổ nhận chọn handler theo type, KHÔNG theo version: gói version 2 của loại đã biết vào handler version 1 (ca known-gap; yêu cầu LANES §9.4)
- `SM-03` Chỉ đường tiến tiếp (sửa tệp); khôi phục bằng sao lưu thuộc RC-01
- `SM-03` Chưa ngắt tiến trình giữa hai tệp (sập thật) — mỗi tệp một giao dịch nên trùng với ca lỗi giữa lô
- `RC-01` Không có container có pg_dump ⇒ ca bị bỏ qua ⇒ BLOCKED, không PASS
- `RC-01` Chưa đo RPO / RTO theo ngân sách đã duyệt (chưa có ngân sách)
- `RC-02` Hiệu ứng ngoài CSDL (HTTP, tin nhắn) vẫn là ít nhất một lần — ngoài phạm vi (docs/uar/50)
- `RC-03` Chưa có chủ dữ liệu / epoch trong lịch sinh (đã có ở sync-inbox T12)
- `RC-03` Chưa phía GỬI bị ngắt (peer-delivery) — chỉ phía nhận
- `SI-01` runAction ngoài ngữ cảnh yêu cầu (việc nền, CLI) không gắn bizcity.tenant_id từ auth ⇒ RLS mở; cô lập chỉ còn ở repo (ca known-gap khoá hiện trạng; yêu cầu LANES §9.4)
- `SI-01` action-negative.test.mjs chạy bằng superuser (không DB_SET_ROLE) ⇒ ca "vượt đơn vị" ở đó chỉ chứng minh lớp repo, không chứng minh RLS
- `SI-03` Đường không phiên bản (extraAuthz không truyền version) giữ vai cũ tới 15 giây — hạn chưa được chủ duyệt (ca known-limit)
- `SI-03` Chưa kiểm phiên SSO mang perms trong vé (thu hồi có hiệu lực khi vé hết hạn)
- `PS-02` Trần tuyệt đối số câu / action chưa được chủ duyệt — chỉ khẳng định độ dốc
- `PS-02` Chưa phủ các danh sách của app (chỉ sổ chứng từ lõi)
- `RL-01` Khoá ký tạm của test, không phải khoá phát hành thật
- `RL-01` Chưa cài gói tgz đã nhận rồi so hành vi (chỉ băm + chữ ký)
- `RL-02` exec giả lập biên nhận — không chạy lệnh thật của từng bước (đã có ở release-gate.test)
- `RL-03` Chưa so lượt trên hai commit khác nhau (cùng cây tạm)
- `FP-01` Chưa chạy đối chứng đỏ/xanh (đưa lỗi trở lại) cho dòng sổ — dùng fl-doi-chung.json đã có
- `FP-01` Nguyên nhân gốc xác nhận bởi người duyệt, không kiểm được bằng máy
- `FP-02` Sổ cục bộ không ký: sửa manifest rồi ghi lại băm ở history.jsonl không bị phát hiện (ca known-limit). Ảnh chụp công khai cần chữ ký / CI độc lập trước khi tính mức evidence cao hơn LOCAL_REPORTED
- `FP-03` Kế hoạch không dùng-một-lần: chỗ lệch giống hệt quay lại trong hạn ⇒ áp lại được (known-gap, bàn giao lõi)
- `FP-03` Chưa có recipe F1 thật thứ hai; recipe thử thay recipe lõi

## Thay đổi catalog

- 0.1-draft (2026-12-16): Bản đầu: 30 ID, 5 pilot P1 (TS-01, TS-03, SI-01, SM-01, FP-02) có verifier ba vai; 25 thuộc tính còn lại chỉ có test nền (related).
- 0.2-draft (2026-12-16): P2 lát 1: verifier ba vai cho DI-01, DI-02, DI-03, TS-02, SI-02, SI-03 (+ known-limit), RC-02 — sập thật (SIGKILL) cho DI-01 / RC-02.
- 0.3-draft (2026-12-16): P2 lát 2: verifier SM-02, SM-03, RC-01, RC-03, BC-01, BC-02 (+ known-gap version); BC-03 BLOCKED có lý do; công cụ nhận khai blocked { reason, needs[], since }.
- 0.4-draft (2026-12-16): P2 lát 3: verifier RL-01 (chữ ký + băm, khoá tạm), RL-02 (judgeRuns + releaseCheck đầu-cuối), RL-03 (compareRuns trên lượt thật), FP-01 (sổ lỗi + trạng thái học), FP-03 (SelfFix thật + known-gap kế hoạch không dùng-một-lần).
- 0.5-draft (2026-12-16): P2 lát 4: verifier RS-02 (pool + pg_stat_activity), RS-03 (hai dispatcher con, chỉ một bị SIGKILL, thăm dò API), PS-02 (Bàn soi, độ dốc số câu); RS-01, PS-01, PS-03 BLOCKED có lý do (chưa có ngân sách / SLO đã duyệt). Công cụ: ngân sách --budget=quick|pr|deep, kiểm chữ ký ảnh chụp (namespace opensilk-stability). Hết P2: 30/30 có verifier hoặc BLOCKED có lý do.
- 0.6-draft (2026-12-16): ONE-SILK lát A: mỗi thuộc tính có trường silk (mã Trust Silk trust.*, phiên bản tri thức, tiêu đề, ý định ngắn, từ khoá vi/en, concepts / aliases Neuralese) — nguồn ánh xạ duy nhất; tệp docs/silk/trust.*.silk.md SINH từ đây (tools/stability-silk.mjs), không sửa tay. Mã thuộc tính giữ nguyên.
