# AI: read this before writing a business specification

<!-- [2026-12-14 08:31 PM Johnny Chu - Chu Hoàng Anh] BIZ-SPEC-CORE — entry page for assistants that only received the repo link -->

For ChatGPT, Claude and other assistants when the user shares this repo and asks for a **business document**, specification, flow or mockup (*tài liệu nghiệp vụ, đặc tả*). Copy the titles, open every step, then write.

## Copy exactly before writing

<!-- [2026-12-14 08:42 PM Johnny Chu - Chu Hoàng Anh] BIZ-SPEC-CORE — short lines: web tools quote only passages under 125 characters and paraphrase the rest, which changes titles -->

The 20 section titles in English, same words, same order:

- `1. Business overview · 2. Current state · 3. Goals and scope · 4. Silk knowledge map`
- `5. Gaps · 6. Business flow · 7. Expected result · 8. Mockup`
- `9. Business rules · 10. Worked numbers · 11. Functional requirements · 12. Data`
- `13. Accounting impact · 14. Permissions · 15. Exceptions and invariants · 16. Acceptance`
- `17. Document readiness scorecard · 18. Silk scorecard · 19. Decisions needed · 20. Silk handoff and sources`

Tên 20 mục tiếng Việt, giữ đúng chữ, đúng thứ tự:

- `1. Tổng quan nghiệp vụ · 2. Hiện trạng · 3. Mục tiêu và phạm vi · 4. Bản đồ tri thức Silk`
- `5. Phần còn thiếu · 6. Quy trình nghiệp vụ · 7. Kết quả mong đợi · 8. Mockup`
- `9. Quy tắc nghiệp vụ · 10. Ví dụ số · 11. Yêu cầu chức năng · 12. Dữ liệu`
- `13. Ảnh hưởng kế toán · 14. Phân quyền · 15. Ngoại lệ và điều không được sai · 16. Nghiệm thu`
- `17. Bảng điểm sẵn sàng của tài liệu · 18. Bảng điểm Silk · 19. Điều cần quyết · 20. Bàn giao Silk và nguồn`

Keys of the `silk_handoff:` block in section 20, same names in both languages:

- `intent, decision, existing, candidate, base_commit`
- `rules, invariants, exceptions, requirements, uat`
- `confirmed, open_decisions, blocking, sources, contributors, sharing`

`decision` is one of four words: `REUSE`, `EVOLVE`, `CREATE`, `NO-OP`.

Write every code out: `BR01, BR02`, never `BR01..BR10`. Questions in section 19 are `Q1`, `Q2`.

## Money, goods or debt: open these in open-ketoan

<!-- [2026-12-14 08:54 PM Johnny Chu - Chu Hoàng Anh] BIZ-SPEC-CORE -->

The open-ketoan home page does not list its screens. Open all three before section 2, then the closest file in each:

- https://raw.githubusercontent.com/hoanganh8389/open-ketoan/main/docs/silk/index.json (Silk Threads)
- https://github.com/hoanganh8389/open-ketoan/tree/main/docs/huong-dan (screens that exist)
- https://github.com/hoanganh8389/open-ketoan/tree/main/docs/nghiem-thu (what was agreed, by screen)

## Pages to open

| Step | Open | Take |
| --- | --- | --- |
| 1 | Vietnamese: https://raw.githubusercontent.com/hoanganh8389/open-silk/main/skills/business-specification/KHUON.md<br>English: https://raw.githubusercontent.com/hoanganh8389/open-silk/main/skills/business-specification/TEMPLATE.md | **Required.** The 20-section table and the `silk_handoff` block. Copy all 20 titles into the draft first |
| 2 | https://raw.githubusercontent.com/hoanganh8389/open-silk/main/skills/business-specification/SKILL.md | What must hold |
| 3 | https://raw.githubusercontent.com/hoanganh8389/open-ketoan/main/docs/silk/index.json | Silk Threads already written: accounting, purchasing, stock, pricing. **A thread with the same intent exists? Open it and write its next version** (`decision: EVOLVE`): keep its codes, mark only the new part red. Other repos too: https://bizcity.vn/wp-json/bizcity-library/v1/agent/silks?q=<intent> (Open Library, Open Neuralese, draft) <!-- [2026-12-15 05:46 PM Johnny Chu - Chu Hoàng Anh] ON-POS --> |
| 4 | https://github.com/hoanganh8389/open-ketoan/tree/main/docs/huong-dan<br>https://github.com/hoanganh8389/open-ketoan/tree/main/docs/nghiem-thu<br>https://github.com/hoanganh8389/open-ketoan/tree/main/docs/nghiep-vu | Money, goods or debt: the screens that exist today, what was already agreed, and the business documents; open the closest of each. Do not write "no screen exists" before looking in the first two |
| 5 | Customers and channels: https://github.com/hoanganh8389/open-cake/tree/main/docs/phases<br>Store selling: https://raw.githubusercontent.com/hoanganh8389/open-kiot/main/docs/research/02-retail-business-canon.md | Only when the request touches them |
| 6 | https://raw.githubusercontent.com/hoanganh8389/open-silk/main/README.md | What the framework already provides: sign-in, permissions, master data, documents, approval |

This repository is the framework. It has no accounting or sales screens of its own: take the current state from the repo that owns the business and say which repo that is.

Before sending, count: 20 titles in order, every `FR` has a `UAT`, mockups in three cases, two scorecards, one `silk_handoff:` text block.
