# Business specification template: what each section holds

<!-- [2026-12-14 08:32 PM Johnny Chu - Chu Hoàng Anh] BIZ-SPEC-CORE — English edition of KHUON.md; change both together -->

Goes with [SKILL.md](SKILL.md). Valid for every OpenSilk repo: open-silk, open-ketoan, open-cake, open-kiot and the apps built on them. Vietnamese documents use [KHUON.md](KHUON.md).

## The twenty sections

| # | Section | Must contain |
| --- | --- | --- |
| 1 | Business overview | Half a page a busy person understands: the problem, the proposal, the decision needed |
| 2 | Current state | What exists, on which screen, which source, which repo and commit |
| 3 | Goals and scope | In scope, out of scope |
| 4 | Silk knowledge map | Table below |
| 5 | Gaps | Wanted · exists · missing |
| 6 | Business flow | A drawing, and a step table: who, where, does what, produces what |
| 7 | Expected result | Which figures the user sees on the screen |
| 8 | Mockup | Drawn, concrete sample data, numbered red marks; three cases: normal, **missing data**, **no permission** |
| 9 | Business rules | Codes `BR01…`, source, status: inherited or proposed |
| 10 | Worked numbers | Step by step, totals checked |
| 11 | Functional requirements | `FR01…` linked to rules and mockup; every code written in full |
| 12 | Data | Field, type, source, required, existing or new |
| 13 | Accounting impact | Entries, period, books and reports affected; say so if none |
| 14 | Permissions | Role × action, with permission codes that exist in the repo |
| 15 | Exceptions and invariants | Codes `EX…`, `INV…` |
| 16 | Acceptance | `UAT01…` linked to requirements; every code written in full |
| 17 | Document readiness scorecard | As below |
| 18 | Silk scorecard | As below |
| 19 | Decisions needed | Question · **what the repo already has** · what is left to decide · proposal · consequence · who decides · blocking or not |
| 20 | Silk handoff and sources | The handoff block below, list of sources |

## Which repo holds what

The pasted link is the starting point, not the limit. Read that repo, then the repos that own the business involved:

| Business | Repo | Open |
| --- | --- | --- |
| Accounting, stock, purchasing, costing, pricing, debt, cash, assets | open-ketoan | https://raw.githubusercontent.com/hoanganh8389/open-ketoan/main/docs/silk/index.json (Silk index) · https://github.com/hoanganh8389/open-ketoan/tree/main/docs/nghiep-vu · https://github.com/hoanganh8389/open-ketoan/tree/main/docs/huong-dan · https://github.com/hoanganh8389/open-ketoan/tree/main/docs/nghiem-thu |
| Customers, conversations, Zalo / Facebook channels, care, campaigns | open-cake | https://github.com/hoanganh8389/open-cake/tree/main/docs/phases · https://github.com/hoanganh8389/open-cake/tree/main/docs/contracts |
| Counter sales, shifts, promotions, returns, store operations | open-kiot | https://raw.githubusercontent.com/hoanganh8389/open-kiot/main/docs/research/02-retail-business-canon.md · https://github.com/hoanganh8389/open-kiot/tree/main/docs/adr |
| Sign-in, permissions, shared master data, documents, approval, reports | open-silk | https://raw.githubusercontent.com/hoanganh8389/open-silk/main/README.md (capability table) · https://github.com/hoanganh8389/open-silk/tree/main/docs/guides |

A request with money, stock or debt **always reads open-ketoan**, whichever link was pasted. Section 2 says which repo and commit each thing comes from; section 5 says which repo each gap belongs to. If a repo has no such screen or no Silk yet, say so; do not present another repo's screen as its current state.

## Look in the repo before asking (section 19)

| Question about | Look in |
| --- | --- |
| Who may view, edit, approve | `bizcity.authz.json` at the repo root, or the module's `bizcity.module.json` |
| Formulas, costing, rounding | The guide of the screen that computes it, business documents |
| Is there history, a table, a column | `db/migrations`, by table name |
| General rules: closed periods, corrections, block or warn | `docs/00-CANON.md`, `docs/rules`, `docs/adr` |
| Already asked or decided | `docs/nghiem-thu`: open **every** ticket for the same screen, later ones often change earlier ones |
| What the software fills in by default | The screen's code. A pre-filled field makes undone work look done |
| How fine permissions go: branch or warehouse | The "not done" part of the permission ticket |

| Found | Write |
| --- | --- |
| The full answer | Do not ask. Turn it into a rule with its source |
| Part of it | State that part with its source, ask only the rest |
| Nothing | `NOT_FOUND`, where you looked, then ask |
| Could not open the source | Say it was not checked. Do not write as if the repo lacks it |

Agreed in a ticket but not in the code: write "agreed, no code yet" in section 2 and cite the ticket. It is not a new proposal.

## A Silk already exists: write the next version

Same intent as an existing Silk Thread means this document is its **next version** (`decision: EVOLVE`):

- Section 1 says so: "Adds to `<silk id>` <version>: …".
- Old rules keep their codes (`R01` stays `R01`) and are marked **inherited**, **changed** or **replaced**; a change shows the old text, the new text and why. New rules continue the numbering.
- Mockups continue from the Silk's screens section (*Màn và mockup*): same screen codes and column names. What has code is drawn as current; what was proposed earlier without code is dashed grey, "proposed earlier"; **only this round's additions are red**.
- Requirements and acceptance cases continue the numbering: if `FR13` was used, the next is `FR14`.
- Open questions keep their codes. Decided ones are **not asked again**.
- Nothing new? Say so and point to the existing Silk (`REUSE`). A different intent is a new document (`CREATE`) that still inherits shared rules.

## Presentation

- A4, white, 10–11 pt, selectable text, full accents. Title, date, version, "Draft", page numbers. Sections flow on the same page; no half-empty pages except the last.
- Flow and mockups are **drawn** (HTML, SVG or a drawing tool). Caption: *"Proposed mockup, not a screenshot of the current screen."*
- **Red has one meaning: to be added or changed.** Each red area has a frame and a number ①②③; the table right below says what changes and which requirement.
- Missing data shows words ("No cost yet"), never 0, and totals say how many lines are missing. No permission shows which columns and buttons disappear and the message; exports follow the same permission. Each case has an acceptance case.
- Write codes in full: `FR03, FR04, FR05`, not `FR03–05`. Code columns do not wrap.
- **Copied text must be readable.** Extract the text from the PDF, the `silk_handoff` block above all, and compare with the Markdown. Monospace fonts often look right on the page and copy out as garbage; use the body font then.
- Deliver **both files**: PDF for people, Markdown for the agent that builds.

## Silk knowledge map (section 4)

| Silk (ID, version) | Repo, commit | Really used | The Silk's own status | Rules inherited |
| --- | --- | --- | --- | --- |

Below it: what was `NOT_FOUND` and where you looked · new knowledge · candidates · conflicts between sources. **Never invent IDs, versions, commits, function names or evidence.**

## Document readiness scorecard (section 17)

Points = weight × level. **Verified** 100% (evidence: code and test, or confirmed by the person in charge) · **Specified** 70% · **Pending** 30% · **Missing** 0 · **Not applicable** leaves the total. Without evidence the highest level is "Specified".

| Criterion | Weight | "Specified" means |
| --- | --- | --- |
| Current state checked | 10 | documents read; "Verified" needs code or tests at a stated commit |
| Goals and scope | 10 | out of scope included |
| Flow | 10 | drawn, with an error branch |
| Mockup and expected result | 10 | sample data, every red area linked to a requirement |
| Rules and examples | 15 | every formula has a recalculable example |
| Functional requirements | 10 | each has at least one acceptance case |
| Accounting and data integrity | 10 | balanced entries, closed period handled |
| Exceptions and permissions | 10 | role × action |
| Acceptance | 10 | negative cases included; "Verified" needs a run |
| Traceability and Silk | 5 | Silk → BR → FR → mockup → UAT unbroken |

Right below, the **blocking conditions**: anything wrong in accounting, law or data if left undecided. One left means "Not ready to build", whatever the score.

## Silk scorecard (section 18)

Counts with references, not impressions: **Discovery** · **Reuse** (inherited rules / all rules) · **Coverage** · **Delta** (new or changed rules) · **Traceability** (requirements with source and acceptance / all) · **Continuity** (REUSE / EVOLVE / CREATE / NO-OP) · **Handoff readiness** · **Rediscovery cost saved**: "Not measured" unless really measured.

## Silk handoff block (section 20)

Plain text that can be copied:

```yaml
silk_handoff:
  intent: <one sentence>
  decision: REUSE | EVOLVE | CREATE | NO-OP
  existing: [{id: , version: , repo: , commit: }]      # real IDs only; none = []
  candidate: <suggested id, or null>                   # not created yet
  base_commit: <commit read, or "main, date read">
  rules: [BR01, …]
  invariants: [INV01, …]
  exceptions: [EX01, …]
  requirements: [FR01, …]
  uat: [UAT01, …]
  confirmed: [<what an authorised person has decided>]
  open_decisions: [Q1, …]
  blocking: [Q…]
  sources: [<repo: path, or document name>]
  contributors: [<the requester, only if they agree>]
  sharing: private                                     # default; only the document owner changes it
```

Closing line: "Give this PDF and its Markdown to Claude, Codex or Cursor with the repo open and say: *Build this.*"
