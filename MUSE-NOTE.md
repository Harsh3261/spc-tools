# Note for Muse — part names in the stack-up can be read (2026-12-29, v88)

Found while filming the tutorial videos. No reference data changed.
- Stack-up: the name field was so narrow that "Housing" showed as "Hous". It is wider now, and on a phone it has its own line.
sw.js -> spc-tools-v88-stack-names. Tests: tests/audit.e2e.js.

# Note for Muse — two explanations that contradicted the result (2026-12-29, v87)

Found while filming the tutorial videos. No reference data changed.
- Capability on skewed or too coarse readings: the verdict warned, but "What this means" below it still said "Highly capable". The text
  now explains why Cpk and PPM do not hold.
- More MSA, pass / fail study: effectiveness, miss rate and false alarm are marked ✓ or ✗ against the AIAG guidance already on the page.
  Before, only κ was marked, so an inspector who missed 10 % of the bad parts showed one green "good".
sw.js -> spc-tools-v87-explanations. Tests: tests/audit.e2e.js.

# Note for Muse — audit: wrong numbers fixed, group charts added (2026-12-29, v86)

Harsh asked for an intense audit, the gaps found and fixed, then tutorial videos made from the fixed app. Two reference tables and one
convention were corrected, so please read the first list.

Numbers that were wrong
- **Hardness.** HRC 64 showed 739 HB (the HRC 65 value; E140 prints 722). HRC 34, 36, 38 were 1 HB low. In the Rockwell B range the
  Brinell column was ISO 18265 (0.95 × HV) under an E140 heading: HRB 93 gave 190 HB, E140 gives 200. Now every printed row of E140
  Table 1 (HRC 20–68) and Table 2 (HRB 55–100), two copies each; the ISO figure stands beside it with its own name.
- **Sigma and PPM, shift on.** A typed Cpk was treated as already drifted: Cpk 2.00 gave 0.001 DPMO and "7.5 sigma". Now 3.4 DPMO and 6.
- **Capability CSV** rounded every reading and σ to 4 decimals (1.234561 became 1.2346, σ 0.000011 became 0.0000). Spec limits on the
  snapshot were rounded the same way. Stack-up showed gaps to 3 decimals, useless for ten-thousandths.
- **Pasted sheets.** "Part no. [tab] reading" charted the part numbers. One row of cells read as one value. 4,5021 read as 4 and 5021.

Verdicts that were green and should not have been
- Gage R&R: all readings identical, or no repeat error at all; and a gauge that is fine for the tolerance but blind to the process
  (ndc under 5 or over 30% of study variation) now says so. Small inch values keep their digits (EV showed 0.00000).
- Capability: skewed readings (Anderson–Darling p < 0.05), a gauge step larger than σ, and jumps in the moving range.
- Attribute charts with fewer than 20 periods; Data check with fewer than 20 readings; Pareto with no dominant category.
- GO / NO-GO: a pin that fails GO was called undersize. It is oversize.
- Hardness showed "Old result" on a result that had just been recalculated. On computers the export buttons covered the report fields.

New
- **SPC in groups:** averages with a range chart (2–8 per group) or a standard-deviation chart (9–25). One group per row of a pasted
  sheet, or a typed list and a group size. Moving range chart under the individuals chart. Constants computed, checked against York.
- Stack-up: allowed gap, a verdict (always fits / fits by statistics / does not fit) and each dimension's share of the variation.
- AQL: tightened plans, AQL 10, special levels S-1 to S-4, switching rules (MIL-STD-105D page images × AQLSchemes, all plans).
- Fits: r6 and s6 (H7/r6, H7/s6), two or more tables agree on all 25 size ranges. Limits print with fixed decimals.
- Data check: spec limits and the normal curve on the histogram. Reports for 7 more tools, each with a subject line (gauge, drawing, lot).
- Introductions of six tools are now plain descriptions; the sayings are gone.
- Tests: tests/audit.e2e.js (about 690 checks; expected values from tests/make_audit_fixture.py), also run in Safari's engine.
  tests/verdict.e2e.js: its "stable" readings had a real change of spread in them and were replaced.
sw.js -> spc-tools-v86-audit-1.
Flags for Satureday:
- Materials Atlas may carry the same hardness rows; not checked in this round.
- ASTM E140-26 was published in October 2026. Its tables were not seen (GAPS 18).
- Proposed, not built: capability for skewed data (Box-Cox or percentile method), X-bar charts in the workbench, reduced inspection.

# Note for Muse — SPC Chart: name, bookmark icon and a layout for computers (2026-12-24, v85)

Harsh's asks: a bookmark icon, the heading "SPC Chart", and a better look on a computer. No reference data and no formula changed.
- The app is now called SPC Chart (heading, browser tab, home screen, printed reports). The address and the repo name are unchanged.
- Icon: control chart in platinum, the point past the limit in orange. favicon.svg / favicon-32.png new (there was none on a computer).
- Computer home page: a full-width micrometer with one graduation per tool. Point at a tool and it sets itself; drag and let go, click, wheel or
  arrow keys + Enter also work. All 28 tools on one screen.
- Computer tool pages (1300 px and wider): the answer sits beside the inputs. Phones and print are unchanged.
- Fixed: scrolling right after a tap could be pulled back (holdScroll now stops as soon as there is new input).
- PDF Studio, PDF Vista and Materials Atlas checked at 1280, 1440 and 1920 px: nothing to fix.
- Tests: tests/nav.e2e.js 42 checks in Chrome, five computer sizes. sw.js -> spc-tools-v85-computer-3.

# Note for Muse — What changed, Repeat problems, tighter phone forms (2026-12-24, v84)

Overnight work ("keep working and optimizing"). No reference data and no existing formula changed.
- Quick report, two more cards. **What changed**: a period against the one just before it, by reason or department, rises first. With no
  period picked it uses the last full month. If the sheet stops part-way, both sides stop at the same day (1 to 16 Dec against 1 to 16 Nov).
  Says so when the earlier period is missing or not complete. **Repeat problems**: the same reason on the same part 2, 3, 5 or 10 times or
  more, with cost, days and first and last date; rows without a part or reason are left out and counted.
  Both have records, Excel with a chart, PDF and saved buttons.
- Phone forms: two short fields share a line, so results sit higher on Fits, Cylinder, GO / NO-GO, True position, the converters and more.
- Fixed: Gage R&R readings were cut off in the grid on a phone; the Calculate button in More MSA had no style; fold-out rows are now
  52 px tall (were 20 to 32); table heads 13 px; tool titles match the names on the home page.
- Tests: tests/qr.test.js 191 checks (pandas totals from tests/make_qr_fixture.py), tests/qr.e2e.js 45 taps. sw.js -> spc-tools-v84-what-changed.

# Note for Muse — new look, home page and the dial (2026-12-23, v83)

Harsh asked for a site as finished as PDF Studio and PDF Vista, easier to get around, and no yellow. No reference data and no formula changed.
- Look: dark granite, ground steel, platinum for what can be pressed. Colour is left to mean something (pass, warning, fail, chart series).
  Type: Saira for names, IBM Plex for reading and numbers, now in fonts/ (Open Font License, licences included), so nothing is fetched
  from Google and the type works offline.
- Home page: all 28 tools in four groups, one tap each; tools used last on top; search. Back returns to the last tool with its numbers.
- The dial (phone, tablet): the bar at the bottom is a scale of all tools. Slide, read the name, let go. Also: tap a mark, arrow keys + Enter.
- Wide screens: every tool in a list at the side. Ctrl+K searches.
- Quick report: the choices are one block of buttons, each opening a panel with ticks, "Only", counts and "Show N records". Bars lie down with the whole
  name above; a line shows where 80% is reached; tapping a bar offers Only this, Leave out, See its records. The Pareto chart is one tap
  away and still what the PDF and Excel use.
- Fixed: slanted names under the first bars were cut off at the left (Quick report and Data workbench).
- The old menus are still in the page but hidden: the panels take their names from them, and #tool= / #q= links work as before.
- Tests: tests/nav.e2e.js new (home, dial, side list, Back, links, clipped names, nothing loaded from other sites; Chrome and Safari's
  engine), tests/qr.e2e.js now goes through the panels. sw.js -> spc-tools-v83-platinum-4.
Not tested on a real iPhone. Alternative accent if Harsh wants colour: blued steel (#3A69AF buttons, #8DB3E8 lines).

# Note for Muse — Quick report, tap only (2026-12-23, v82)

Harsh asked for "sheet in, report out" without typing requests. New tool **Quick report** (#tool-qr, Analyse group), a tap-only front
end on the workbench maths. No reference data added.
- Import -> tab, header row and columns (date, reason, department, part, one more, pieces, cost) are guessed by name and content.
  Corrections are remembered by column name. -> three cards: Top reasons (Pareto), By department, Trend over time -> chips for measure,
  period (counted back from the sheet's last date) and every value -> the report redraws on each tap.
- Left out and said so: total rows (they would double the sum), unreadable dates, dates in the future. Also listed: unreadable or
  blank costs, exact copies of rows, slash dates nothing in the sheet settles. Partial months are marked and not used in the average.
- Excel (native chart, table, notes, rows used), PDF through the print dialog, and "Save as a button". A saved button holds taps and column
  names, never rows. A value that is new next month comes in by itself unless the user had tapped "None" and picked a few.
- Tests: tests/qr.test.js (128, pandas totals from tests/make_qr_fixture.py), tests/qr.e2e.js (31 checks by tapping, Chrome and Safari's
  engine, Excel read back with openpyxl). sw.js -> spc-tools-v82-quick-report.
Next, if Harsh likes it: This period vs last, Repeat problems, Cost of scrap and rework.

# Note for Muse — gauge flank angles and pitch tolerance (2026-12-23, v81)

Two decisions by Harsh on the flags from v80:
- Gauge pitch tolerance now follows ISO 1502 Table 7: ±5 µm to 32 mm, ±6 to 50, ±7 to 80 (was ±4 to 14 mm, from GB/T 3934).
- Flank-angle tolerances added for 25 pitches (ISO 1502 Table 6, complete and truncated flanks). Exception to the two-source rule,
  approved by Harsh: only P = 1 has a second source (ISO 6698), and the screen says so.
Shown for rings, plugs and masters, and in the order text for masters. sw.js -> spc-tools-v81-flank-angles.

# Note for Muse — metric masters corrected and completed (2026-12-23, v80)

CORRECTION. Thread masters showed too large a maximum minor diameter for the metric check plugs TT, TZ, ZT and ZZ: H/6 (0.1443 × pitch;
0.18 mm at P 1.25) was missing. M8×1.25-6g: TT 6.6018 → 6.4214, TZ 6.6118 → 6.4314, ZT 6.4788 → 6.2984, ZZ 6.5008 → 6.3204. Pitch and
major diameters were right. The screen says so and asks to re-check any plug ordered or accepted on the old number.
- Sources: ISO 1502:1996 Tables 10 and 12 as page images of IS 2334:2001 (identical adoption, archive.org), looked at directly, and
  ISO 6698:1989 Tables 4–6 (official preview), which prints worked limits calculated with ISO 1502. Every printed limit is a test.
- Added: TS and ZS major tolerances and minor maxima; GO and NOGO setting plugs, full-form and truncated part; NOGO plug major limits.
sw.js -> spc-tools-v80-metric-masters.
Flags for Satureday (for Harsh to decide):
- Gauge pitch tolerance up to 14 mm: app ±4 µm (GB/T 3934), ISO 1502 and ISO 6698 ±5 µm. Shown, not changed.
- Flank angles: the ISO table is in hand but has a second source at one pitch only, so it is not loaded.

# Note for Muse — gap round (2026-12-23, v79)

Harsh asked for a research pass over GAPS.md.
- Filled: JIC -5 (1/2-20) 14–15 ft-lb and -6 (9/16-18) 18–20 ft-lb, steel. Tompkins catalogue × Taipan "SAE J514" chart. The screen says
  these two come from a lower-running family than the Parker rows and that Danfoss prints 26 for -6.
- ASME B1.2-2025: new GO working plugs get a wear allowance (Fox Valley Metrology's example: 1/2-13 UNC-2B 0.4502–0.4505 in against
  0.4500–0.4503 under the 1983 rule). Added as a note in Thread masters, in the three-wire check when a GO plug reads over, and in
  Threads. One secondary source and one size, so no limit was changed.
- ISO 965-1:2026: grade 6 values compared with the free preview, none differs. ISO 2768:2026: the scope itself excludes distances.
- Searched, still open: ORB plugs, BSPP plugs (makers disagree), ISO 1179-2 Table 5, ISO 4406:2021 table, ISO 2768:2026 tables.
sw.js -> spc-tools-v79-gap-round.
Flags for Satureday:
- The 1983 GO plug limits may be out of date for gauges bought from now on. Needs ASME B1.2-2025 (wear allowance table).

# Note for Muse — Thread masters fits the phone in Safari (2026-12-23, v78)

The first run in Safari's engine found Thread masters 445 px wide on a 390 px phone (Chrome did not show it): the long text of
the "What do you need?" menu pushed the page wider. The four options are shorter (same choices, same order) and each tool now
clips at its own edge. No data changed. All tests OK in Chrome and Safari's engine. sw.js -> spc-tools-v78-safari-width.

# Note for Muse — honest verdicts, tests on every update (2026-12-23, v77)

Harsh approved a check of SPC Tools: tests on every update, a spot-check of the numbers, no green result for something
that was not checked, and clear edition labels. No new tools and no changed reference values.
- Verdicts. SPC: "capable" now needs a stable chart and at least 25 readings (before, a chart with signals, or 2 readings,
  could show green on Cpk alone). Stack-up: a blank nominal or tolerance is refused (it was counted as 0). Weld inspection:
  ACCEPT only when cracks, fusion, craters, weld size or reinforcement, undercut and porosity were all entered; otherwise
  it lists what is missing. Hole pattern and true position say when size was not checked.
- Old results. In 14 tools with a Calculate button, changing an input dims the result and labels it "Old result" until it is
  calculated again (before, the old PASS stayed on screen). Not covered: ncp and workbench, which work from imported files.
- ISO 2768. Tables, headings and the answer itself are labelled 1989. Beside the answer: the 2026 edition covers sizes only,
  not distances such as hole positions, and has no broken-edge table; H/K/L exist only in the withdrawn Part 2.
- Spot-check (2026-12-23), no errors found: 174 UN threads recalculated from the ASME B1.1 formulas; 28 UN gauge sets
  against the part limits; 54 metric threads against the ISO 965-1 formulas (differences only from the standard's own
  rounding); J1926-1 ports against the CPV Manufacturing table (10 sizes; their -2 chamfer diameter, 0.421, is the 3/8-24
  value and looks like their typo, ours is 0.358); JIC and heavy-duty ORB torques against a multi-maker range chart
  (whatsizebolt.com). ORB -10: ours (Parker) is 100 ft-lb, that chart gives 72-80 from Gates and Eaton. Makers differ; the
  app names Parker as its source. ORFS torques (SAE J1453 test torque, labelled as such) equal Air-Way's assembly chart on all
  8 sizes it lists; Parker's own ORFS torques are higher, as the screen says.
- Tests. .github/workflows/test-and-publish.yml runs tests/run-all.sh (Chrome) and tests/verdict.e2e.js (Safari's engine) on
  every push. New: tests/verdict.e2e.js, tests/unformula.test.js. cross.e2e.js no longer expects the Atlas -> SPC hint
  (removed from the Atlas at Harsh's request) and now signals failure. sw.js -> spc-tools-v77-honest-verdicts.
Flags for Satureday:
- Settings > Pages > Source: while it is "Deploy from a branch", an update goes live even if a test fails.
- ORB -10 torque: compare with the chart of the maker whose fittings are used.

# Note for Muse — GD&T helper (2026-12-11, v76)

Harsh asked (by voice) for an "ultimate GD&T helper / calculator" in SPC Tools — MMC, LMC and so on, with the calculator
that fits each symbol, from good sources. Built into the existing tool, now "GD&T helper & uncertainty" (Measure group).
New scope by explicit request; no tabulated reference values were added.
- Read a feature control frame (new default): pick the characteristic, controlled feature, Ø, tolerance, Ⓜ/Ⓛ, Ⓤ, Ⓟ,
  Ⓕ/Ⓣ and up to three datums with MMB/LMB. Draws the frame (symbols as SVG, so iPhone fonts don't matter), says in plain
  words what it means, flags illegal callouts (datum on a form control, Ⓜ on runout/circularity/cylindricity/profile/a
  plain surface, Ø where no axis is controlled, Ⓤ off profile or out of range, missing datum, a datum twice, MMB on a
  runout datum), and links to the calculator that fits, carrying the values across. Choosing a characteristic resets
  the frame to a legal one for it.
- Rules per ASME Y14.5-2018, each paired from two independent sources (verified 2026-12-11): [Z] the ZEISS poster "Form
  and location tolerances according to ASME Y14.5" and [B] GD&T Basics (gdandtbasics.com: runout, total runout, MMC and
  Ⓤ pages). Forum posts were read for context only, never as a source. 12 characteristics; concentricity and symmetry
  kept, marked as removed in 2018 (older drawings, ISO). Ⓤ: the value after it is the material-adding (outside) part [B][Z].
- New calculators: hole pattern from CMM Δx, Δy, size — each hole's own bonus, and datum shift from a datum feature at
  MMB used correctly: the pattern is translated as one (exact minimax by bisection over disc intersections), never added
  to each hole's tolerance; orientation / axis straightness with bonus; runout and flatness/straightness from indicator
  readings (FIM) or a least-squares plane through x, y, z points (stated as an upper bound of minimum-zone flatness);
  profile from deviations, equal or Ⓤ; minimum wall hole-to-edge and hole-to-hole from each hole's outer boundary.
  Existing bonus / virtual / resultant condition, fastener and GUM calculators unchanged.
Tests: tests/gdt.test.js (83 checks: the rule matrix typed from [Z][B]; boundaries equal gdMmc; datum-shift fit against
an 801×801 brute-force grid and 25 random patterns; plane fit vs NumPy; Ⓤ, FIM, wall hand-worked), tests/gdt.e2e.js
(19 checks at phone width, values typed by hand). All *.test.js and e2e OK (cross.e2e.js needs the Materials Atlas repo).
No page errors. sw.js → spc-tools-v76-gdt-helper.
Flags for Satureday:
- Datum shift is translation only. Rotation (when a second datum feature of size is also at MMB) and composite /
  simultaneous-requirement patterns are not modelled; the screen says so.
- Not built: composite position (two-tier frames), profile best-fit with datums, ISO 1101 differences beyond the removed
  symbols. Propose only if Harsh wants them.

# Note for Muse — Workbench: Tukey, Mann–Whitney, Kruskal–Wallis, normality, Sunday weeks (2026-12-11, v75)

Harsh's call (relayed by Saturday): build the items flagged in v74. Feature only; no reference data was added or changed.
- One-way ANOVA now adds Tukey comparisons (3 to 30 groups): grouping letters (means that share no letter differ), and every
  pair's difference with its simultaneous 95% interval, T and adjusted p (Tukey–Kramer when sizes differ). Studentized range
  by the Copenhaver–Holland algorithm (as R's ptukey); for DF over 5000 the chi-square weight is integrated directly (R's
  coarse scheme and its df > 25000 shortcut were off by up to 1e-5 there).
- Mann–Whitney (two groups, no normality assumed): medians, Hodges–Lehmann estimate of the difference (median of all
  pairwise differences, Minitab's point estimate), W = rank sum of sample 1, p exact when no ties and n1 + n2 <= 50, else the
  normal approximation corrected for ties and continuity (SciPy "asymptotic"). The method used is printed with the p.
- Kruskal–Wallis (several groups): N, median, mean rank and Minitab's Z per group; H and p not adjusted and adjusted for
  ties; warns when a group has fewer than 5 values.
- Normality: Anderson–Darling as Minitab (A², A²* = A²(1 + 0.75/n + 2.25/n²), D'Agostino–Stephens p, "< 0.005" below
  0.005), optionally by group, and a normal probability plot (Benard positions (i − 0.3)/(n + 0.4), fitted normal line).
  Same rule as the Data Check tool; the two implementations are checked against each other.
- Dates: new "Week (Sunday to Saturday)" grouping, each week named by its Sunday ("Week of 2026-12-06"), so a week across
  New Year stays one week and no numbering rule is involved. ISO weeks unchanged. Recipes carry it like the other periods.
Verification: tests/wbstats2.test.js (258 checks) against SciPy 1.18 — normal cdf/ppf to 1e-14/1e-12, studentized range
cdf/sf to 2e-8 (11 cases, k 2–20, df 2–40000; at df 40000 and 250000 against a direct double integral because SciPy
uses the infinite-DF formula there), q(0.95) to 1e-6 and three published table values (3.88, 4.23, 3.74), tukey_hsd p
and intervals on 4 data sets, letters consistent with the pairs, mannwhitneyu exact and asymptotic on 7 sets, kruskal on
4 sets (Z checked with its formula in NumPy), anderson A² on 6 sets with the p formula typed from the reference; hand-worked
cases for each. wbstats.e2e.js now 24 checks (all four tests in the browser at phone width vs SciPy for the fixture);
wbchart.e2e.js now 46 (cost by Sunday week vs pandas, empty weeks as 0). Fixture data unchanged; expected files extended.
All *.test.js and e2e OK (cross.e2e.js needs the Materials Atlas repo beside this one). sw.js → spc-tools-v75-tukey-ranks-normality.
Flags for Satureday:
- Still not in the workbench (Minitab has them): multiple regression, Mood's median test, a confidence interval for the
  Mann–Whitney estimate, equal-variances tests (Levene/Bartlett). Propose only if Harsh wants them.
- Harsh's iPhone test list from 2026-12-11 applies to these too (step 9: run normality, Tukey, Mann–Whitney, Kruskal–Wallis).

# Note for Muse — Workbench: stacked bars, recipes, statistics (2026-12-11, v74)

Harsh asked to finish the list. Feature only; no reference data was added or changed (NIST StRD files are test data).
- Stacked bars: chart type "Stacked bars: measure 1 split by the second column". Split values largest first; the top 4 are
  named (--s1..--s4), the rest join "Other (n)" in grey. Group order desc / A–Z / sheet / time. Averages and negative
  values are refused with a reason. Excel download: the Chart sheet holds the stacked rows and a native stacked chart.
- Recipes: save the steps (formula columns, combines, filters, grouping, measures, chart) by name, matched by column NAME
  so a reordered export works; kept in this browser (localStorage), and can be saved to / opened from a .json file. A
  recipe holds no data rows (values ticked in filters and combines are stored, e.g. "RC-04"). Steps that cannot be matched
  are listed and skipped.
- Statistics (new Statistics section in the workbench, on the rows kept): Describe (N, N missing, mean, SE mean, StDev,
  min, Q1, median, Q3, max; quartiles by the (n + 1)p rule as Minitab), one-way ANOVA with group means and pooled 95% CIs
  and a warning when spreads differ more than 2×, two-sample t (Welch) with 95% CI, chi-square test of association
  (Pearson, no continuity correction, warns when expected counts are below 5), simple regression and Pearson r with a
  scatter plot and fitted line. Each result has a plain reading at the 5% level. Results go to a Statistics sheet in the
  Excel download, only while the rows are unchanged.
  Numbers are centred on the data using their decimal text (so 13 constant leading digits keep their precision) and sums
  use Kahan summation.
Verification (tests/wbstats.test.js, 161 checks): NIST StRD certified values, ANOVA SiRstv, SmLs01–09, AtmWtAg and
regression Norris (files in tests/nist, from SciPy's test data). Minimum log relative error (digits agreeing):
AtmWtAg 10.8, SiRstv 14.7, SmLs01–09 15.0, Norris 13.3. p-values (t, F, chi-square), Welch t / df / p / CI, chi-square
statistic and (n+1)p quartiles agree with SciPy / NumPy to 1e-9 or better. tests/wbstats.e2e.js (14 checks) runs every test
in the browser at phone width against SciPy results for a made-up workbook. tests/wbchart.e2e.js now 45 checks
(stacked bars against a pandas cross-tab; a recipe applied to a second made-up export with reordered columns, saved and
imported). All *.test.js and e2e OK; no page errors. sw.js → spc-tools-v74-stats-recipes.
Flags for Satureday:
- Not in this release (Minitab has them): Tukey pairwise comparisons after ANOVA, normality tests, multiple regression,
  nonparametric tests (Mann-Whitney, Kruskal-Wallis). Propose if Harsh wants them.
- Recipes live in the browser; clearing Safari website data deletes them. The recipe file is the backup.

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

