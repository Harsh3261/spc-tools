# Note for Muse — Workbench: dates by period, and combining values (2026-12-11, v73)

Harsh asked for grouping by month/week next, and for removing a reason code or grouping certain departments together.
Feature only; no reference data was added or changed, so the two-source rule does not apply.
- Removing values was already there (tick, Exclude). New: Combine. In a column's value list, tick two or more values,
  type a name ("Fabrication") and tap Combine: every row with those values reads as the new name for filters, grouping,
  charts and the Excel file. Combines run after formula columns and before filters; each is listed above the filters with
  its row count and can be undone; the Steps sheet records them. A combine on a column that is not in the sheet is skipped
  and says so.
- Dates by period: when "Group by" is a date column (Excel dates, yyyy-mm-dd text, or slash dates; 90% of filled cells
  must read as dates), choose Day, Week (ISO 8601, Monday to Sunday, week 1 holds the first Thursday), Month, Quarter or
  Year. Slash dates follow a setting, month/day/year (default, North America) or day/month/year; impossible dates
  (31/04, 2026-02-30) are not read. Cells that are not dates are grouped as "(no date)" and listed by sheet row.
- New order "Time order, oldest first", chosen automatically for a date column: every period from first to last date,
  empty periods drawn as 0 (an average shows no value there), "(no date)" last. With more periods than "Bars shown" the
  most recent are charted and the rest stay in the table; time is never folded into "All others".
Tests: tests/wb.test.js now 109 checks (date reading, ISO weeks checked against Python's datetime.isocalendar at year
ends incl. a 53-week year, periods with gaps, time order, combine). tests/wbchart.e2e.js now 32 checks: cost and pieces
by month and by department with Assembly + Welding combined, both against pandas totals in make_wbnc_fixture.py
(fixture data unchanged, expected file extended). All *.test.js and e2e OK; no page errors.
sw.js → spc-tools-v73-periods-combine.
Flags for Satureday:
- Weeks are ISO (Monday start). If Hydra-Dyne reports weeks Sunday to Saturday, that would need a setting.
- Still to build: stacked bars from the split column, saved recipes for next month's export, statistics tests (ANOVA,
  chi-square, regression) checked against NIST StRD.

# Note for Muse — Workbench chart builder (2026-12-11, v72)

Harsh's example: a non-conformance sheet with department, reason, cost, pieces saved and pieces scrapped; exclude some
reasons or departments and their cost, then chart cost as a Pareto with a line for all pieces found (saved + scrapped),
"just like Excel". Feature only; no reference data was added or changed, so the two-source rule does not apply.
- New column from a formula: Excel-style, column names in [ ], + − × ÷ (also x and ÷) and brackets, e.g.
  [Saved qty] + [Scrap qty]. Tap a column chip to insert it. Own parser, no eval. Blank cells count as 0 (per formula,
  can be unticked). Text cells and divide-by-0 are not worked out: the row is left blank and listed by sheet row. A later
  formula that reads a cell an earlier one could not work out is also not worked out (never read as 0). Results rounded
  to 12 significant digits (0.1 + 0.2 = 0.3). Formula columns can be filtered, grouped and exported like any other.
- Up to 4 measures per group (total, average or row count of any number column), each drawn as bars or a line, on the
  left or right axis. Measure 1 unchanged (same controls), extra measures add table and Excel columns.
- New chart type "Excel-style chart" (now the default): vertical columns and lines on one category axis; order largest
  first (by measure 1), A to Z or sheet order; optional cumulative % line of measure 1 (refused for averages, for
  values at or below 0, and for orders other than largest first). "All others" folds the rest: totals and counts add;
  an average is the average of all their rows, never an average of averages. Top 5 added to "Bars shown".
- Series colours in fixed order by measure number (blue, aqua, violet, yellow; dark and print steps), checked with the
  dataviz palette validator. The cumulative line is dashed grey. A legend names each measure and its axis; values sit in
  tooltips and the summary table.
- Excel download: a new "Chart" sheet holds the plotted rows in chart order and a native Excel chart (DrawingML: clustered
  columns, lines, second axis on the right) built on those cells, so it opens in Excel with the chart drawn. Also added for
  the Pareto and bar charts. When the right axis holds a measure, the cumulative % stays a column and the Steps sheet says
  it is not drawn in the Excel chart. Summary sheet gains the extra measures; Steps record formulas, measures and chart.
Tests: tests/wb.test.js now 94 checks (formula parsing and maths, multi-measure totals, All others, cumulative %, axis
ticks, native chart read back with zipfile + openpyxl), all hand-worked. New tests/wbchart.e2e.js (25 checks at phone width)
against tests/wbnc-fixture.xlsx, a made-up NCR register whose totals are computed independently with pandas in
make_wbnc_fixture.py. wb.e2e.js updated for the new Chart sheet. Excel chart also opened in LibreOffice and looked at.
All *.test.js and e2e OK (cross.e2e.js still needs the Materials Atlas repo beside this one). No page errors.
sw.js → spc-tools-v72-chartbuilder.
Flags for Satureday:
- The right axis is a second scale, as in Excel. Values are always in the table, but a reader can compare bar and line
  heights that are on different scales; the legend says which axis each measure uses.
- Still to build (Harsh asked for all): group by month/week from a date column, stacked bars from the split column,
  saved recipes for next month's export, and statistics tests (ANOVA, chi-square, regression) checked against NIST StRD.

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

