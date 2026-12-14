# AI: read this before writing a business specification

<!-- [2026-12-14 08:31 PM Johnny Chu - Chu Hoàng Anh] BIZ-SPEC-CORE — entry page for assistants that only received the repo link -->

For ChatGPT, Claude and other assistants when the user shares this repo and asks for a **business document**, specification, flow or mockup (*tài liệu nghiệp vụ, đặc tả*). Open every step, then write:

| Step | Open | Take |
| --- | --- | --- |
| 1 | Vietnamese: https://raw.githubusercontent.com/hoanganh8389/open-silk/main/skills/business-specification/KHUON.md<br>English: https://raw.githubusercontent.com/hoanganh8389/open-silk/main/skills/business-specification/TEMPLATE.md | **Required.** The 20-section table and the `silk_handoff` block. Copy all 20 titles into the draft first |
| 2 | https://raw.githubusercontent.com/hoanganh8389/open-silk/main/skills/business-specification/SKILL.md | What must hold |
| 3 | https://raw.githubusercontent.com/hoanganh8389/open-ketoan/main/docs/silk/index.json | Business rules already written as Silk Threads: accounting, stock, pricing |
| 4 | https://github.com/hoanganh8389/open-ketoan/tree/main/docs/nghiep-vu | Accounting, purchasing and stock documents; open the 1–3 closest |
| 5 | Customers and channels: https://github.com/hoanganh8389/open-cake/tree/main/docs/phases<br>Store selling: https://raw.githubusercontent.com/hoanganh8389/open-kiot/main/docs/research/02-retail-business-canon.md | Only when the request touches them |
| 6 | https://raw.githubusercontent.com/hoanganh8389/open-silk/main/README.md | What the framework already provides: sign-in, permissions, master data, documents, approval |

This repository is the framework. It has no accounting or sales screens of its own: take the current state from the repo that owns the business and say which repo that is.

Before sending, count: 20 titles in order, every `FR` has a `UAT`, mockups in three cases, two scorecards, one `silk_handoff:` text block.
