---
silk: bizcity_silk_thread@1
id: platform.i18n-locale-invariants
title: Two languages, one set of business facts
intent: Switch an app between Vietnamese and English without changing any stored data, money, permission or audit record.
keywords: [i18n, ngôn ngữ, đổi ngôn ngữ, dịch, tiếng Anh, locale, language, translation, vietnamese, english, đa ngôn ngữ, defineMessages, useT, parseNum, number format]
version: 0.1.0
language: en
repo: hoanganh8389/open-silk
commit: 663f935f249814028510d857c5067fe0128f02b1
updated: 2026-12-14
origin: retrospective
spec: mixed
implementation: partial
verification: reported
acceptance: not-recorded
sharing: repo
contributors: [Johnny Chu - Chu Hoàng Anh]
---

<!-- [2026-12-14 08:44 PM Johnny Chu - Chu Hoàng Anh] KHUNG-I18N-4 — Silk for i18n; every reference resolves at the pinned commit -->

# Silk — Two languages, one set of business facts

## Intent

One app, two languages on screen, one set of records. The engine lives in the core; an app adds only its own words. Out of scope: translating customer data, more than two languages, currencies.

## Current rules

| ID | Rule | Loại | Source |
|---|---|---|---|
| R01 | Vietnamese is the source and is required. A translation with an unknown key or different parameters is refused when it is declared | invariant | `packages/platform/src/core/i18n.ts#defineMessages` · `packages/platform/test/i18n.test.mjs` |
| R02 | Missing translation falls back to Vietnamese, then to the key itself; the screen is never blank | invariant | `packages/platform/src/core/i18n.ts` · `packages/web-shell/src/i18n-core.ts#makeT` |
| R03 | No provider, or a failed catalog call, means Vietnamese | invariant | `packages/web-shell/src/i18n.tsx#I18nProvider` · `packages/web-shell/test/i18n-shell.test.mjs` |
| R04 | Language is resolved in this order: requested, person, workspace, browser, Vietnamese | policy | `packages/platform/src/core/i18n.ts#resolveLocale` |
| R05 | Server decimal formatting works on text, not floating point, so large amounts keep every digit | invariant | `packages/platform/src/core/i18n.ts#formatDecimal` |
| R06 | Number inputs read Vietnamese format only. They must show Vietnamese format in every language | exception | `packages/web-shell/src/format.ts#parseNum` · `packages/web-shell/src/form-kit.tsx#NumInput` |
| R07 | Changing language changes only the setting `bizcity.ui.locale` | policy | `packages/platform/src/core/i18n.ts#LOCALE_KEY` |

## Warnings

- `1,234` typed or pasted into a number input becomes 1.234. Showing English number format before this is fixed would save wrong amounts.
- A condition on displayed text (`state === 'Đang áp dụng'`) breaks the moment that text is translated. Replace it with a code first, and keep reading values already stored.
- Help keys derived from a dialog title change with the language.

## Tests

At the pinned commit: `packages/platform/test/i18n.test.mjs`, `packages/web-shell/test/i18n-shell.test.mjs`.

Tests that compare records written under both languages are written in the same change as this thread, so they are not in the pinned commit. Pin them, and only then consider a higher status, after that change is committed.

## Unresolved

- Whether English screens should show dates as `14/12/2026` and money as `1,234,567` is waiting for the project owner.
- Ledger postings are owned by open-ketoan; nobody has compared them under two languages yet.

## Reuse

Declare a message catalog and call `t()`. Do not copy the engine, the resolver or the formatters.

## Sources

`CHANGELOG.md` (KHUNG-I18N-1, KHUNG-I18N-2, KHUNG-I18N-3) · `packages/platform/src/core/i18n.ts` · `packages/web-shell/src/i18n.tsx`
