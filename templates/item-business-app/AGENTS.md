# Rules for anyone (or any AI agent) writing business code in this app

<!-- [2026-12-06 12:30 PM Johnny Chu - Chu Hoàng Anh] UIF-CANON-2 — luật cho người và AI viết nghiệp vụ trong app này; nguồn chuẩn: bizcity-platform docs/standard/BIZCITY-ITEM-LIFECYCLE-v1.md §11 (R-STD-UIF-17…22). -->

This app is built on the OpenSilk core's **Universal Item Framework** (`bizcity_item_lifecycle@1`). Anything that buys, receives, issues, hands out, writes up, depreciates, sells or disposes of an item, a tool, an asset or a service follows these rules. The gate `node <open-silk>/tools/kiem-uif-ung-dung.mjs --app . --strict` checks them (`test/gate.test.mjs` runs it).

1. **Declare, do not build** (R-STD-UIF-17). A new kind of thing is a type in `bizcity.item-lifecycle.json` (six golden profiles to extend). No table per type (`gold_items`, `tool_items`…), no private status enum for a lifecycle.
2. **One door** (R-STD-UIF-6, 12). Every movement, hand-over or state change goes through `recordItemSteps` (see `step.mjs`): gate first, your own table after, same transaction. Never `UPDATE … SET status/state/holder` on a lifecycle table.
3. **Money stays in your book** (R-STD-UIF-7, 18). The core never carries prices, costs or accounts. You post in `posting.mjs` from your own source document, linked by `doc`, `item_id` and `type_version`. Posting is idempotent by event id.
4. **Extra attributes are `fields`** (R-STD-UIF-19) of the type: no `ALTER` on the item table, no side table for a simple field.
5. **Need a new capability or transition?** Propose it to the standard (golden profile / capability ledger); do not add it locally (R-STD-UIF-20).
6. **Old code may owe, new code may not** (R-STD-UIF-21). `bizcity.uif-no.json` lists existing violations per file; the count may only go down. A new app starts with `{}`.
7. **Ship only through the gate** (R-STD-UIF-22): `--strict` passes, the golden-path test runs on real PostgreSQL (a skipped test is not a pass), and the six profiles pass `item-lifecycle-check --strict`.

## Languages

<!-- [2026-12-14 08:43 PM Johnny Chu - Chu Hoàng Anh] KHUNG-I18N-4 — template inherits i18n -->

- Text people read goes through the core catalog: `defineMessages` with `vi` and `en`, then `t()`. No i18n library, no private `t()`, no condition on a displayed label. [Guide and current limits](https://github.com/hoanganh8389/open-silk/blob/main/docs/guides/I18N.md).
- Money, numbers and dates use the core formatters.

## Lint before a pull request

<!-- [2026-12-14 11:09 PM Johnny Chu - Chu Hoàng Anh] LINT-12 -->

- Run `node ../bizcity-platform/tools/lint.mjs check --repo . --changed origin/main`. Fix each ⚠, or say why not in the pull request. Exit 1 is never a pass. Do not edit `tools/lint/no.json` by hand.

## Keep the business knowledge (Silk Thread, advisory)

<!-- [2026-12-13 11:26 PM Johnny Chu - Chu Hoàng Anh] MAT-11 -->

- Before planning business work: `node ../bizcity-platform/tools/silk.mjs find "<intent>" --repo .` (clone https://github.com/hoanganh8389/bizcity-platform next to this app if missing). It searches `docs/silk/`, then the shared Open Library. A library thread belongs to another repo: ask the person whether its rule applies; if you use it, declare `derived_from: [owner/repo:id]` and do not copy its text.
- When the person states or changes a business rule, write or update `docs/silk/<id>.silk.md` ([template](https://github.com/hoanganh8389/bizcity-platform/blob/main/templates/silk-thread/TEMPLATE.silk.md)) in the same PR as the code, credit the person directing the session in `contributors`, keep `sharing: repo`. UI, typo and refactor work needs no thread.
