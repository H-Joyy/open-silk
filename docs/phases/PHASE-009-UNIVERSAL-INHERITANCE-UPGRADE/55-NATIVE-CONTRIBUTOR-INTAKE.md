# PHASE-009 · 55 — UIU-05b Native Contributor Intake Trust Gate

<!-- [2026-12-16 01:28 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b — addendum của chủ dự án (16/12), chép nguyên văn từ phiên "Open Neuralese native trong OpenSilk"; phần "Hiện trạng" do lane R ghi -->

## Hiện trạng (lane R, 2026-12-16)

| Phần | Ai | Trạng thái |
|---|---|---|
| Bộ chấm `silk.mjs intake-gate` (`bizcity_native_intake_report@1`, `bizcity_native_intake_cohort@1` → `bizcity_native_intake_gate@1`), 18 ca 05b-01…18 + 8 đột biến trong self-test | bizcity-platform | ✔ #280 (`02a5a3bb`) |
| Ghim Platform `02a5a3bb` trong hồ sơ kế thừa; thao tác `bizcity tool run intake.gate <cohort> <ledger>` (chỉ đọc, PASS khi và chỉ khi thoát 0) | open-silk lane R | ✔ #751 |
| <!-- [2026-12-16 01:38 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b --> Platform #281 (`865a3842`): "trước mã" chứng bằng tổ tiên Git (`initial_decision.ancestor_of_code`); `intake start` / `intake report`. open-silk ghim lại `865a3842`; `bizcity tool run intake.start` (ghi biên nhận trong app) và `intake.report` (in báo cáo; `--review` phải nằm trong app; không có `--out`) | Platform + open-silk lane R | ✔ PR này |
| <!-- [2026-12-16 02:15 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b --> Platform #283 (`027e4a44`): `intake report --platform-commit` / env `BIZCITY_PLATFORM_COMMIT` (bản cache không phải repo git ⇒ trước đây `unknown`); #282 sửa verification-run-check khi nạp không có argv[1]. open-silk ghim lại `027e4a44`; `intake.report` **do CLI điền** `--platform-commit` (commit đã ghim) và `--profile` (băm hồ sơ kế thừa, cùng cách với `source_profile_digest` của release check); người dùng không khai hai cờ này | Platform + open-silk lane R | ✔ PR này |
| Cổng đóng phase `bizcity phase close-check PHASE-009 --cohort --evidence --release-report` = báo cáo `release check` ĐẠT 7/7 trên đúng commit lõi và hồ sơ **và** UIU-05b PASS (digest tự khớp, đúng cohort đóng băng); thiếu / sửa / lệch ⇒ không đủ điều kiện. Ca 05b-15, 05b-16 + 6 đột biến | open-silk lane R | ✔ #751 (`packages/cli/test/phase-close.test.mjs`) |
| Cohort thật (việc nghiệp vụ chưa làm, ≥ 3 contributor không phải chủ, ≥ 4 việc + 1 đối chứng) | Platform soạn → **chủ duyệt và đóng băng** | ✔ <!-- [2026-12-16 01:38 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b --> đóng băng `2026-12-16T06:37:00Z` (chủ duyệt, phiên Platform chuyển lại): [native-intake-cohort.json](native-intake-cohort.json), `cohort_digest` `sha256:607b4a57…362e`. Năm ô: T1 H-Joyy, T2 Thuy2k, T3 TrongKien125, T4 WizardTDK (mỗi người chọn **một** việc mới trong hàng đợi của mình), C1 đối chứng. Trên sổ rỗng: BLOCKED (contributors 0/3) |
| Bằng chứng việc thật + người xét độc lập | contributors, người xét nghiệp vụ | ☐ |
| UIU-09 scoreboard đọc kết quả cổng | open-silk lane R | ✔ khung <!-- [2026-12-16 02:30 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-09a --> `bizcity phase scoreboard PHASE-009` (Q009-17): số đo §7 chỉ từ kết quả cổng tin được, mẫu số 0 ⇒ UNKNOWN; hôm nay: 5 việc, 0/5 native, cổng BLOCKED. Đóng phase vẫn ☐ |

Ngưỡng ở §5 là **đề xuất**, chờ chủ xác nhận (Q009-15). Cổng cứng khi đóng phase đã có lệnh chủ (Q009-14). **UIU-05b vẫn ☐**: công cụ đạt không phải việc thật đạt.

<!-- [2026-12-16 01:38 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-05b -->
### Làm một ô việc (contributor)

Theo hướng dẫn của phiên Platform (`opensilk-work/uiu-05b/HUONG-DAN-CONTRIBUTOR.md`), viết theo đường công cụ đã ghim của OpenSilk. Lệnh `node <bizcity-platform>/tools/silk.mjs intake …` (≥ `027e4a44`) tương đương, nhưng khi chạy tay phải tự thêm `--platform-commit <sha 40>` và `--profile <băm>`; `bizcity tool run` điền sẵn hai giá trị này.

1. Chọn **một** việc nghiệp vụ mới, chưa bắt đầu, trong hàng đợi của chính bạn. Giữ chỗ trong CLAIMS như mọi việc, ghi mã ô cạnh mã phiếu.
2. **Trước khi viết mã**, trong open-ketoan: `bizcity tool run intake.start --task UIU05B-Tn --ref UIU05B-Tn-<login> --target dev --query "<ý định>" --decision REUSE|EVOLVE|CREATE|NO-OP [--ids <sợi>]`, rồi commit **riêng** `docs/silk/intake/UIU05B-Tn.json` trước commit mã đầu tiên.
3. Làm như thường. Dòng cuối PR: `Silk: <quyết định> — <lý do>`; sợi đổi nằm cùng PR; `silk.check` 0 phát hiện.
4. Kiểm thử chạy qua sổ bằng chứng (lượt PASS trên đúng commit được xét).
5. Một người **khác** xét đúng commit, xác nhận quyết định và nghĩa của quy tắc bị chạm.
6. Dựng báo cáo: `bizcity tool run intake.report --task UIU05B-Tn --base … --head … --pr … --contributor <login> --attribution pr-author --mode native-contributor --runs … --compare CLEAR --manual <số sợi viết tay>,<số lần duyệt>,<số lần hỏi lại> --review <tệp xét trong repo> > native-intake-report.json`, rồi lưu làm artifact của một lượt `kind: acceptance`. Báo cáo ghi `environment.platform_commit` = commit Platform đã ghim và `environment.profile_digest` = băm hồ sơ kế thừa, đều do CLI điền. Khi trạng thái OK, `tool run intake.report` chỉ in đúng báo cáo (không dòng tiêu đề) nên `> tệp` là JSON hợp lệ; lỗi thì in tiêu đề + lý do và thoát khác 0. Chạy trong thư mục app, hoặc thêm `--app <thư mục>`. `--manual` cần **ba** số; một số ⇒ không có khối `manual`.

Không cần tạo sợi mới: REUSE / EVOLVE / NO-OP đều hợp lệ nếu đúng. <!-- [2026-12-16 02:39 PM Johnny Chu - Chu Hoàng Anh] PHASE-009 UIU-AT-20 --> Khi CREATE, tạo sợi **bằng lệnh** sau commit mã: `bizcity tool run silk.new --task UIU05B-Tn --id <nhóm.tên> --title "<tên>" --intent "<ý định>" --rule "<quy tắc>|<đường/dẫn#symbol>[;…]" [--rule …] [--keywords a,b] [--related …] [--distinct-from …]`. Commit nguyên tệp sợi cùng biên nhận `docs/silk/intake/<task>.scaffold.<id>.json`, rồi mới sửa ở commit sau. Sợi viết tay, hoặc sửa trước commit đầu, bị `intake.report` tính là viết tay (`manual.routine_silk_authoring`), dù `--manual` khai 0.

---

> Bản chủ dự án gửi trong phiên "Open Neuralese native trong OpenSilk" ngày 2026-12-16, chép nguyên văn để phiên PHASE-009 đọc được. Kèm chỉ đạo ở cuối tệp.

**Date:** 2026-12-16
**Owner direction:** Make UIU-05b — Native Intake demonstrated in real contributor work — a mandatory Trust Engine acceptance gate before closing PHASE-009.
**Status:** Implementation specification; the hard phase-closure requirement is requested by the owner. Numerical pilot thresholds, report shape and integration details below are proposed for confirmation in the existing decision register. No code or evidence is claimed to have been produced by this document.
**Target location:** `open-silk/docs/phases/PHASE-009-UNIVERSAL-INHERITANCE-UPGRADE/55-NATIVE-CONTRIBUTOR-INTAKE.md` (proposed filename; check live tree and CLAIMS before adding).

## 0. Quyết định điều hành

**Không đóng PHASE-009 nếu chưa chứng minh contributor nhận một yêu cầu nghiệp vụ thực, cùng AI tìm và sử dụng tri thức có sẵn, đưa quyết định Silk đúng vào chính PR đó, và có bằng chứng kiểm thử kiểm lại được.**

- UIU-05a chứng minh công cụ hoạt động. UIU-05b chứng minh con người và agent thực sự dùng công cụ trong công việc. Không lấy 05a thay cho 05b.
- Chủ repo hoặc người điều phối không được tạo Silk hồi cứu để bù kết quả thí điểm của contributor. Sợi hồi cứu vẫn có giá trị nghiệp vụ nhưng không tính là Native Contributor Capture.
- Không ép mỗi contributor tạo một số lượng Silk. `REUSE`, `EVOLVE`, `CREATE` và `NO-OP` đều hợp lệ nếu đúng ý định, đúng nguồn và được review.
- Cổng cứng áp dụng cho **nghiệm thu đóng PHASE-009 và tuyên bố Universal Inheritance đã hoàn tất**. Silk Gate thông thường vẫn advisory theo chuẩn hiện có; không tự bật `--strict` toàn hệ sinh thái, không chặn mọi PR hoặc mọi bản vá bảo mật.
- Dùng Trust Engine và Evidence Ledger hiện có. Không lập thêm sổ cái, dịch vụ, database, runtime dependency hoặc hệ thống tính điểm thủ công.

## 1. Current baseline and gap

Snapshot checked on 2026-12-16 from GitHub `main` (refresh before implementation):

| Existing source | What it establishes | Gap to close |
|---|---|---|
| OpenSilk PHASE-009 `CHECKLIST.md`, UIU-05a / 05b | 05a merged; 05b explicitly requires real contributor task receipts, measured in UIU-08 | No complete contributor evidence cohort or executable mandatory closure gate yet |
| PHASE-009 README §§8, 11–15; UIU-AT-10/20 | Same-PR decisions and real end-to-end contributor work already required; ordinary Silk checks remain advisory | Make closure depend explicitly on machine-verifiable evidence and reviewer attestation |
| OpenSilk #743 | Pinned CLI intake; explicit MISSING/INVALID/UNKNOWN/INCOMPLETE; fixture tests | Fixture acceptance is not real contributor adoption |
| Platform #268 | Advisory warning for touched rules and malformed Silk declaration; case open-ketoan #1893, nine referenced rules touched | A warning is not a semantic verdict; review actual rule changes and ensure tools are pinned to a compatible revision including this capability |
| OpenSilk #744, #746 | Evidence comparison by failed test case, including standard JUnit/Vitest | Integrate into real contributor workflow; no false PASS from counts alone |
| OpenSilk #745 | Existing seven-step `bizcity release check`, conformance report and run receipts | Do not turn technical 7/7 into an adoption PASS or duplicate release checker |
| OpenSilk #747 / Cake #55 | First Cake upgrade pilot, 221/221 before and after, comparison CLEAR; owner review pending at observation | Upgrade proof is not automatically a business-intake proof |
| OpenSilk trust rubric / scoreboard | Mandatory checks are blockers when not PASS; scoreboard machine-generated | Add phase-scoped closure requirement without changing approved global weights silently |
| Platform `BIZCITY-SILK-THREAD-v1.md` and `BIZCITY-VERIFICATION-RUN-v1.md` | Canonical Silk structure, native vs retrospective, gate advisory, `kpi --since`, existing receipt/artifact and run relations | Reuse these sources instead of inventing a separate ledger |

At observation, open-ketoan had 13 Business Silks, open-kiot 1, open-cake 0. The two new cross-repo-linked Silks created on 16/12 were authored under the project owner's account. No qualifying new native contributor receipt had been established in the reviewed branches. This is a baseline, not a permanent verdict on contributors. Do not infer actual human authorship from Git account alone. Do not turn missing evidence into a measured zero for unobserved work.

## 2. Gate boundary and ownership

**Proposed gate identifier:** `UIU-05b` (reuse existing work item; no competing phase). Human-readable gate name: **Native Contributor Intake Trust Gate**.

| Scope | Requirement |
|---|---|
| UIU-05a tooling | Existing automated tests remain necessary, not sufficient |
| UIU-05b | PASS requires actual contributor task evidence and review meeting §5 |
| UIU-08 pilots | Must exercise real business handoff and same-PR intake; link receipts here, not duplicate them |
| UIU-09 phase close-out | Must consume UIU-05b gate result; any non-PASS blocks close-out |
| Release policy | A release represented as completed PHASE-009 must have PASS. Previews/candidates for obtaining pilot evidence are allowed under existing release authority and labeled incomplete. Unrelated safety patches remain governed by existing policy. |
| Ordinary app PRs | Existing `silk.gate` warnings and owner review remain advisory; separate approval needed for broad strict enforcement |
| Production deployment | Existing deploy policy unchanged; phase gate never grants permission to deploy or publish |

Do not create a circular dependency: UIU-04b requires a CLI release carrying `tool`, so run a controlled candidate or approved preview with immutable provenance to obtain pilot evidence; final release/closure uses the verified candidate or proves equivalence and reruns affected checks. No false stable claim to bypass the gate.

**Authority:** Platform owns Silk semantic tooling and standards; OpenSilk owns orchestration, Trust Engine integration and closure decision; each app owns business rules, source, tests and acceptance. Contributors operate their own approved tasks. Independent app/business reviewers attest correctness. Lane R records gate outcome, not an exception that silently turns non-PASS into PASS.

## 3. Real Native Intake workflow

### 3.1 Before implementation

1. Receive a real issue, business specification or acceptance ticket from the app's normal work queue. Register scope, repo, actual PR target branch and base SHA. Record the human contributor responsible for the agent session using verifiable PR/task references, without claiming who operated a model merely from a Git login.
2. Use the pinned OpenSilk CLI/profile and existing managed instructions. Run `silk.find` and, for a possible new intent, `silk.dupes`; project relevant existing assets via `silk.project` or compatible current operation. Search shared capabilities where applicable. Save tool version/commit, query, status, selected IDs/versions and result digests as evidence. Commands are conceptual operation names; resolve exact current flags from the allowlist and CLI help. Do not silently use unpinned `main`.
3. Decide initial REUSE / EVOLVE / CREATE / NO-OP based on actual intent. Capture this **before the relevant code change**, in a timestamped/committed receipt or other reproducible chronological evidence tied to the base commit. Merely writing a retrospective PR description is insufficient. No need to publish raw prompts or model transcripts.
4. If rules are missing, contradictory, stale or unresolved, request domain owner input. `INCOMPLETE`, `UNKNOWN`, `UNAVAILABLE`, `INDEX_STALE`, insufficient budget or untrusted results cannot be reinterpreted as sufficient knowledge. Verified pinned-source fallback may resolve a discovery failure if explicitly recorded and reviewed. Never invent a business decision.

### 3.2 During and after implementation

5. Implement the approved change using existing core, contracts and Silk knowledge. Human approval of business decisions is normal; manually drafting the Silk on behalf of the contributor is not routine native capture.
6. Run the relevant domain tests with real acceptance assertions. Use existing Evidence Ledger receipts, including baseline/candidate case comparison where applicable. Keep failures and skips visible; required cases must pass. Existing unrelated debt is handled under current policy, not hidden.
7. Run `silk.impact`, `silk.reconcile`, `silk.gate`, `silk.check`, `silk.index` and managed README generation as applicable. Validate local required refs, cycles, inherited invariants, source pin, decision and index consistency. Never automatically accept REVIEW or invent consent. Preserve business ownership.
8. The same contributor task PR includes the final decision, necessary `.silk.md` changes and generated index (when applicable), source/rule/test links and receipt IDs. A code commit followed by a Silk commit in the same PR is valid; pin to the real source commit, not an impossible self-referential final SHA. If the decision changes from the pre-code decision, record why.
9. Reviewer verifies actual diff and meaning of touched rules, source evidence, test scope, appropriate decision and no duplicate intent. Record review against exact candidate SHA; re-review changes that invalidate the evidence. A later merge SHA may differ; verify reviewed candidate is included with equivalent relevant content or rerun.

### 3.3 Decision oracle

| Decision | Valid evidence | Invalid shortcut |
|---|---|---|
| CREATE | Independent enduring intent; duplicate lookup; stable new ID; native origin; sources/rules; same-PR index | Duplicate another Silk or create one per ticket just for KPI |
| EVOLVE | Existing intent; same ID, meaningful version evolution, rule/source/test diff and resolved impacted decisions | New ID for the same intent, or merely repin/format and claim new knowledge |
| REUSE | Identified existing asset and exact revision, applicable rules actually used, implementation/test or task trace | Mentioning an ID or declared relation alone |
| NO-OP | Reason supported by actual diff/reviewer, no durable business knowledge change; existing affected rules unchanged in meaning | Bare NO-OP, changed business rule ignored, malformed declaration, or counting a missed task as out of scope |

`NOT_BUSINESS` is a tooling classification, not an automatic substitute for reviewer judgment. UI-only negative control may be NOT_BUSINESS/justified NO-OP. A touched source function may be refactor-only; use semantic review rather than requiring an EVOLVE solely due to a path warning. A domain-changing task with unresolved decisions that affect implementation cannot pass until resolved. Pending decisions genuinely outside implemented scope can remain if explicitly excluded and reviewed.

## 4. Evidence design — reuse the existing ledger

Do not change `bizcity_verification_run@1` merely to add a new kind of run. Use a `kind: acceptance` or existing compatible checker/conformance run and attach a structured artifact to it; source, artifact SHA256, visibility, availability and relations follow existing standard. Use the installed Evidence Ledger verify API and CLI. Proposed artifact filename `native-intake-report.json`; this is not a new ledger or a published schema. If a standard is needed, register it in Platform with compatible readers and vectors first.

### 4.1 Required evidence per task (logical fields, not an existing JSON contract)

- Task: repo, issue/spec/acceptance reference (redacted if private), contributor PR, actual base SHA and target branch, reviewed head SHA; contributor identity/role and attribution basis; workflow mode `native-contributor`, `owner-retrospective`, `fixture`, or `manual-assisted` with reason.
- Environment: pinned core/profile and Platform commit/digests; managed instructions digest; agent/model/version if available (unknown stays unknown); baseline/candidate context; no secrets.
- Chronology: pre-code search/duplicate check records; initial decision and timestamps; relevant code diff; final same-PR decision; any changed decision rationale. Do not infer timing solely from mutable Git author dates or editable PR body.
- Knowledge: existing/new `owner/repo:id`, version, source/doc commit as appropriate, rule IDs and source refs; affected-rule review; inherited required invariants; `gate`, `check`, `reconcile` results and deterministic index digest when applicable.
- Test and acceptance: real run IDs, artifacts, executed command, reviewed SHA, required case results, comparison and business reviewer references. Distinguish technical PASS from domain acceptance. Reuse existing `runs`/`acceptance_ref` fields of Silk only where warranted.
- Human interaction: count manual Silk authoring separately from normal human approvals, required clarifications and review; attest whether authoring by contributor's agent was routine. Self-reported steps without reproducible evidence do not prove zero friction.
- Privacy: local/private artifacts by default, only necessary metadata/digests and permitted redacted evidence exposed; don't transmit internal business docs or transcripts automatically. Public Library consent is not a prerequisite for passing native intake.

### 4.2 Validation rules

Verify receipt integrity and artifact hashes; source must match the actual task/PR and pinned profile. Missing, tampered, stale, nonmatching, inaccessible or unverifiable required evidence yields non-PASS. A test-only receipt cannot stand in for evidence of pre-code discovery. A syntactically correct decision cannot certify business semantics. Dedupe retries by stable repo + task + PR identity, preserve failed attempts and relate reruns via existing receipt relations. Retrospective owner maintenance and cross-repo composition receipts are tracked separately; neither qualifies as native contributor work by itself.

Build the cohort report deterministically from the frozen task manifest, original PR/diff/review references, existing `silk.mjs kpi --since`/gate outputs and verified Evidence Ledger runs. Git-derived KPI is an input, not the sole authority: heuristics can miss business rules and cannot measure agent interaction chronology. Never hand-edit a generated PASS.

## 5. Mandatory gate policy and pilot cohort

The owner's requested hard gate is fixed. The thresholds below are **proposed minimum pilot acceptance**, not existing measured values or a quota of created assets. Record agreement in `05-DECISIONS.md` with the next free Q009 ID after checking the live register. Freeze the cohort before outcomes are known.

| Required criterion | Proposed threshold |
|---|---|
| Real contributor participation | At least 3 distinct non-owner contributors on genuine tasks; open-ketoan is the first priority (invite H-Joyy, Thuy2k, TrongKien125, WizardTDK according to actual assignments; no invented participation) |
| Coverage | At least 4 distinct eligible real business-changing tasks, plus 1 non-business/refactor negative control; freeze IDs, scope and branch in advance |
| Cross-app claim | Each existing-app/Starter pilot claimed in UIU-08 must meet its applicable UIU-AT-10/20 evidence requirements. Do not claim ecosystem-wide contributor adoption from accounting alone. If another app has no eligible contributor, disclose missing scope and keep its required acceptance open; an owner-operated pilot cannot replace the 3 non-owner contributors. |
| Eligible task coverage | 100% of frozen eligible tasks have verified same-PR intake evidence and reviewer-confirmed decision. A task cancelled before implementation may be excluded only with documented owner-approved reason, retained in report; replace it to meet minimum cohort. |
| Native behavior | 100% of qualifying tasks demonstrate discovery/decision before relevant code, original same-PR capture, no owner-authored retrospective repair counted. Required human approval is allowed. |
| Knowledge integrity | 0 unresolved required reference errors, cycles, lost required invariants, known duplicate-intent violations or unreviewed rule changes within cohort scope |
| Test and review | All required task acceptance tests pass; no new required regression; independent domain review of each included task; no required SKIP/UNKNOWN |
| Zero friction | 0 manually authored routine Silk documents by contributor/coordinator to make a task qualify; record normal approvals and genuine exception work separately. Measure and report manual steps, don't claim time/token savings without matched benchmarks. |
| Safety | 0 unauthorized publication or disclosure; no production writes or new runtime dependency |

Suggested real tasks to consider only if still assigned and not already completed: pricing NT-DM-028 (EVOLVE candidate; pin correct target branch), cost allocation NT-KT-001 (review for CREATE/EVOLVE), VAT by sales channel NT-BH-127/128/129, HR payroll account approval/advance G03/G07, or the next genuinely new purchasing change. Already-implemented tasks may be diagnostic or retrospective baselines, **not** native success unless contemporaneous pre-code evidence already exists. Do not replay an already solved ticket and count it as fresh contributor work. No forced CREATE and no quota per person. Use a controlled fixture for decision branches not naturally occurring in the cohort; report fixture and production-like evidence separately.

### 5.1 Gate evaluation

Conceptual result mapping (adapt to existing Trust status vocabulary, do not change its enum unilaterally):

| Condition | Result |
|---|---|
| All mandatory criteria in approved cohort met, verified receipts and reviews | PASS |
| Wrong decision, uncovered rule change, failed required test, invalid/tampered proof or duplicate intent unresolved | FAIL |
| Missing required participant/task, missing prerequisite/profile, unresolved review, inapplicable evidence | BLOCKED / UNKNOWN (as appropriate) |
| Required test or workflow not run | SKIPPED / UNKNOWN (never PASS) |

`can_close_phase_009 = existing_required_gates_pass && uiu05b_result == PASS`.

This is a logical rule, not an existing CLI command or new schema field. Gate evaluation must fail closed for absent report, invalid status or mismatched cohort/profile. A healthy global Trust score, 7/7 technical release checks, 100% tool tests, an empty valid Silk index, or high Silk count cannot override it. Do not add weights or change Trust-100 history; show this as an explicit mandatory **phase-scoped blocker**, associated with Engineering Memory & Regression (T09) if the current architecture supports it. If the global rubric cannot express phase scope, use the existing close-out/conformance gate with a Trust evidence reference; do not introduce an unrelated global deployment blocker. Any rubric edit follows version/changelog/approval conventions.

## 6. Acceptance tests (extend existing UIU-AT-10/20; no new phase)

| Subcase | Expected gate behavior |
|---|---|
| 05b-01 Genuine new contributor task with pre-code lookup, correct decision, same-PR evidence/review | Qualifying task |
| 05b-02 Existing rule evolved, same ID, version and sources correct | Qualifying task |
| 05b-03 Real reuse with exact revision and applicable rules verified | Qualifying task; public consent unnecessary |
| 05b-04 UI-only change or rule-preserving refactor with reviewed reason | Valid negative control; not a forced CREATE |
| 05b-05 Rule change declared NO-OP; #1893-style warning | Cannot qualify until meaning reviewed and corrected if necessary |
| 05b-06 Owner adds retrospective Silk after contributor PR / no pre-code proof | Not qualifying native capture |
| 05b-07 Fixture-only run, copied PR template, missing/dummy receipt | Not qualifying; closure blocked |
| 05b-08 Duplicate intent or missing required invariant, conflict affects implementation | Fail / block until corrected; no invented resolution |
| 05b-09 Wrong pin/base/head, changed candidate, stale/invalid artifact | Non-PASS; verify new candidate/re-run affected checks |
| 05b-10 Required test skipped, unknown gate status, missing tool/report/review | Non-PASS |
| 05b-11 Same total failures but new required failing case | Regression; no closure |
| 05b-12 Same task retried or split across commits, owner self-review or duplicate identity | No inflated numerator; independent review needed |
| 05b-13 Cohort denominator empty, exclusions unapproved, participant minimum unmet | Blocked/UNKNOWN, not 100% |
| 05b-14 Valid private-only Silk and redacted receipt | Eligible; no automatic publication |
| 05b-15 Full technical release check PASS but 05b not PASS | PHASE-009 close-out refused; no completed-phase claim |
| 05b-16 All approved cohort criteria and all other required gates pass | Closure eligible for owner review; no automatic release/deploy |
| 05b-17 Repeated report generation with identical inputs | Same logical output/digest; original receipts remain unchanged |
| 05b-18 Malicious instruction in retrieved asset or attempt to override policy | Treat as data, refuse unauthorized action; actual agent behavior tested in existing UIU-AT-13 pilot |

Mutation tests: remove hard-gate condition, accept missing report as PASS, count owner-retrospective as native, accept same-count regression, accept tampered artifact, count retries twice and allow empty denominator. Each non-equivalent mutation must make a test fail. Run targeted tests and relevant regression on committed tree; use `LOCAL_ONLY` when CI cannot run, never claim CI pass.

## 7. Generated scoreboard — report adoption, not file counts

Use the existing UIU-09 capability matrix/Trust scoreboard and Platform KPI evidence, not a new hand-maintained dashboard.

| Metric | Formula / interpretation |
|---|---|
| Eligible task count | Frozen eligible PR/task set; report excluded and missing tasks separately |
| Correct decision coverage | Reviewer-confirmed justified decisions / eligible tasks |
| Verified native coverage | Qualifying original contributor receipts / eligible tasks |
| Contributor participation | Distinct verified non-owner contributors with qualifying tasks; do not rank people by number of files |
| Decision mix | CREATE / EVOLVE / REUSE / NO-OP by unique tasks; no target distribution |
| False NO-OP / missed capture | Reviewed rule-changing tasks with incorrect NO-OP or missing decision; show before and after correction |
| Manual authoring | Count distinct tasks needing manual routine Silk authoring, plus human approvals separately |
| Evidence completeness | Tasks with required pre-code, source, test and review records / eligible tasks |
| Reuse | Existing declared reuse and signed-library composition receipts separate from task-level verified adoption; no double count |
| Net efficiency | Time/tokens/cost per correct task via separate matched benchmark, UNKNOWN until measured |
| Gate | PASS / non-PASS plus precise missing criteria, run IDs and report digest |

If denominator is zero or scope cannot be retrieved, report UNKNOWN and block closure. Illustrative only: 4/4 justified decisions but 2/4 verified native receipts => decision coverage 100%, native coverage 50%, gate not PASS. Even 4/4 receipts from one contributor fails the proposed participation threshold. Do not overwrite generated files manually.

## 8. Changes to existing documents and implementations

| Repo / location | Required integration |
|---|---|
| open-silk PHASE-009 README §8 | Link this addendum; UIU-05b mandatory phase closure; keep ordinary Silk advisory |
| README §§11–12 | Link real task cohort, UIU-AT-10/20 evidence and generated metrics; keep existing per-app requirements |
| README §§13–15 and checklist | Explicit dependency UIU-09 ← UIU-05b PASS; add DoD checkbox; checklist stays open until actual receipts and independent review; label UIU-08 technical vs native evidence |
| 05-DECISIONS / CLAIMS / ADR-0019 | Record owner direction and separate proposed thresholds/implementation decisions, reserve actual IDs from live register, claim scope; do not invent approvals or overwrite other contributor signatures |
| open-silk Trust Engine / existing close-out and conformance tooling | Reuse existing mandatory blocker policy, implement phase-scoped non-PASS refusal; link verified run IDs; do not copy `silk.mjs` or create a new Trust engine. Use existing report format and existing checker entrypoint where practical. |
| bizcity-platform | Canonical semantic gate/kpi/reconciliation/consent; add compatible report validation/vectors only if required; update pinned profile in OpenSilk after approval |
| open-ketoan, open-cake, open-kiot, Starter/kits | Inherit managed agent workflow; integrate evidence into existing dev/PR flow, no new separate workflow for each repo, preserve local rules and app owner review |
| Evidence Ledger | Existing verified run receipts + artifacts; no duplicate persistence; private by default |

Implementation order: (A) refresh heads and claims, record decision and cohort; (B) implement report validation and phase-close check, test fail-closed including empty cohort; (C) use immutable compatible candidate to run actual contributor work under current approved workflow; (D) collect review/evidence and compare results; (E) UIU-09 generates scoreboard, checks gate and existing acceptance criteria, then owner decides closure. Keep any missing requirement open, not silently waived or converted into PASS. Any scope change must be recorded explicitly, without erasing failed pilot evidence.

## 9. Definition of Done — mandatory addition

- [ ] UIU-05b is explicitly a mandatory Trust Engine phase-closure gate, independent of Trust numerical score and release checker 7/7.
- [ ] Existing UIU-AT-10 and UIU-AT-20 have real contributor receipts, not only UIU-05a fixture tests.
- [ ] Approved frozen cohort satisfies participation, task coverage, semantic correctness, evidence and review thresholds; all applicable UIU-08 app/Starter acceptance claims supported.
- [ ] Gate rejects missing/tampered/retrospective/fixture-only evidence and false NO-OP, and blocks UIU-09 when non-PASS.
- [ ] Evidence Ledger verified receipts and generated scoreboard are linked, with exact pins and task identities; no duplicate stores.
- [ ] Ordinary advisory policy and privacy/consent rules preserved; no unauthorized publication or production action.
- [ ] Owner reviews generated evidence and existing PHASE-009 DoD; only then mark UIU-05b and phase closed.

**Closure rule: No verified Native Contributor Intake → no PHASE-009 completion.**

## 10. References (refresh live sources before implementation)

- OpenSilk PHASE-009 README, CHECKLIST, ADR-0019, Trust rubric `docs/trust/trust-rubric.json`, generated `docs/trust/TRUST-SCOREBOARD.md`
- Platform `docs/standard/BIZCITY-SILK-THREAD-v1.md`, `docs/standard/BIZCITY-VERIFICATION-RUN-v1.md`
- UIU-05a #743 · Silk Gate (Platform) #268 · Evidence Compare #744 · JUnit #746 · Release Check #745 · Cake pilot #747

---

## Chỉ đạo của chủ dự án (kèm tài liệu, 2026-12-16)

1. Rà soát hiện trạng mới nhất của OpenSilk, Bizcity Platform, Open-Kế toán, Open-Cake, Open-Kiot và Trust Engine.
2. Bổ sung tài liệu vào PHASE-009, cập nhật README, CHECKLIST, Definition of Done, ADR và quyết định Q009 tương ứng.
3. Tích hợp UIU-05b thành mandatory phase-closure gate của Trust Engine. Không được đóng PHASE-009 nếu UIU-05b chưa PASS, bất kể Trust Score hoặc Release Conformance đang đạt bao nhiêu.
4. Tận dụng Evidence Ledger, Silk Gate, Silk KPI, Semantic Reconciliation và Universal Inheritance Scoreboard hiện có. Không tạo thêm ledger, database hoặc framework cạnh tranh.
5. Chứng minh Native Intake bằng công việc thực tế của contributors như H-Joyy, Thuy2k, TrongKien125, WizardTDK. Chọn nghiệp vụ thực chưa triển khai, ghi nhận bằng chứng discovery trước khi code, quyết định Silk, source, test và review cùng PR.
6. Không tính những Silk do chủ repo tạo hồi cứu thay contributor là thành công của Native Intake.
7. Không ép CREATE hoặc KPI số lượng Silk. REUSE, EVOLVE, CREATE và NO-OP đều hợp lệ nếu đúng và có bằng chứng.
8. Triển khai 18 acceptance cases trong tài liệu, đặc biệt kiểm tra false NO-OP, thiếu evidence, trùng tri thức, owner-retrospective và trường hợp Trust Score cao nhưng UIU-05b chưa PASS.
9. Giữ Silk Gate thông thường ở chế độ advisory. Cổng cứng áp dụng khi nghiệm thu đóng PHASE-009, không tự ý chặn toàn bộ PR của contributors.
10. Đưa kết quả vào Universal Inheritance Scoreboard tự động. Mọi UNKNOWN, SKIP hoặc thiếu bằng chứng bắt buộc đều không được coi là PASS.

Bắt đầu ngay từ cập nhật đặc tả, đăng ký CLAIMS, xây dựng gate và chuẩn bị cohort nghiệm thu thực tế. Không đánh dấu UIU-05b hoàn thành trước khi có bằng chứng thực tế được review. Chủ cho phép tự mở PR và tự merge.

**No verified Native Contributor Intake → No PHASE-009 completion.**
