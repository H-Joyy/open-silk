---
name: business-specification
description: Write a complete business specification (PDF plus Markdown) for an accounting-connected feature from a link to any OpenSilk repository (open-silk, open-ketoan, open-cake, open-kiot or an app built on them) - current state, flow, mockups with missing parts in red, rules, worked numbers, requirements, acceptance cases, scorecards and a handoff for developers. Use when the user shares a repo link and asks for a business document, specification, BRD, flow or mockup, or says "tạo tài liệu nghiệp vụ", "viết đặc tả". Reading the web is enough, nothing to install.
---

<!-- [2026-12-14 08:31 PM Johnny Chu - Chu Hoàng Anh] BIZ-SPEC-CORE — the standard comes from the framework; every app repo links here -->

# Write a business specification from an OpenSilk repo

The user is an accountant, shop manager or owner. They paste one repo link and one sentence. You do the rest and return **a PDF plus the same content in Markdown**, in **the language they wrote in**. They do not need to know GitHub, Silk or code. If something is unknown, still deliver a draft that names the assumption and the decision needed.

## 1. Open the template first

| Document language | Template |
| --- | --- |
| Vietnamese | https://raw.githubusercontent.com/hoanganh8389/open-silk/main/skills/business-specification/KHUON.md |
| English or other | https://raw.githubusercontent.com/hoanganh8389/open-silk/main/skills/business-specification/TEMPLATE.md |

Copy all 20 section titles into your draft before writing. If your web tool returns only a summary, ask it again: "Copy the 20-row section table word for word."

## 2. Read the sources

Start with the repo in the link, then the repos that own the business involved: the table "Which repo holds what" in the template. **Anything touching money, stock or debt also reads open-ketoan**, whichever link was pasted. For each source, record the repo and commit.

A Silk Thread with the same intent already exists? Write its **next version**: keep its codes, continue the numbering, mark only the new parts in red, do not ask again what is decided.

## 3. What must hold

1. **Red means one thing: to be added or changed.** What already exists is not red.
2. Flow and mockups are **drawn**, with sample data, in three cases: normal, **missing data**, **no permission**. Label them "Proposed mockup, not a screenshot of the current screen".
3. Unbroken chain: Silk → rule `BR01` → requirement `FR01` → mockup → acceptance `UAT01`. Write every code in full.
4. Numbers can be recalculated; debits equal credits.
5. Look in the repo before asking. Never decide for the business owner; an open question about accounting, law or data **blocks** readiness, whatever the score.
6. **Do not invent** Silk IDs, versions, commits, screens or functions. Not found: write `NOT_FOUND` and where you looked.
7. "Rediscovery cost saved" is "Not measured" unless there is a real measurement.
8. Section 20 carries the `silk_handoff` text block, `sharing: private` by default.

Could not create a PDF or open a source? Say so and give the full Markdown. Never say a file exists when it does not.

## 4. When someone builds from it

The document is a request, not permission to write. The developer's agent follows the repo's `AGENTS.md`: check each Silk and source again, record the specification, ask the open questions, and wait for approval before code, installs or migrations.
