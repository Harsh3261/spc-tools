/* Verification for the Data workbench maths (WB block in index.html).
   Run: node tests/wb.test.js
   The WB block is extracted verbatim from index.html, so the tested code is the
   shipped code. Expected values are worked by hand from the small tables below.
   The Excel writer is checked by reading its file back with Python's zipfile
   (CRC check) and openpyxl, which are independent of this code. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os"), { spawnSync } = require("child_process");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const m = html.match(/\/\* @@WB-CALC BEGIN[\s\S]*?\/\* @@WB-CALC END \*\//);
if (!m) { console.error("WB block not found in index.html"); process.exit(1); }
const ctx = { TextEncoder }; vm.createContext(ctx); vm.runInContext(m[0] + "\nthis.WB = WB;", ctx);
const WB = ctx.WB;
let pass = 0, fail = 0;
const same = (a, b, label) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (ok) pass++; else { fail++; console.log("FAIL", label, "got", JSON.stringify(a), "expected", JSON.stringify(b)); } };
const near = (a, b, label) => { if (Math.abs(a - b) < 1e-9) pass++; else { fail++; console.log("FAIL", label, "got", a, "expected", b); } };

/* ---- number reading ---- */
const N = (s) => { const r = WB.num(s); return r.kind === "num" ? r.value : r.kind; };
same(N("1234.5"), 1234.5, "plain");
same(N("-3"), -3, "negative");
same(N("1,234.50"), 1234.5, "thousands comma");
same(N("$1,234.50"), 1234.5, "dollar");
same(N("-$12"), -12, "minus dollar");
same(N("($12.00)"), -12, "brackets = credit");
same(N("12 CAD"), 12, "CAD suffix");
same(N("CA$12"), 12, "CA$ prefix");
same(N(" 7 "), 7, "spaces");
same(N(""), "blank", "blank");
same(N("   "), "blank", "spaces only");
same(N("1,5"), "bad", "decimal comma not guessed");
same(N("12,34"), "bad", "odd comma group");
same(N("n/a"), "bad", "text");
same(N("12%"), "bad", "percent not guessed");
same(N("1e3"), 1000, "exponent (as Excel writes big numbers)");

/* ---- keys ---- */
same(WB.key("  Dep  10 ", true), "dep 10", "clean key");
same(WB.key("Dep 10", true), "dep 10", "non-breaking space");
same(WB.key(" Dep 10", false), " Dep 10", "exact key");

/* ---- header guess and table ---- */
const grid = [["Scrap log"], [], ["Department", "Reason", "Cost", ""], ["Dep 10", "RC-1", "100", ""], ["dep 10 ", "RC-2", "$50.50", ""], ["", "", "", ""], ["Dep 20", "RC-1", "n/a"], ["DEP 20", "RC-4", "(10)"], ["Dep 30", "", ""]];
same(WB.guessHeader(grid), 2, "header row skips title and blank row");
same(WB.guessHeader([["1", "2"], ["3", "4"]]), 0, "all numbers: first row");
const t = WB.table(grid, 2);
same(t.cols, ["Department", "Reason", "Cost"], "columns (trailing empty column dropped)");
same(t.rows.length, 5, "blank rows dropped");
same(t.rowNo, [4, 5, 7, 8, 9], "sheet row numbers kept");
same(WB.table([["A", "A", ""], ["1", "2", "3"]], 0).cols, ["A", "A (2)", "Column C"], "duplicate and missing names");

/* ---- profile ---- */
const p = WB.profile(t, 0, null, true);
same(p.values.map((v) => [v.label, v.n, v.spellings]), [["Dep 10", 2, 2], ["Dep 20", 2, 2], ["Dep 30", 1, 1]], "values merged by clean key");
same(WB.profile(t, 0, null, false).values.length, 5, "exact matching keeps every spelling");
const pc = WB.profile(t, 2, null, true);
same([pc.blanks, pc.nums, pc.text], [1, 3, 1], "cost column: 1 blank, 3 numbers, 1 text");

/* ---- filters ---- */
let ap = WB.apply(t, [{ col: "Reason", mode: "exclude", keys: ["rc-4"] }], true);
same(ap.idx, [0, 1, 2, 4], "exclude RC-4");
same(ap.steps[0].removed, 1, "one row removed");
ap = WB.apply(t, [{ col: "Reason", mode: "exclude", keys: [""] }], true);
same(ap.idx, [0, 1, 2, 3], "exclude blank");
ap = WB.apply(t, [{ col: "Department", mode: "keep", keys: ["dep 10", "dep 20"] }, { col: "Reason", mode: "exclude", keys: ["rc-1"] }], true);
same(ap.idx, [1, 3], "keep then exclude, in order");
same(ap.steps.map((s) => s.removed), [1, 2], "removed per step");
same(WB.apply(t, [{ col: "Nope", mode: "keep", keys: ["x"] }], true).steps[0], { removed: 0, missing: true }, "missing column skipped");

/* ---- find ---- */
const f = WB.find(t, ap.idx.length ? [0, 1, 2, 3, 4] : [], "dep 2", true);
same(f.vals.map((h) => [t.cols[h.col], h.values.map((v) => v.label)]), [["Department", ["Dep 20"]]], "find 'dep 2'");
same(WB.find(t, [0, 1, 2, 3, 4], "cost", true).cols, [2], "find a column by name");

/* ---- summarize: cost by department, all rows ----
   Dep 10: 100 + 50.50 = 150.50 (2 rows); Dep 20: n/a unreadable, (10) = -10 -> -10 (2 rows, 1 unread);
   Dep 30: blank -> 0 (1 row, 1 blank). Total 140.50. */
const s = WB.summarize(t, [0, 1, 2, 3, 4], { g1: 0, g2: -1, val: 2, how: "sum", clean: true });
same(s.groups.map((g) => [g.label, g.n, g.value]), [["Dep 10", 2, 150.5], ["Dep 20", 2, -10], ["Dep 30", 1, 0]], "sum by department");
near(s.total, 140.5, "grand total");
same(s.unread, [{ row: 7, text: "n/a" }], "unreadable cell listed by sheet row");
same(s.blanks, 1, "blank value counted");
const sm = WB.summarize(t, [0, 1, 2, 3, 4], { g1: 0, g2: -1, val: 2, how: "mean", clean: true });
same(sm.groups.map((g) => g.value), [75.25, -10, null], "averages (no numbers -> none)");
near(sm.total, 140.5 / 3, "overall average of the 3 numbers");
const sc = WB.summarize(t, [0, 1, 2, 3, 4], { g1: 0, g2: -1, val: -1, how: "count", clean: true });
same([sc.groups.map((g) => g.value), sc.total], [[2, 2, 1], 5], "counts");
const sx = WB.summarize(t, [0, 1, 2, 3, 4], { g1: 0, g2: 1, val: 2, how: "sum", clean: true });
same([sx.cross.cell("dep 10", "rc-1"), sx.cross.cell("dep 10", "rc-2"), sx.cross.cell("dep 20", "rc-4"), sx.cross.cell("dep 30", "rc-1")], [100, 50.5, -10, null], "cross-tab cells");

/* ---- pareto ---- */
const P = WB.pareto([{ label: "A", value: 50, n: 1 }, { label: "B", value: 30, n: 1 }, { label: "C", value: 15, n: 1 }, { label: "D", value: 5, n: 1 }, { label: "E", value: 0, n: 1 }, { label: "F", value: -2, n: 1 }]);
same(P.rows.map((r) => [r.label, r.pct, r.cum]), [["A", 50, 50], ["B", 30, 80], ["C", 15, 95], ["D", 5, 100]], "pareto % and cumulative %");
same(P.vital.map((r) => r.label), ["A", "B"], "vital few up to 80%");
same(P.left.map((g) => g.label), ["E", "F"], "zero and negative left out");

/* ---- dates ---- */
same(WB.serialDate(46296), "2026-10-01", "Excel serial 46296 = 2026-10-01");
const td = WB.table([["Date", "x"], ["46296", "a"], ["46297", "b"]], 0);
same([td.dates, WB.show(td, 0, "46296")], [[true, false], "2026-10-01"], "date column shown as yyyy-mm-dd");

/* ---- Excel writer, read back by Python ---- */
const out = path.join(os.tmpdir(), "wb-test-" + process.pid + ".xlsx");
fs.writeFileSync(out, Buffer.from(WB.xlsx([
  { name: "Rows: kept/[1]", rows: [["Date", "Part", "Cost", "Note"], ["46296", "0012", "1234.5", "ok & <fine>"], ["46297", "XA-1", "$1,200.00", ""]], dateCols: [true, false, false, false] },
  { name: "Summary", rows: [["Dept", "Rows", "Total"], ["Dep 10", 2, { f: 150.5, fmt: "money" }], ["Total", 5, { f: 0.25, fmt: "pct" }]] },
])));
const py = spawnSync("python3", ["-c", `
import zipfile, json, sys
from openpyxl import load_workbook
z = zipfile.ZipFile(sys.argv[1]); bad = z.testzip()
wb = load_workbook(sys.argv[1])
ws = wb.worksheets[0]; ws2 = wb.worksheets[1]
print(json.dumps({"crc": bad, "names": wb.sheetnames,
  "r2": [str(ws.cell(2, 1).value)[:10], ws.cell(2, 2).value, ws.cell(2, 3).value, ws.cell(2, 4).value],
  "r3": [ws.cell(3, 2).value, ws.cell(3, 3).value, ws.cell(3, 4).value],
  "bold": ws.cell(1, 1).font.b, "datefmt": ws.cell(2, 1).number_format,
  "s": [ws2.cell(2, 2).value, ws2.cell(2, 3).value, ws2.cell(3, 3).value, ws2.cell(3, 3).number_format], "freeze": ws.freeze_panes}))
`, out], { encoding: "utf8" });
fs.unlinkSync(out);
if (py.status) { fail++; console.log("FAIL python read-back", py.stderr); }
else {
  const r = JSON.parse(py.stdout);
  same(r.crc, null, "zip CRCs valid");
  same(r.names, ["Rows kept 1", "Summary"], "sheet name cleaned of : / [ ]");
  same(r.r2, ["2026-10-01", "0012", 1234.5, "ok & <fine>"], "date as a date, leading-zero part as text, number as number, text escaped");
  same(r.r3, ["XA-1", "$1,200.00", null], "currency text kept as typed; empty cell empty");
  same([r.bold, r.datefmt, r.freeze], [true, "yyyy\\-mm\\-dd", "A2"], "bold header, date format, frozen header");
  same(r.s, [2, 150.5, 0.25, "0.0%"], "summary numbers and % format");
}

/* ---- formula columns (expected values worked by hand) ---- */
const fc = ["Dept", "Reason", "Cost", "Saved qty", "Scrap qty"];
same(WB.parse("[saved  QTY] + [Scrap qty] * 2", fc).refs, [3, 4], "column names matched ignoring case and spaces");
same(WB.parse("[Cost] / ([Saved qty] + [Scrap qty]", fc).error, "A ( has no closing ).", "unclosed bracket refused");
same(WB.parse("[Nope] + 1", fc).error, "No column named [Nope].", "unknown column refused");
same(WB.parse("[Cost] +", fc).error, "The formula ends too early.", "dangling operator refused");
same(WB.parse("[Cost] 5", fc).error, "“5” is in the wrong place.", "two values with no operator refused");
same(WB.parse("", fc).error, "Type a formula.", "empty formula refused");
same(!!WB.parse("SUM([Cost])", fc).error, true, "functions are not guessed at");
const EV = (f, row, bz) => { const r = WB.evalRow(WB.parse(f, fc).ast, row, bz); return r.kind === "num" ? r.value : r.kind + (r.why ? ":" + r.why : ""); };
const row1 = ["A", "RC-01", "$1,200.50", "3", "4"];
same(EV("[Saved qty] + [Scrap qty]", row1, true), 7, "3 + 4 = 7");
same(EV("[Cost] / ([Saved qty] + [Scrap qty])", row1, true), 171.5, "1200.50 / 7 = 171.5");
same(EV("2 + 3 * 4", row1, true), 14, "times before plus");
same(EV("(2 + 3) * 4", row1, true), 20, "brackets first");
same(EV("10 - 4 - 3", row1, true), 3, "minus works left to right");
same(EV("12 / 4 / 3", row1, true), 1, "divide works left to right");
same(EV("-[Scrap qty] + 10", row1, true), 6, "unary minus");
same(EV("[Saved qty] x 2 ÷ 3", row1, true), 2, "x and ÷ as Excel users type them");
same(EV("0.1 + 0.2", row1, true), 0.3, "0.1 + 0.2 shows as 0.3");
same(EV("[Saved qty] + [Scrap qty]", ["A", "x", "", "", "5"], true), 5, "blank counts as 0 when asked");
same(EV("[Saved qty] + [Scrap qty]", ["A", "x", "", "", "5"], false), "blank", "blank gives blank otherwise");
same(EV("[Saved qty] + [Scrap qty]", ["A", "x", "", "n/a", "5"], true), "bad:text “n/a”", "text is reported, never read as 0");
same(EV("[Cost] / [Saved qty]", ["A", "x", "10", "0", "5"], true), "bad:divide by 0", "divide by zero reported");
const ct = WB.table([["Dept", "Reason", "Cost", "Saved qty", "Scrap qty"], ["A", "R1", "100", "2", "1"], ["A", "R2", "50", "", "3"], ["B", "R1", "30", "n/a", "1"]], 0);
const ac = WB.addCalcs(ct, [{ name: "Total pieces", formula: "[Saved qty]+[Scrap qty]", blankZero: true }, { name: "Cost per piece", formula: "[Cost]/[Total pieces]" }, { name: "cost", formula: "1" }], true);
same(ac.t.cols, ["Dept", "Reason", "Cost", "Saved qty", "Scrap qty", "Total pieces", "Cost per piece"], "formula columns added in order; duplicate name refused");
same(ac.t.rows.map((r) => [r[5], r[6]]), [["3", "33.3333333333"], ["3", "16.6666666667"], ["", ""]], "values per row; a later formula uses an earlier one");
same(ac.results.map((r) => r.ok), [true, true, false], "third formula refused");
same(ac.results[0].bad, [{ row: 4, why: "text “n/a”" }], "unreadable row reported by its sheet row");
same(ac.results[1].bad, [{ row: 4, why: "Total pieces could not be worked out" }], "a cell an earlier formula could not work out is not read as 0 or blank");
same(ct.cols.length, 5, "the original table is not changed");

/* ---- several measures, chart rows, cumulative %, axis ---- */
const mt = WB.table([["Reason", "Cost", "Pieces"], ["R1", "100", "3"], ["R2", "300", "1"], ["R1", "50", "4"], ["R3", "20", "10"], ["R4", "10", "2"], ["R3", "", "2"]], 0);
const mm = WB.multi(mt, [0, 1, 2, 3, 4, 5], 0, [{ val: 1, how: "sum" }, { val: 2, how: "sum" }, { val: -1, how: "count" }, { val: 1, how: "mean" }], true);
same(mm.groups.map((g) => [g.label, g.vals]), [["R1", [150, 7, 2, 75]], ["R2", [300, 1, 1, 300]], ["R3", [20, 12, 2, 20]], ["R4", [10, 2, 1, 10]]], "per group: cost total, pieces total, rows, cost average (blank skipped)");
same(mm.totals, [480, 22, 6, 96], "totals: 480, 3+1+4+10+2+2 = 22, 6 rows, average 480/5 = 96");
const cr = WB.chartRows(mm.groups, [{ how: "sum" }, { how: "sum" }, { how: "count" }, { how: "mean" }], { order: "desc", sortBy: 0, max: 3 });
same(cr.map((r) => [r.label, r.vals]), [["R2", [300, 1, 1, 300]], ["R1", [150, 7, 2, 75]], ["All others (2)", [30, 14, 3, 15]]], "largest first; others = 20+10, 12+2, 3 rows, average of their 2 costs (20+10)/2 = 15");
same(WB.chartRows(mm.groups, [{ how: "sum" }], { order: "az", max: 10 }).map((r) => r.label), ["R1", "R2", "R3", "R4"], "A to Z");
same(WB.chartRows(WB.multi(WB.table([["G"], ["R10"], ["R9"]], 0), [0, 1], 0, [{ val: -1, how: "count" }], true).groups, [{ how: "count" }], { order: "az" }).map((r) => r.label), ["R9", "R10"], "A to Z sorts numbers as numbers");
same(WB.cumPct(cr, 0).map((x) => Math.round(x * 100) / 100), [62.5, 93.75, 100], "cumulative %: 300/480, 450/480, 480/480");
same(WB.cumPct([{ vals: [5] }, { vals: [-1] }], 0), null, "no cumulative % with a negative value");
const na = WB.niceAxis(0, 480); same([na.min, na.max, na.step], [0, 500, 100], "axis 0 to 480 -> 0..500 by 100");
const nb = WB.niceAxis(-12, 37); same([nb.min, nb.max, nb.step], [-20, 40, 10], "axis -12 to 37 -> -20..40 by 10");
const nc = WB.niceAxis(0, 0.37); same([nc.min, nc.max, nc.step, nc.ticks.length], [0, 0.4, 0.1, 5], "small numbers");

/* ---- native Excel chart inside the xlsx: read back independently ---- */
const out2 = path.join(os.tmpdir(), "wb-chart-" + process.pid + ".xlsx");
fs.writeFileSync(out2, Buffer.from(WB.xlsx([{ name: "Chart", rows: [["Reason", "Total Cost", "Total pieces", "Cumulative %"], ["R2", { f: 300, fmt: "money" }, 1, { f: 0.625, fmt: "pct" }], ["R1", { f: 150, fmt: "money" }, 7, { f: 0.9375, fmt: "pct" }], ["All others (2)", { f: 30, fmt: "money" }, 14, { f: 1, fmt: "pct" }]],
  chart: { title: "Cost and pieces by Reason", catCol: 0, yTitle: "Total Cost", y2Title: "Total pieces", series: [{ col: 1, kind: "bar", axis: "L", color: "257DE0" }, { col: 2, kind: "line", axis: "R", color: "00B894" }] } }, { name: "Steps", rows: [["Step"]] }])));
const py2 = spawnSync("python3", ["-c", `
import zipfile, json, sys, re
from openpyxl import load_workbook
z = zipfile.ZipFile(sys.argv[1]); bad = z.testzip()
c = z.read("xl/charts/chart1.xml").decode()
ct = z.read("[Content_Types].xml").decode()
wb = load_workbook(sys.argv[1])
import xml.dom.minidom as md
md.parseString(c)
print(json.dumps({"crc": bad, "names": wb.sheetnames, "bar": c.count("<c:barChart>"), "line": c.count("<c:lineChart>"), "valAx": c.count("<c:valAx>"),
  "refs": re.findall(r"<c:f>([^<]+)</c:f>", c), "right": 'axPos val="r"' in c, "ctypes": ("chart1.xml" in ct) and ("drawing1.xml" in ct),
  "sheet2drawing": "drawing" in z.read("xl/worksheets/sheet1.xml").decode() and "drawing" not in z.read("xl/worksheets/sheet2.xml").decode(),
  "vals": [ [x.value for x in r] for r in wb["Chart"].iter_rows(min_row=2)]}))
`, out2], { encoding: "utf8" });
fs.unlinkSync(out2);
if (py2.status) { fail++; console.log("FAIL python chart read-back", py2.stderr); }
else {
  const r = JSON.parse(py2.stdout);
  same([r.crc, r.names, r.bar, r.line, r.valAx, r.right, r.ctypes, r.sheet2drawing], [null, ["Chart", "Steps"], 1, 1, 2, true, true, true], "chart part: one bar chart, one line chart on a right axis, parts registered, drawing on the Chart sheet only");
  same(r.refs, ["'Chart'!$B$1", "'Chart'!$A$2:$A$4", "'Chart'!$B$2:$B$4", "'Chart'!$C$1", "'Chart'!$A$2:$A$4", "'Chart'!$C$2:$C$4"], "series point at the right cells");
  same(r.vals, [["R2", 300, 1, 0.625], ["R1", 150, 7, 0.9375], ["All others (2)", 30, 14, 1]], "chart data cells");
}

/* ---- dates into periods (ISO weeks checked against Python's isocalendar below) ---- */
const D = (v, mdy) => { const d = WB.dateOf(v, mdy); return d ? d.toISOString().slice(0, 10) : null; };
same([D("46296", true), D(46296.75, true), D("2026-10-01", true), D("2026-10-01 14:30", true), D("03/04/2026", true), D("03/04/2026", false), D("31/04/2026", false), D("13/04/2026", true), D("2026-02-30", true), D("Oct 1", true), D("12", true)],
  ["2026-10-01", "2026-10-01", "2026-10-01", "2026-10-01", "2026-03-04", "2026-04-03", null, null, null, null, null], "dates: serial, time ignored, ISO text, slash both ways, impossible dates refused");
const PL = (s, u) => WB.periodOf(WB.dateOf(s, true), u).label;
same([PL("2026-10-01", "month"), PL("2026-10-01", "quarter"), PL("2026-10-01", "year"), PL("2026-10-01", "day")], ["Oct 2026", "Q4 2026", "2026", "2026-10-01"], "month, quarter, year, day labels");
const isoDays = ["2020-12-31", "2021-01-01", "2021-01-03", "2021-01-04", "2024-12-30", "2025-12-28", "2026-01-01", "2026-06-15", "2026-12-28", "2027-01-03", "2015-12-31", "2016-01-03"];
const pyIso = spawnSync("python3", ["-c", "import sys,datetime,json\nprint(json.dumps(['%d-W%02d' % datetime.date.fromisoformat(d).isocalendar()[:2] for d in sys.argv[1:]]))", ...isoDays], { encoding: "utf8" });
same(isoDays.map((d) => PL(d, "week")), JSON.parse(pyIso.stdout), "ISO weeks match Python's isocalendar (year-end edge cases)");
const pt = WB.table([["Date", "Cost"], ["46296", "10"], ["2026-12-15", "5"], ["n/a", "3"], ["", "1"], ["46300", "2"]], 0);
const wp = WB.withPeriod(pt, 0, "month", true);
same(wp.periods, ["Oct 2026", "Nov 2026", "Dec 2026"], "every month from first to last, gap month included");
same(wp.t.rows.map((r) => r[2]), ["Oct 2026", "Dec 2026", "(no date)", "(no date)", "Oct 2026"], "period per row; text and blank dates as (no date)");
same(wp.unread, [{ row: 4, text: "n/a" }], "the text date is named by its sheet row");
const wm = WB.multi(wp.t, [0, 1, 2, 3, 4], wp.col, [{ val: 1, how: "sum" }, { val: 1, how: "mean" }], true);
same(WB.chartRows(wm.groups, [{ how: "sum" }, { how: "mean" }], { order: "time", periods: wp.periods }).map((r) => [r.label, r.vals]),
  [["Oct 2026", [12, 6]], ["Nov 2026", [0, null]], ["Dec 2026", [5, 5]], ["(no date)", [4, 2]]], "time order: gap month 0 (no average), (no date) last");
same(WB.chartRows(wm.groups, [{ how: "sum" }, { how: "mean" }], { order: "time", periods: wp.periods, max: 2 }).map((r) => r.label), ["Dec 2026", "(no date)"], "time order keeps the most recent, never All others");
const ww = WB.withPeriod(WB.table([["Date"], ["2026-12-30"], ["2027-01-12"]], 0), 0, "week", true);
same(ww.periods, ["2026-W53", "2027-W01", "2027-W02"], "weeks across a 53-week year end");
same([WB.looksDates(pt, 0, null, true), WB.looksDates(pt, 1, null, true)], [false, false], "a column with a text date in 4 is not 90% dates; cost is not dates");
same(WB.looksDates(WB.table([["When"], ["2026-10-01"], ["10/02/2026"]], 0), 0, null, true), true, "text dates recognised without 'date' in the name");

/* ---- combine values into one group ---- */
const gt = WB.table([["Dept", "Cost"], ["Dep 10", "1"], ["dep 10 ", "2"], ["Dep 20", "4"], ["Paint", "8"]], 0);
const cb = WB.combine(gt, [{ col: "Dept", keys: ["dep 10", "dep 20"], label: "Machining" }, { col: "Nope", keys: ["x"], label: "y" }], true);
same(cb.t.rows.map((r) => r[0]), ["Machining", "Machining", "Machining", "Paint"], "Dep 10 (two spellings) and Dep 20 read as Machining");
same(cb.hits, [3, -1], "rows changed; missing column reported");
same(gt.rows[0][0], "Dep 10", "the original table is not changed");
same(WB.summarize(cb.t, [0, 1, 2, 3], { g1: 0, g2: -1, val: 1, how: "sum", clean: true }).groups.map((g) => [g.label, g.value]), [["Machining", 7], ["Paint", 8]], "combined group totals 1 + 2 + 4 = 7");

/* ---- stacked bars ---- */
const stt = WB.table([["Dept", "Reason", "Cost"], ["A", "R1", "10"], ["A", "R2", "5"], ["B", "R1", "1"], ["B", "R3", "2"], ["C", "R4", "4"], ["C", "R5", "3"], ["A", "R5", "1"]], 0);
const sr = WB.summarize(stt, [0, 1, 2, 3, 4, 5, 6], { g1: 0, g2: 1, val: 2, how: "sum", clean: true });
const S1 = WB.stackRows(sr, { order: "desc", nSeg: 3 });
same(S1.segs, ["R1", "R2", "R4", "Other (2)"], "split values largest first (R1 11, R2 5, R4 4), the rest (R5 4, R3 2) as Other; tie R4/R5 kept in sheet order");
same(S1.rows.map((r) => [r.label, r.segs, r.total]), [["A", [10, 5, 0, 1], 16], ["C", [0, 0, 4, 3], 7], ["B", [1, 0, 0, 2], 3]], "segments per group, groups by total");
const S2 = WB.stackRows(sr, { order: "desc", nSeg: 3, max: 2 });
same(S2.rows.map((r) => [r.label, r.segs, r.total]), [["A", [10, 5, 0, 1], 16], ["All others (2)", [1, 0, 4, 5], 10]], "All others adds the folded groups segment by segment");
const sn = WB.summarize(WB.table([["G", "S", "V"], ["A", "x", "-1"], ["A", "y", "3"]], 0), [0, 1], { g1: 0, g2: 1, val: 2, how: "sum", clean: true });
same(WB.stackRows(sn, { order: "desc" }).error, "neg", "a negative value is refused, not stacked");

console.log(fail ? `wb.test: ${fail} FAILED, ${pass} passed` : `wb.test: OK (${pass} checks)`);
process.exit(fail ? 1 : 0);
