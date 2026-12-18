<!-- [2026-12-16 09:26 PM Johnny Chu - Chu Hoàng Anh] STAB-P0 (lane I) — Property-Based Stability: kế hoạch Lean + cách dùng. Nguồn: đặc tả OPENSILK-PROPERTY-STABILITY-LEAN v0.1-draft (chủ gửi 2026-12-16, chưa commit). -->
# Stability Maturity — kiểm thuộc tính ổn định trong Trust Engine

**Người đọc:** chủ và các lane trước khi thêm verifier hay chấm điểm ổn định hằng ngày.

Đây là một năng lực bổ sung của Trust Engine, **không phải engine thứ hai**. Không có runner, sổ bằng chứng, sổ lỗi, CSDL hay dịch vụ mới; không đổi trọng số T01–T09 và Trust Score.

| Tệp | Vai |
|---|---|
| [stability-properties.json](stability-properties.json) | catalog: 30 thuộc tính (10 nhóm × 3), invariant, owner, phạm vi, oracle, verifier, test nền tái dùng, giới hạn đã biết. **Không ghi PASS / FAIL.** |
| [stability-evidence-latest.json](stability-evidence-latest.json) | ảnh chụp công khai máy sinh: commit, sha256 từng tệp verifier, tên + trạng thái từng ca, run_id của lượt trong sổ bằng chứng, mức kỳ trước (để tính delta) |
| [STABILITY-MATURITY.md](STABILITY-MATURITY.md) | bảng người đọc, dựng tất định từ hai tệp trên; `pnpm test` chặn nếu sửa tay |
| `tools/stability-maturity.mjs` | `--run` (chạy verifier qua `recordCommand` của sổ bằng chứng) · mặc định dựng lại .md · `--check` |

Dùng lại: `checkResult` / `parseTap` của `tools/trust-scoreboard.mjs`, `recordCommand` / `verifyRun` của `@bizcity/testing/evidence`, `csdlMoi` / `csdlTrong` của `packages/platform/test/_csdl.mjs`, Event Engine, trình chạy migration, module golden. Không thêm phụ thuộc (fast-check chưa cần: năm pilot chỉ cần PRNG có seed 5 dòng).

## Luật chấm (rubric M0–M5 0.1-draft — chưa duyệt)

- Mỗi verifier có **vai**: `positive` (mã gốc đúng ⇒ qua), `systematic` (sinh từ seed / tham số hoá, đủ biến thể bắt buộc), `negative` (đột biến có chủ đích PHẢI bị bắt; bản gốc qua trên cùng kịch bản), `limit` (khoá một giới hạn đã biết — đổi hành vi thì phải xem lại).
- Mức bằng chứng tích luỹ: positive ⇒ M1, + systematic ⇒ M2, + negative ⇒ M3. **M4 / M5 chưa cấu hình** (cần cổng bắt buộc fail-closed, ≥ 3 lượt / 3 ngày trong 14 ngày, rồi bằng chứng gần vận hành).
- **Mức tính điểm = 0 tới khi chủ duyệt phạm vi + oracle** của thuộc tính: điền `"review": { "by": "<người duyệt>", "date": "YYYY-MM-DD" }` trong catalog, rồi `node tools/stability-maturity.mjs`. Bảng vẫn hiện "đủ bằng chứng Mn, chờ duyệt".
- Health: PASS khi mọi verifier PASS · FAIL khi có ca hỏng (FAIL mới làm mức về 0, không bị một lượt xanh sau che) · BLOCKED khi ca bị bỏ qua / thiếu · UNKNOWN khi chưa chạy, tệp verifier đổi sau lần đo, hoặc chưa có verifier.
- Điểm: maturity = 100·Σmức/(5·N), ready = 100·Σ(mức nếu PASS)/(5·N); cổng `NOT_CONFIGURED` tới khi chủ duyệt `mandatory`.

## Năm pilot P1 (đã chạy thật trên Postgres thử)

| ID | Tệp | Oracle độc lập | Đột biến phải bị bắt |
|---|---|---|---|
| TS-01 | `packages/platform/test/stab-ts-transaction.test.mjs` | mô hình đếm từ kế hoạch đã sinh | ghi bảng qua `db` ngoài giao dịch |
| TS-03 | cùng tệp | mỗi sự kiện đúng 1 hiệu ứng + 1 sự kiện con + `done` | ghi hiệu ứng ngoài `ctx.tx` ⇒ thử lại nhân đôi |
| SI-01 | `packages/platform/test/stab-si01-tenant-isolation.test.mjs` | ảnh chụp `(tenant_id, doc_ref)` bằng kết nối quản trị | tắt RLS ⇒ đầu đọc quên lọc lộ dữ liệu |
| SM-01 | `packages/platform/test/stab-sm01-migration-integrity.test.mjs` | dấu vân từ dữ liệu sinh trong JS | trim chuỗi · làm tròn tiền · NULL → rỗng |
| FP-02 | `packages/testing/test/stab-fp02-evidence-integrity.test.mjs` | "nhận là PASS" = `verifyRun` ok + complete + manifest PASS | bỏ kiểm băm artifact |

Chạy lại một phản ví dụ: `STAB_SEED=<seed> TEST_DATABASE_URL=… node --test <tệp>` (tệp FP-02 thêm `STAB_CASES=<n>`).

**Phát hiện khi viết pilot** (không phải lỗi đã xác nhận; gửi chủ mã ở LANES §9.4):

1. `doc_ref` đánh số theo đơn vị ⇒ cùng `doc_ref` có ở nhiều đơn vị. Ca "chéo đơn vị" chỉ có nghĩa khi `doc_ref` đích không có ở đơn vị người gọi; oracle phải khoá theo `(tenant_id, doc_ref)`.
2. `action-negative.test.mjs` chạy bằng superuser (không `DB_SET_ROLE`) ⇒ ca "vượt đơn vị" ở đó chỉ chứng minh lớp repo, không chứng minh RLS.
3. `runAction` gọi ngoài ngữ cảnh yêu cầu (việc nền, CLI) không gắn `bizcity.tenant_id` từ `auth.tenantId` ⇒ `bizcity_tenant_visible()` mở cho mọi đơn vị; cô lập chỉ còn ở repo / handler. Ca `known-gap` khoá hiện trạng.
4. Sổ bằng chứng cục bộ không ký: sửa manifest rồi ghi lại băm ở `history.jsonl` không bị phát hiện. Vì vậy ảnh chụp công khai chỉ ở mức **LOCAL_REPORTED** tới khi có chữ ký / CI độc lập.

## P2 PROTECT — verifier đã thêm
<!-- [2026-12-16 10:05 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 lát 1 (lane I) — bảng verifier P2, cùng luật ba vai như pilot -->

| ID | Tệp | Oracle độc lập | Đột biến phải bị bắt |
|---|---|---|---|
| DI-01 | `packages/platform/test/stab-crash-durability.test.mjs` | nhật ký ACK của tiến trình con bị SIGKILL | báo ACK trước commit |
| DI-02 | `packages/platform/test/stab-di02-idempotency.test.mjs` | ≤ 1 phiếu mỗi (đơn vị, khoá), lần thành công cùng docRef / người / nội dung | idempotency 'natural' + rơi mất khoá |
| DI-03 | `packages/platform/test/stab-di03-data-invariants.test.mjs` | BigInt trên chuỗi + ràng buộc bảng + dãy số liền | quên truyền dòng tiền |
| TS-02 | `packages/platform/test/stab-ts02-concurrent-transition.test.mjs` | bảng chuyển viết tay + lịch sử hoạt động | chuyển trạng thái đọc-rồi-ghi không khoá |
| SI-02 | `packages/platform/test/stab-si02-authorization.test.mjs` | bảng chính sách viết tay từ hợp đồng | khai nhầm quyền lập phiếu |
| SI-03 | `packages/platform/test/stab-si03-revocation.test.mjs` | SQL dòng vai còn hiệu lực | dùng phiên bản phân quyền cũ |
| RC-02 | `packages/platform/test/stab-crash-durability.test.mjs` | đúng một hiệu ứng + 'done' trong hạn 60 s | ghi hiệu ứng bằng kết nối tự commit |
| SM-02 | `packages/platform/test/stab-sm02-sm03-migration-runner.test.mjs` | một dòng log + một dòng sổ mỗi tệp, checksum giữ nguyên | bộ chạy quên ghi sổ |
| SM-03 | cùng tệp | dừng sạch tại tệp lỗi; tiến tiếp trùng CSDL mới | tệp lỗi có COMMIT giữa chừng |
| RC-01 | `packages/platform/test/stab-rc01-restore.test.mjs` | mô hình JS tại điểm sao lưu + Σ tiền = bảng tổng | pg_dump bỏ dữ liệu một bảng |
| RC-03 | `packages/platform/test/stab-sync-recovery-contract.test.mjs` | một hiệu ứng + một biên nhận, thứ tự nhận lần đầu trong subject | handler ghi bằng kết nối tự commit |
| BC-01 | `packages/platform/test/stab-bc01-public-surface.test.mjs` | hợp đồng semver viết tay trên chữ ký thật | bộ so bỏ kiểm chữ ký |
| BC-02 | `packages/platform/test/stab-sync-recovery-contract.test.mjs` | bảng hợp đồng bizcity_sync@1 viết tay | handler "bắt tất" |
| BC-03 | `stab-bc03-app-smoke` | app chủ duyệt (Q-STAB-4 A: personal-assets) trên hai thẻ phát hành mới nhất: bộ test của app (`tools/app-tren-ban-phat-hanh.mjs`) + smoke tạo → đọc lại → sổ → sao lưu → khôi phục cách ly → đối soát (`examples/personal-assets/test/smoke/restore.smoke.mjs`); cần container có pg_dump <!-- [2026-12-18 10:16 PM Johnny Chu - Chu Hoàng Anh] STAB BC-03 --> | lõi rỗng · một dòng mất sau khôi phục |
| RL-01 | `packages/cli/test/stab-rl01-rl02-release.test.mjs` | nhận ⇔ bộ nguyên vẹn + đúng chữ ký (khoá tạm) | cổng nhận bỏ bước chữ ký (giả mạo nhất quán lọt) |
| RL-02 | cùng tệp | bước pass ⇔ mọi lượt PASS, Σ bỏ qua + todo = 0; ĐẠT ⇔ mọi điều kiện SC-UC | bộ phán bỏ qua số ca bỏ qua |
| RL-03 | `packages/testing/test/stab-rl03-regression-gate.test.mjs` | ngữ nghĩa tập trên lượt thật của sổ bằng chứng | kết luận theo số đếm |
| FP-01 | `packages/platform/test/stab-fp01-failure-ledger.test.mjs` | luật chữ của sổ lỗi + verified chỉ từ biên nhận sạch | bỏ luật P vượt bằng chứng; nhận biên nhận dirty / stale |
| RS-02 | `packages/platform/test/stab-rs02-connection-hygiene.test.mjs` | 0 kết nối đang mượn + pg_stat_activity sạch sau khi lặng | mượn kết nối thô quên trả khi lỗi |
| RS-03 | `packages/platform/test/stab-rs03-worker-isolation.test.mjs` | chính sách subscriber + API thăm dò ≤ 2 s + hồi phục ≤ 20 s | đánh dấu "đã nhận" bằng kết nối tự commit |
| PS-02 | `packages/platform/test/stab-ps02-query-budget.test.mjs` | O(1) câu theo lực lượng (độ dốc 0), 0 nhóm n1 | đọc hoạt động kiểu N+1 |
| RS-01 · PS-01 | `stab-rs01-memory-budget` · `stab-ps01-latency-slo` | ngân sách / SLO chủ duyệt (approved_budget, Q-STAB-1/2 A) trên module golden; positive / systematic chỉ tính trên máy linux-ref (`sh tools/stab-linux-ref.sh RS-01,PS-01`), ngoài linux-ref ⇒ bỏ qua ⇒ BLOCKED <!-- [2026-12-18 09:05 PM Johnny Chu - Chu Hoàng Anh] STAB RS-01 / PS-01 --> | đột biến giữ ~4 KB heap mỗi lượt · chậm 10 % lượt · một lượt hỏng |
| PS-03 | `stab-ps03-queue-drain` | ngân sách chủ duyệt (Q-STAB-3 A) trên event outbox thật: phát 1 000 sự kiện, SIGKILL dispatcher, 10 s ngắt, khởi động lại; hạn xả ≤ 60 s, thử lại ≤ 1 %, hàng đợi ≤ số sự kiện, mỗi sự kiện đúng một hiệu ứng; positive / systematic chỉ tính trên linux-ref <!-- [2026-12-18 09:24 PM Johnny Chu - Chu Hoàng Anh] STAB PS-03 --> | đột biến 3 % hỏng lần đầu · việc 200 ms / sự kiện |
| FP-03 | `packages/platform/test/stab-fp03-selffix-scope.test.mjs` | bảng trạng thái ADR-0015 + phạm vi đơn vị + bảng bảo vệ | áp lỏng (bỏ băm + chạy lại phép kiểm) |

Bài học khi viết P2 (áp cho mọi verifier mới):

- **Ca negative phải kiểm LÝ DO bị bắt**, không chỉ "có phản ví dụ". Bản đầu của SI-02 / DI-02 "bắt" đột biến nhờ một lỗi khác (luật module chặn action `stab.*` tạo chứng từ `golden.*`), tức đột biến chưa từng chạy.
- **Oracle lấy từ hợp đồng, không từ trực giác**: DI-03 bản đầu coi dòng tiền âm là sai; R-MONEY-11 cho phép (dòng giảm giá), chỉ Nợ / Có cấm âm. Phản ví dụ đầu tiên là lỗi của oracle, không phải của lõi.
- `business_documents.status` là NHÓM trạng thái; trạng thái workflow ở `status_raw` (TS-02).
- <!-- [2026-12-16 10:17 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 lát 2 --> Sổ nhận đồng bộ chọn handler theo `type`, không theo `version` (BC-02 known-gap; yêu cầu LANES §9.4).
- <!-- [2026-12-16 10:31 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 lát 3 --> Kế hoạch SelfFix KHÔNG dùng-một-lần: chỗ lệch giống hệt quay lại trong hạn 15 phút ⇒ áp lại cùng kế hoạch chạy recipe lần hai (FP-03 known-gap; yêu cầu LANES §9.4). Phản ví dụ đầu tiên của FP-03 là lỗi bộ sinh ("sửa mẫu" một phần tử không đổi gì) — biến thể phải chắc chắn khác bản gốc.
- RC-01 cần container có `pg_dump`: `TEST_PG_CONTAINER=<tên> node tools/stability-maturity.mjs --run`; không có ⇒ ca bị bỏ qua ⇒ BLOCKED, không PASS.
- Thuộc tính chưa kiểm được trong môi trường hiện có khai `blocked: { reason, needs[], since }` trong catalog (không verifier) ⇒ bảng hiện BLOCKED + điều cần.

### Ngân sách chạy và chữ ký ảnh chụp
<!-- [2026-12-16 10:45 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 lát 4 -->

| Ngân sách | Lệnh | Chạy gì | Ghi bằng chứng |
|---|---|---|---|
| QUICK | `node tools/stability-maturity.mjs --run --budget=quick` | chỉ ca positive + negative, seed mặc định | không (chỉ báo, thoát 1 nếu hỏng) |
| PR | `node tools/stability-maturity.mjs --run` (mặc định) | mọi vai, seed mặc định của từng tệp | có |
| DEEP | `node tools/stability-maturity.mjs --run --budget=deep` | mọi vai × 5 seed cố định; ca hỏng / bỏ qua / thiếu ở một seed ⇒ không PASS; node chết khi khởi động (0xC0000409, chưa chạy ca nào, L-160) ⇒ chạy lại seed đó đúng một lần, bằng chứng giữ cả run_id lượt hỏng (`crash_run_id`) <!-- [2026-12-18 08:06 PM Johnny Chu - Chu Hoàng Anh] STAB L-160 --> | có, mỗi seed một lượt sổ |

Cần `TEST_DATABASE_URL` (CSDL thử cách ly) và `TEST_PG_CONTAINER` (RC-01). Ảnh chụp ký bằng `ssh-keygen -Y sign -n opensilk-stability` với khoá có trong `docs/trust/stability-signers` (namespace riêng, không dùng khoá / namespace phát hành). Công cụ chỉ kiểm: không chữ ký ⇒ UNSIGNED, chưa có người ký ⇒ NO_SIGNERS, đúng ⇒ VERIFIED (mức **LOCAL_SIGNED**), sai ⇒ BAD_SIGNATURE. `--run` xoá chữ ký cũ vì bằng chứng đã đổi. Agent không ký thay chủ.

### Trust Silk gốc (ONE-SILK lát A, nháp)

<!-- [2026-12-16 11:07 PM Johnny Chu - Chu Hoàng Anh] ONE-SILK lát A — 30 thuộc tính = 30 Trust Silk gốc theo chuẩn Silk chung -->
Mỗi thuộc tính trong catalog có trường `silk` (mã `trust.*`, phiên bản tri thức, từ khoá vi/en, concepts Neuralese). Đó là **nơi ánh xạ duy nhất**. 30 tệp `docs/silk/trust.*.silk.md` được **sinh** từ catalog bằng `node tools/stability-silk.mjs` (`--check` báo lệch), theo chuẩn `bizcity_silk_thread@1` hồ sơ `kind: trust` của bizcity-platform (nháp, chờ chủ duyệt). Mã thuộc tính (TS-01…) giữ nguyên; mã Trust Silk không phải capability_key. Độ trưởng thành không ghi vào sợi — đọc ở `STABILITY-MATURITY.md`. Công cụ Silk bản cũ đọc các tệp này sẽ báo ON-D2 (cố ý), nên PR platform phải merge trước.

## Phản biện đặc tả — chỗ đã làm gọn

- Không tạo `packages/testing/src/property/` hay thư viện PBT: năm pilot chưa có nhu cầu chung ngoài PRNG + vòng lặp phản ví dụ (≤ 15 dòng mỗi tệp). Tách helper khi tệp thứ hai cần thu nhỏ (shrink) hoặc corpus.
- Không đổi `bizcity_verification_run@1` và không thêm artifact property-report: lượt của sổ đã có run_id + JUnit; tên ca + trạng thái nằm ở ảnh chụp công khai. Thêm artifact khi cần seed / trace theo từng ca (P2).
- 25 thuộc tính chưa có verifier chỉ trỏ **test nền** (`related`), không được tính mức — test có sẵn chưa chứng minh thuộc tính (ví dụ phát hiện 2).
- Chưa đưa vào cổng phát hành (`mandatory` = false): chủ duyệt thuộc tính bắt buộc trước.

## Lộ trình

| Phase | Trạng thái | Cổng ra |
|---|---|---|
| P0 MAP | ☑ catalog 30 ID + công cụ + bảng máy sinh | ◐ chủ duyệt rubric / review từng thuộc tính |
| P1 DISCOVER | ☑ 5 pilot: positive PASS, systematic PASS đủ biến thể, đột biến bị bắt, replay theo seed, lượt trong sổ bằng chứng | đo chi phí: ~13 s cho 17 ca trên máy dev |
| P2 PROTECT | ☑ lát (1) DI / TS-02 / SI-02…03 · (2) SM-02…03 / RC / BC · (3) RL / FP-01 / FP-03 · (4) RS / PS; ngân sách QUICK / PR / DEEP; ký ảnh chụp (công cụ kiểm; chủ ký) — PR #772, #773, #774 + lát 4 | 30/30 verifier hoặc BLOCKED có lý do — **đạt** (26 verifier, 4 BLOCKED: BC-03, RS-01, PS-01, PS-03) <!-- [2026-12-16 10:45 PM Johnny Chu - Chu Hoàng Anh] STAB-P2 xong --> |
| P3 INHERIT | ☑ open-ketoan chạy bất biến SI-02 trên chính các action của app, lõi ghim `@bizcity/platform@0.9.4` (băm artifact), oracle + fixture của app; sợi trust `hoanganh8389/open-ketoan:trust.action-authorization` khai `derived_from` gốc `trust.authorization` — open-ketoan#1981 <!-- [2026-12-17 12:23 AM Johnny Chu - Chu Hoàng Anh] STAB-P3 xong (chủ chỉ đạo: tự hoàn thiện P3) --> | hồi quy lõi giả (bỏ kiểm quyền trong runAction đã cài) bị cổng app bắt — **đạt**: cổng PASS `20261216T171348137Z-b0d887bc2bf1923c`, hồi quy giả FAIL đúng lý do `20261216T171417870Z-868bae8a31678a3e`, cả hai trên commit sạch open-ketoan `9f1a1982c` (sổ bằng chứng của app, LOCAL_REPORTED). Mới một thuộc tính (SI-02) và một app; dùng lại đã kiểm chứng (CR4) BLOCKED chờ thư viện ký + đồng ý (Q-SILK-3) |

## Chấm hằng ngày

Đọc `STABILITY-MATURITY.md` và `stability-evidence-latest.json` trên `main` (có `commit`, `at`, `previous`). Đích phát hành chưa có lượt nào ⇒ UNKNOWN. Không cộng điểm từ README, mã chưa chạy, hay lượt trên commit khác.
