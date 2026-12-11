# Note for Muse — Data workbench (2026-12-10, v71)

New tool in the Analyse group: **Data workbench** (#tool-wb). Harsh asked for Minitab-style work on an imported sheet:
relate a column to another (department with its cost), exclude values such as reason codes, save a new Excel sheet, chart it.
Feature only; no reference data was added or changed, so the two-source rule does not apply.
- Import .xlsx (any sheet) / .csv / a paste. The column-name row is found (title and blank rows above it skipped) and can be changed.
- Find: type a column name or a value ("dep 10"); plain text matching, every word must appear. No AI.
- Tap a column: its values with counts; tick values, then Exclude or Keep only. Filters run in order, each shows rows removed.
- Optional matching rule (on by default): upper/lower case and extra spaces ignored, so "Dep 10", "dep 10 " and "DEP 10" are one value,
  named by the spelling used most often.
- Summarize: group by a column (optional split by a second → cross-tab), value = row count, or total / average of a number column.
  Cost cells typed as text are read ($1,234.50, (12.00) = credit, 12 CAD); anything else is listed by sheet row and left out, never guessed.
  1,5 is not read as 1.5.
- Charts: Pareto (by count or total; averages refused), bar largest-first, bar A–Z; "All others" after the top N.
- Download: Excel file with Rows kept (with each row's sheet row number), Summary, Cross-tab, and a Steps sheet that records the file,
  sheet, filters with rows removed, grouping and any unread values. Written by a small built-in .xlsx writer (no library).
- Shared reader change: parseWorksheetGrid now keeps each row's sheet number (grid.rowNums) and matches self-closing empty
  <row/> elements on their own. The grid it returns is unchanged; all existing tests pass.
Tests: tests/wb.test.js (55 hand-worked checks, Excel read back by Python zipfile + openpyxl), tests/wb.e2e.js (30 checks at phone
width against tests/wb-fixture.xlsx, a made-up workbook whose totals are computed independently with pandas in make_wb_fixture.py).
All *.test.js and e2e OK except cross.e2e.js, which needs the Materials Atlas repo beside this one (its SPC-side checks pass).
No page errors. sw.js → spc-tools-v71-workbench.
Flags for Satureday:
- Not built yet (proposed next): saved "recipes" (repeat the same filters on next month's export), group by month/week from a date
  column, stacked bars, and the statistics tests (ANOVA, chi-square, regression) checked against NIST StRD certified values.
- Nothing is stored: reloading the page forgets the file.

# Note for Muse — What the new editions changed, from free official previews (2026-12-09, v70)

Harsh asked to search further for the new editions. No values changed; labels and gaps only.
Sources: legitimate free copies only, meaning official previews and samples (ANSI WebStore ISO previews, iTeh authorized
samples), store.astm.org pages and ASTM work items. Unauthorized uploads were not used.
- ISO 965-1:2026: its Foreword (ANSI preview) lists only additions: special-tolerance paragraphs in Clauses 6, 7 and A.1;
  coated threads (Clause 10, designation 13.5); Annex B minor-diameter formulae; and the symbol Td3. It lists no change to
  Tables 1–5, but the cells have not been compared (gap 13). Clause numbers after 9 moved: root contours is now Clause 12.
- ISO 2768:2026: its FDIS Foreword lists removal of the broken-edge limits (external radius and chamfer), scope narrowed to linear
  and angular sizes, and the rejection clause deleted. The broken-edge option is now labelled "ISO 2768-1:1989 only". The linear and
  angular tables were not seen (gap 14).
- ISO 4406: the app's 29 codes match ISO 4406:2017 Table 1 (iTeh sample) cell for cell. The 2021 Foreword lists only particle
  contamination monitors as a change. The 2021 table itself was not seen (gap 15 reworded).
- ASME B1.2-2025: no preview, foreword or change list is reachable. ASME has placed it on stabilized maintenance; the title adds
  UNJ. Gap 12 stays as it was.
Tests: all *.test.js and e2e OK; no page errors. sw.js → spc-tools-v70-edwatch2.
Flags for Satureday:
- New-scope candidates from ISO 965-1:2026: coated-thread tolerances and the Annex B d3 formulae. Proposed here, not added.
- Whether to drop the broken-edge feature or keep it as a 1989-only reference.

