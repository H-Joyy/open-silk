# PHASE-008 · 10 — Capability map (SUC-00)

<!-- [2026-12-15 02:50 PM Johnny Chu - Chu Hoàng Anh] PHASE-008 SUC-00 — behaviour-level parity, open-ketoan vs Silk 0.8.2, with call sites and decisions -->

**Measured on:** open-ketoan `origin/main` `e950e3cb6` (pins every `@bizcity/*` at the **0.8.2** release tarball) · open-silk `origin/main` `d51f6d29` (released `v0.8.2` plus unreleased VFER-009…013) · bizcity-platform `origin/main` `6b23649`. Read on 2026-12-15 by reading source and grepping imports. No runtime was involved; see [20](20-BASELINE.md) for the numbers.

**Not released yet:** VFER-009…012 (`DataGrid` detail rows, tree, `mergeSame`, keyboard; commit `29802886`) and VFER-013 (number input that reads `format.locale`; commit `a7a24512`). Both are under "[Chưa phát hành]" in [CHANGELOG](../../../CHANGELOG.md), and no tag contains them. Any decision below that depends on them waits for the next release.

Verdicts: **SAME** · **CORE+** (Silk has more) · **APP+** (app has more) · **APP-ONLY** · **DIFF** (different semantics) · **UNKNOWN** (not verified; never treated as SAME).
Decisions follow Core First: **REUSE** (consume Silk as is) · **ADAPT** (thin adapter in the app) · **A** (extend Silk; needs ≥ 2 apps or common infrastructure, or an approved admission) · **B** (core candidate kept in the app) · **C** (business; stays in the app).

## 0. What already happened, and why the duplicates are still there

1. **2026-12-07/08.** [CHUAN-HOA-GIAO-DIEN-OPEN-KETOAN](../../ui/CHUAN-HOA-GIAO-DIEN-OPEN-KETOAN.md) (Q-UI-1…5, all decided) moved the app's grid, form kit, filter kit, picker kit, nav kit and dock kit **into** `@bizcity/web-shell`:
   - Silk's `data-grid.tsx:4` says "chuyển từ open-ketoan".
   - `storagePrefix` (`data-grid.tsx:38`) and `fitWithin` (`:51`) were added so open-ketoan could switch without users losing their settings.
2. **Switch-over planned, not done.** The consumer switch-over is open-ketoan PHASE-046 **S046-9**, rounds 9a…9g ([DOT-3E §3](https://github.com/hoanganh8389/open-ketoan/blob/main/docs/phases/PHASE-046-APP-MONG/DOT-3E.md)).
   - Only **9a** is done (`Loading` / `ErrorBox` / `Empty`).
   - 9b/9c/9d were waiting on open-silk #593/#594. Silk delivered those in 0.8.0-beta.18 on 2026-12-10, but the rounds never ran.
3. **The copies drifted.** The app versions kept growing after the copy. DOT-3E's rule "new features for a copied component go to open-silk, not the app" has no machine check.
4. **PHASE-047 funnelled every screen through the app's own frame** (`@/components/khung`, MH11 layout). That makes the screens consistent, and it also makes the switch-over cheap: swap what a few frame files sit on.

**Consequence for this phase.**
- SUC-01…06 **are** S046-9 rounds 9b…9g, executed, plus the gaps below.
- SUC-08's first rule is the missing drift guard on copied components.
- There is no new extraction plan.

## 1. GRID

**Implementation.** `apps/web/src/components/DataGrid.tsx` (719 lines) is **independent**. It imports only react, react-dom, lucide-react, `@/lib/format`, `./ui`, `./KhongDuLieu` and `@/lib/excelChuan`, and nothing from web-shell.

**Call sites.**
- 122 files import `@/components/DataGrid`, including `khung/BangNho.tsx` (89 importers) and `lib/uiKitHost.ts`, which hands it to modules.
- 0 files import `@bizcity/web-shell/data-grid`.

| Behaviour | App | Silk 0.8.2 | Verdict |
|---|---|---|---|
| Per-column filter row, Excel-style value picker | `DataGrid.tsx:589-603, 666-680` | `data-grid.tsx:343-368`, `grid-model.ts:244-258` | SAME (Silk adds server mode) |
| Accent-insensitive search, numeric predicates `> < = a..b` | `:147, :158-175` | `grid-model.ts:74, :111-127` | SAME |
| Sort | header sort removed (`:569`) | server mode only, multi-sort with Shift | CORE+ |
| Saved widths / hidden columns | `localStorage ketoan.grid.<key>` (`:216, :293`) | `storagePrefix` + `hiddenColumns` (`grid-model.ts:367-384`) | CORE+ (app passes `storagePrefix="ketoan.grid."`) |
| Resize, virtualisation (400 rows, overscan 30), bands, row kinds, `rowClassName` / `onRowClick` | throughout | same values | SAME |
| Grouping | multi-level drag-to-group, count only | same; off in server / tree mode | SAME |
| Footer totals and their scope | sum of filtered rows, "(đang lọc)" | `aggregates` with page / filtered / selected scope, "this page" label | CORE+ |
| Selection | single highlight | single + checkbox multi-select | CORE+ |
| Export | built in: `luuExcel` .xlsx of visible columns, filtered rows, footer, bands | `exportSheet()` handed to `onExport` (Q-UI-2) | DIFF by design → ADAPT: app passes `onExport = luuExcel` |
| Pinned "Chức năng" last column | automatic by header text (`:390-392`) | explicit `ghim` only | DIFF → C (screens declare `ghim`; no label sniffing in core) |
| Height fit | `.ws-panel` + sibling subtraction + `thuBot` anti-jitter (`:257-289`) | `fitWithin`, root siblings only (`data-grid.tsx:192-210`) | APP+ → **A** (anti-jitter is generic) |
| Empty state | `KhongDuLieu` picture | text | APP+ → A (empty-state slot) |
| Export footer label in slim mode | "Cộng" | "Tổng cộng" | DIFF → A (label option) |
| Keyboard, detail rows, tree, merged cells | none | main only (unreleased) | CORE+ after release |
| Sticky header / footer CSS | class names only | `data-grid.tsx` CSS | UNKNOWN (app CSS not read) |

**Must close before the swap (SUC-01a, in Silk):**
- the anti-jitter height fit;
- an empty-state slot;
- an export footer-label option.

**App side (SUC-01b):**
- `storagePrefix`, `onExport`, explicit `ghim`;
- a CSS alias from `dgrid-*` / `data-dgrid-cot` to `bz-grid-*` / `data-bz-grid-columns` (screens styling `.dgrid` not counted yet: UNKNOWN);
- rewrite the source-regex assertions in `apps/api/test/nt-bh-098-ngay-trong-bang.test.ts:98-103`.

**Tests today.** The app has no behaviour test for filter, sort, export or grouping. Silk has `test/bang-luoi*.test.mjs` and `test/chup/thu-luoi-dong.mjs`. SUC-01 must add before / after parity vectors on one fixture. That fixture includes an export compared cell by cell.

`BangDong` (7 importers), `BangO` (5) and `useLocCot` (3) are not grids. `BangDong` is a display table with a locked `fieldset`. Its nearest Silk piece is `LineGrid`, and parity has not been measured (UNKNOWN).

## 2. LIST — toolbar, selection, row and bulk actions

**Implementation.** `khung/ThanhDanhSach.tsx` (93 screens), `useChonDong` (68), `useBoLoc` (62) and `useNutBang` (91) are independent. `packages/ui-kit/src/thanh-ds.tsx` keeps a **second copy** of `useNutBang` / `useBoLoc` / `useChonDong`. Silk's `list-actions` is used by **0** screens.

| Behaviour | App | Silk | Verdict |
|---|---|---|---|
| "Đã chọn N" bar + clear | `ThanhDanhSach.tsx:69-76` | `list-actions.tsx:140-146` | SAME |
| Fixed button order, refresh / import / export / columns, tabs | `:82-93`, `:30-33` | `list-actions.tsx:61-71`, `ui-kit.tsx:112` | SAME (print, help: APP-ONLY) |
| Permission-hidden or disabled action with reason | screen omits the prop | `list-actions-model.ts:46-51` | CORE+ |
| Danger actions always confirm | each screen calls `hoiXacNhan` (13 files) | built in (`list-actions-model.ts:65-69`) | CORE+ |
| Second click ignored while running; per-row bulk result, failed rows stay selected | none | `list-actions.tsx:17-35, :128-152` | CORE+ |
| Row menu keyboard (arrows, Home / End, focus return) | Esc / outside only (`NutMenu.tsx:50-85`) | `list-actions.tsx:77-118` | CORE+ |
| Selection after filter change / reload | hidden ids stay in the Set and come back ticked (`ChonDong.tsx:17`) | not cleared either | DIFF, both loose → **A** (one explicit rule, R-PLAT-6) |
| Split "Thêm ▾" by document type; status chip with counts; inline main action; menu stays open during print | `NutMenu.tsx:15-45`, `ChipTrangThai.tsx`, `pbtn:xong` | none | APP-ONLY → A for the split menu and status chip (generic); print hold → C |

**Decision.** `ThanhDanhSach` becomes an adapter that renders `ListToolbar` / `RowActionMenu` / `BulkActionBar` from `ActionDef[]` (ADAPT). Silk takes three additions:
- the split create menu;
- status chips with counts;
- the selection-reset rule.

The duplicate hooks in `packages/ui-kit/src/thanh-ds.tsx` are removed (SUC-06).

## 3. FILTER and SCOPE

**Call sites.** App `FilterLayout` 52 · `BranchSelect` 33 · `useBoLoc` 62. Silk `filter-kit` / `saved-views` / list URL model are used by **0** screens. `ScopeSelector` is used by 1 screen, through `ChonPhamVi` (`khung/LoiDung.tsx`).

| Behaviour | App | Silk | Verdict |
|---|---|---|---|
| Drawer applies on button, cancel drops draft, pinned left panel, `register(apply)` | `LocGon.tsx:116-148`, `filterPanel.ts:64-70` | `components.tsx:951-983`, `filter-kit.tsx:220-266` | SAME, but **two separate React contexts**: app fields do not register with Silk's `FilterLayout` |
| Reset | resets draft only | `clear_all` applies at once | DIFF → A (option) |
| Active-filter count / removable chips, URL state, saved views | count only; no URL in `useBoLoc` | chips, `parseListUrl`, saved views | CORE+ |
| Branch tree commit | every tick commits (`ThanhLocChuan.tsx:71-75`) | Apply only; Cancel / Esc / outside drop (`scope-selector.tsx:75-88, 214-248`) | **DIFF**: app commits on every tick (R-PLAT-6 state change) |
| "None" vs "all" | `'-'` none, `''` all | empty = all; `phamViTuMa('-')` → `['-']` | **DIFF**: a migration must map codes explicitly; scope must never widen |
| Working-branch limit, single-unit picker, warehouse-tab lock message | `ChiNhanhLamViec`, `useGioiHanCn`, `ChonDonViCay` | via adapter | C (adapter hook) |
| Tree keyboard, focus trap, virtual list > 300 | UNKNOWN in `CayDonVi` | `scope-selector.tsx:103-158` | CORE+ |

**Decision.** Use `filter-kit` / `scope-selector` through the app frame (ADAPT). Silk takes:
- a reset-draft-only option;
- an explicit "none" state in `ScopeValue`.

Scope parity vectors are mandatory, and they must include a tenant-deny case and a case where the scope stays the same.

## 4. DIALOG

**Implementation.**
- `hoiXacNhan` / `thongBao` are already **thin wrappers** over Silk `confirmDialog` / `alertDialog` (`HopXacNhan.tsx:15`).
- `DialogHost` is mounted once at `App.tsx:35` (S047-30).
- Everything else is independent: `Modal` in `components/ui.tsx` (153 screens), `NganTruot` (5), `hoiNhap` (own `createRoot`).
- `useDialogState` has **0** uses.

| Behaviour | App | Silk | Verdict |
|---|---|---|---|
| Promise confirm / alert, stacking | wrapper | `dialog-host.tsx:51-84` | SAME (REUSE, done) |
| Focus trap and return | none in `Modal` / `NganTruot` / `hoiNhap` | `dialog-host.tsx:93-109` | CORE+ |
| Esc / backdrop on dirty form | `Modal` always closes (`ui.tsx:172, 198`) | refuses on dirty (`dialog-model.ts:86-90`) | **DIFF**: today users can lose typed data |
| Async submit, double-submit lock, 409 / 412 conflict, busy blocks close | none | `dialog-host.tsx:116-141`, `ui-kit.tsx:290-319` | CORE+ |
| Ctrl+S save, view-first then Edit, "Ghi và thoát", minimise, maximise, help key; prompt min length | `ui.tsx:149-225`, `HopXacNhan.tsx:38` | none | APP-ONLY → A for Ctrl+S, view-first, min length (generic); "Ghi và thoát" + voucher total → C |

**Behaviour already changed (record it, do not regress).** Since S047-30, `hoiXacNhan(nguyHiem)` follows Silk's rule. Enter no longer confirms, and Esc and the backdrop do nothing. `hoiNhap(nguyHiem)` still confirms on Enter (`HopXacNhan.tsx:45`). These two must be aligned in SUC-04, and the UX change has to be written down.

## 5. LOCALE inputs

**Implementation.**
- App `NgayInput` (72 direct + 11 via ui-kit), `NumInput` (31), `Money` (25) and `@/lib/format` (143) are **copies** of Silk's `filter-kit` `DateInput` and `form-kit` `NumInput` (line for line, per the comments).
- Silk `format` / `date-model` / `form-kit` are used by **0** files. Silk `i18n` is used by 76.

| Behaviour | App | Silk | Verdict |
|---|---|---|---|
| Date typing, separators, short forms, F4 / PgUp / Esc revert | `NgayInput.tsx:52-186`, `ngayNhap.ts:78-216` | `filter-kit.tsx:51-143`, `date-model.ts:113-265` | SAME |
| Date-only without timezone shift | `format.ts:60-74` | `format.ts:102-119` | SAME |
| Timestamp display zone | fixed +7 h | `Intl` with `timeZone` | CORE+ |
| vi / en text | hard-coded Vietnamese except "Hôm nay" | all through `t()` | CORE+ |
| Number parsing `.` thousands, `,` decimals, Excel paste; precision money / price / qty | `format.ts:4-45` | `format.ts:30-85` | SAME at 0.8.2; en-US parsing only after VFER-013 is released |
| en date order | dd/mm everywhere | dd/mm everywhere | open question (Q008-6) |

**Decision.** REUSE (delete the copies once released). The app-only `roundPrice` and the "Tháng / Quý / Năm" wording are C.

## 6. DOCUMENT UI

**Call sites.** Silk `document-kit` is used by **0** files. `LineGrid` is used by 2 (through `LoiDung`). App `KhungPhieu` / `DocSheet` 4 · `BangDong` 9 · `DauPhieu` parts 7.

| Behaviour | App | Silk | Verdict |
|---|---|---|---|
| Action bar | `ChanChungTu.tsx:42-95` **derives** Ghi / Ghi sổ / Bỏ ghi sổ / Xoá from status | `DocumentActionBar` shows only supplied commands | **DIFF**: the transition rule is business (C), so it must move to the command source, not into Silk |
| Tabs keep state | sections unmount when closed (`DauPhieu.tsx:50`) | panels stay mounted, error count | CORE+ |
| Collapsible group with summary line; scroll-spy multi-section layout with lazy mount; side assistant column; header total | `DauPhieu.tsx:64-93`, `ui-kit/document-section-layout.tsx`, `KhungPhieu` | none | APP-ONLY → A candidates (generic presentation) |
| Validation summary | DOM-based banner (`useKiemLoi.tsx`) | from `error.fields`, jumps to field | DIFF → REUSE Silk, keep field marks |
| Editable lines | `BangDong` display only | `LineGrid` (no virtualisation) | CORE+; large-document budget UNKNOWN |
| Dirty guard; draft kept across reload | `WindowDock.tsx:27-57` | dirty flag + confirm | APP+ → A (draft persistence) |
| Attachments | `components/dinh-kem` | `AttachmentPanel` | UNKNOWN (app side not read) |

**Decision.** This is the riskiest slice, because posting and permissions are involved. It comes last (SUC-05), on one pilot document, with the financial-trust oracles from [README §4](README.md#4-behaviour-contract).

## 7. SHELL — `@ketoan/ui-kit` facade and layout

`packages/ui-kit/src/index.tsx` through `apps/web/src/lib/uiKitHost.ts`:

| Export group | Provenance today | Target |
|---|---|---|
| `Loading`, `ErrorBox`, `Empty` | wraps Silk `State` (S046-9a) | done |
| `useT` | re-exports Silk | done |
| `DataGrid`, `PageHeader`, `Field`, `Modal`, `Money`, `StatusBadge`, `KpiCards`, `FilterLayout`, `PeriodField`, `ThanhDanhSach`, `NgayInput` family, `ItemPicker`, `BranchPicker` | **app copies**; Silk equivalents exist | ADAPT, slice by slice (SUC-01…05) |
| `useBoLoc`, `useChonDong`, `useNutBang`, `FormPage`, `Steps`, `DocumentSectionLayout`, `LibraryPicker`, `MucTuyChon` | implemented inside the facade package | dedupe; A or B per piece |
| `BranchCheckList`, `ChungTuKeToan`, `api`, `errorText`, `useCan`, `ChonCuaHang` | domain / host | C |

The layout (`SideNav`, `MenuSearch`, `TabWorkspace`, `WindowDock`) is all app code. It imports **0** of `nav-kit` / `dock-kit` / `slots` (planned as 9f).
- APP+: tabs and drafts persist across reload. Candidate A.
- CORE+: `MenuSearch` also searches records and commands, and Silk has `SlotRegistry`.

## 8. REPORT presentation (only what exists today)

| Behaviour | App | Silk | Verdict |
|---|---|---|---|
| KPI row | `KpiCards` (10 files) | `KpiStrip` ("replaces KpiCards" per CHANGELOG), 0 uses | CORE+ → REUSE |
| Report filter frame (drawer, parameter summary, saved parameter sets, refresh all) | `ReportPanel.tsx:409-446` (52 `FilterLayout` uses) | `filter-kit` left pane | APP+ → A (generic) |
| `ReportSideLayout` / `RangeLayout` | 4 / 6 files | none | B until P1 Report Framework |
| Charts | `bieu-do` (line, compare chips, "Tr / tỷ") | `dashboard` cards | DIFF; out of scope (P2) |

## 9. Open-Cake (second consumer)

- Pins `@bizcity/web-shell` **0.8.1**.
- Imports `slots`, `inspector-*`, `footer`, `action-client` and the root.
- Has its own `app/format.ts`, its own `i18n`, and 8 files with raw `<table>` (`screens/{Contacts,RecordTypeScreen}.tsx`, `screens/orders/*`, `screens/staff/*`, `screens/catalog/item-table.tsx`).

This is the cross-app proof target for SUC-07. Its first REUSE is `DataGrid` for those tables, after the 0.8.x upgrade.

## 10. Gap list for Silk (input to SUC-01…06; each still needs Core Admission)

| # | Gap | Slice | Why generic |
|---|---|---|---|
| G1 | grid height fit without jitter | 01 | any scrollable panel |
| G2 | grid empty-state slot; export footer-label option | 01 | presentation only |
| G3 | split create menu; status chip with counts | 02 | open-cake has statuses and kinds too |
| G4 | one rule for selection on filter / reload | 02 | state machine (R-PLAT-6) |
| G5 | filter reset-draft option; explicit "none" in `ScopeValue` | 03 | scope safety |
| G6 | dialog Ctrl+S, view-first mode, prompt min length; align `hoiNhap` danger behaviour | 04 | form behaviour |
| G7 | release VFER-009…013 | 01, 04 | already merged on main |
| G8 | document: collapsible group with summary, section layout with lazy mount, side column, header total | 05 | presentation |
| G9 | dock / tab draft persistence across reload | 06 | shell |
| G10 | report filter frame: drawer, summary, saved parameter sets | 06 / P1 | presentation |

Domain stays in the app (C): document status transitions and posting gate, `ChungTuKeToan`, account balances (`KpiDanhMuc`), working-branch rules, period wording, `roundPrice`, "Tr / tỷ" shortening, F9 quick-add.
