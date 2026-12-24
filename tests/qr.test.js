/* Quick report calculations against tests/qr-fixture-expected.json (pandas) and hand-worked cases.
   The sheet is read here with openpyxl, so this also needs python3. Run: node tests/qr.test.js */
"use strict";
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const s = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const cut = (a, b) => s.slice(s.indexOf(a), s.indexOf(b));
const { WB, QR } = Function(cut("/* @@WB-CALC BEGIN", "/* @@WB-CALC END") + cut("/* @@QR-CALC BEGIN", "/* @@QR-CALC END") + "; return { WB, QR };")();
const E = JSON.parse(fs.readFileSync(path.join(__dirname, "qr-fixture-expected.json"), "utf8"));
let n = 0, fail = 0; const ok = (c, m, x) => { n++; if (!c) { fail++; console.log("FAIL", m, x === undefined ? "" : JSON.stringify(x)); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]);
const same = (rows, exp, m) => { const g = {}; rows.forEach((r) => { g[r.key === undefined ? r.label : r.key || "(blank)"] = r.value; }); eq(Object.keys(g).sort(), Object.keys(exp).sort(), m + " groups"); for (const k in exp) ok(Math.abs(g[k] - exp[k]) < 1e-6, m + " " + k, [g[k], exp[k]]); };
const py = spawnSync("python3", ["-c", `
import openpyxl, json, datetime as d
w = openpyxl.load_workbook(r'''${path.join(__dirname, "qr-fixture.xlsx")}''')["Log"]
f = lambda v: "" if v is None else str((v - d.datetime(1899,12,30)).days) if isinstance(v, d.datetime) else str(v)
print(json.dumps([[f(c) for c in r] for r in w.iter_rows(values_only=True)]))`], { encoding: "utf8" });
if (py.status) { console.log("FAIL python", py.stderr); process.exit(1); }
const grid = JSON.parse(py.stdout), t = WB.table(grid, WB.guessHeader(grid)), ro = QR.guess(t);
eq(ro, { date: 0, reason: 4, dept: 2, part: 1, other: 3, qty: 5, cost: 6 }, "columns found by name and content");
eq(QR.slashOrder(t, 0), "mdy", "slash dates: month first");
const p = QR.prep(t, ro, true, "2026-12-23");
eq([p.totals.length, p.future.length, p.future[0].text], [1, 1, "2062-05-05"], "total row and 2062 typing mistake found");
eq([QR.iso(p.min), QR.iso(p.max)], [E.min, E.max], "first and last date"); eq(p.unreadDates.length + p.blankDates, E.undated, "cells without a readable date");
const all = { kind: "all" }, B = (c) => QR.build(p, Object.assign({ report: "reason", measure: "cost", range: all, picks: {} }, c));
let m = B({}); same(m.table, E.reason_cost, "cost by reason"); eq([m.rows, m.unread.length, m.blanks, m.totals], [E.rows, E.unread_cost, E.blank_cost, 1], "rows, unread, blank, total row");
ok(m.table.every((x, i) => !i || m.table[i - 1].value >= x.value), "largest first"); ok(Math.abs(m.table[m.table.length - 1].cum - 1) < 1e-12, "cumulative ends at 100 %");
m.table.forEach((x) => eq(WB.key(x.best.label, true), E.best_dept[x.key || "(blank)"], "top department for " + x.label));
m = B({ report: "dept", measure: "qty" }); same(m.table, E.dept_qty, "pieces by department"); m = B({ report: "dept", measure: "n" }); same(m.table, E.dept_n, "records by department");
m = B({ range: { kind: "m1" } }); eq(m.rows, E.nov_rows, "previous month rows"); same(m.table, E.nov_reason_cost, "previous month cost by reason");
eq([m.rows + m.outside + m.noDate], [E.rows], "every row is used, outside the period, or undated");
const pk = { dept: { mode: "keep", keys: ["machining"] }, reason: { mode: "exclude", keys: [""] } };
m = B({ range: { kind: "m3" }, picks: pk }); same(m.table, E.last3_mach_no_blank, "last 3 months, Machining only, blank reasons left out");
m = B({ report: "trend", unit: "month" }); same(m.table.map((x) => ({ label: x.label, value: x.value })), E.month_cost, "cost by month"); eq(m.table.map((x) => x.n), Object.values(E.month_n), "records by month in time order");
eq([m.trendFuture, m.trendNoDate], [1, E.undated], "trend leaves out the future and undated rows, and says so"); eq(m.partial, ["Dec 2026"], "December is not complete"); eq(m.latest.label, "Nov 2026", "latest full month");
m = B({ report: "trend", unit: "week", measure: "n" }); same(m.table.map((x) => ({ label: x.label, value: x.value })), E.week_n, "records by week");
m = B({ report: "trend", unit: "month", split: true }); ok(Math.abs(WB.stackRows(m.r, { order: "time", periods: m.periods.map((x) => x.label), nSeg: 4 }).rows.reduce((a, r) => a + r.total, 0) - m.total) < 1e-6, "stacked bars add up to the total");
m = B({ picks: { dept: { mode: "keep", keys: [] } } }); ok(m.empty, "nothing picked gives an empty report, not everything");
/* dates */
const D = (v, x) => { const d = QR.dateOf(v, x); return d ? QR.iso(d) : null; };
[["15-Dec-2026"], ["15 December 2026"], ["Dec 15, 2026"], ["Tue, Dec 15, 2026"], ["20261215"], ["2026/12/15"], ["12/15/26"], ["15/12/2026", false], ["2026-12-15T08:30"], ["46371"]].forEach(([v, x]) => eq(D(v, x === undefined ? true : x), "2026-12-15", "date " + v));
["31-Feb-2026", "15/12/2026", "tbd", "", "12", "Q4 2026", "20261340"].forEach((v) => eq(D(v, true), null, "not a date: " + v));
const T = (a) => WB.table([["Date", "V"]].concat(a.map((x) => [x, "1"])), 0);
eq([["13/01/2026"], ["01/13/2026"], ["01/02/2026"], ["13/01/2026", "01/13/2026"], ["2026-01-02"]].map((a) => QR.slashOrder(T(a), 0)), ["dmy", "mdy", "either", "mixed", null], "slash date order");
/* columns: easy to mix up */
const G = (h, r, l) => { const x = WB.table([h].concat(r), 0), g = QR.guess(x, l), o = {}; for (const k in g) if (g[k] >= 0) o[k] = x.cols[g[k]]; return o; };
eq(G(["Due date", "Date found", "Cost center", "Defect qty", "Defect type", "Unit cost", "Total cost"], [["2026-01-09", "2026-01-02", "CC10", "3", "Dent", "5", "15"], ["2026-02-09", "2026-02-02", "CC20", "1", "Burr", "7", "7"]]),
  { date: "Date found", reason: "Defect type", dept: "Cost center", qty: "Defect qty", cost: "Total cost" }, "due date, cost center and unit cost are not mistaken");
eq(G(["Zed", "Why"], [["a", "b"]], { reason: { why: 1 } }).reason, "Why", "a column picked before is remembered by name"); eq(G(["Reason"], [["a"]], { reason: { "!reason": 1 } }).reason, undefined, "a refused column is not offered again");
/* a new value next month: exclude lets it in, keep does not */
const q = QR.prep(WB.table([["Reason"], ["A"], ["B"], ["C"]], 0), { date: -1, reason: 0, dept: -1, part: -1, other: -1, qty: -1, cost: -1 }, true, "2026-12-23");
eq([QR.build(q, { report: "reason", measure: "n", picks: { reason: { mode: "exclude", keys: ["a"] } } }).rows, QR.build(q, { report: "reason", measure: "n", picks: { reason: { mode: "keep", keys: ["a"] } } }).rows], [2, 1], "exclude and keep");
const ex = WB.table(QR.example(), 0); eq([ex.rows.length, QR.guess(ex)], [220, { date: 0, reason: 5, dept: 3, part: 2, other: 4, qty: 6, cost: 7 }], "example sheet");
/* What changed and Repeat problems, against pandas; the window edges by hand */
{ const cm = (r, exp, name) => { const g = {}; r.table.forEach((x) => { g[x.key || "(blank)"] = [x.now, x.was]; }); eq(Object.keys(g).sort(), Object.keys(exp).sort(), name + " groups"); for (const k in exp) ok(Math.abs(g[k][0] - exp[k][0]) < 1e-6 && Math.abs(g[k][1] - exp[k][1]) < 1e-6, name + " " + k, [g[k], exp[k]]); const S = (j) => Object.values(exp).reduce((a, x) => a + x[j], 0); ok(Math.abs(r.total - S(0)) < 1e-6 && Math.abs(r.was - S(1)) < 1e-6, name + " totals"); };
  const C = (c) => B(Object.assign({ report: "compare" }, c)), all0 = C({}); cm(all0, E.cmp_all, "last full month"); cm(C({ range: { kind: "m0" } }), E.cmp_m0, "this month, same days"); cm(C({ range: { kind: "m3" }, by: "dept", measure: "qty" }), E.cmp_m3_dept_qty, "3 months, same days"); cm(C({ range: { kind: "dates", from: "2026-08-10", to: "2026-09-08" } }), E.cmp_dates, "chosen dates");
  eq(all0.rows + all0.wasRows + all0.outside + all0.noDate, E.rows, "every row is now, before, outside, or undated"); const cs = all0.table.map((x) => x.change); ok(cs.every((v, i) => !i || !(cs[i - 1] <= 0 && v > 0)), "rises first"); ok(C({ range: { kind: "y0" } }).noBefore === true, "nothing before the sheet: says so"); ok(C({ range: { kind: "dates", from: "2026-03-10", to: "2026-04-30" } }).cutBefore === true, "earlier period not complete: says so");
  const w = (a, k) => { const x = QR.windows({ max: QR.day(a), min: QR.day("2020-01-01") }, { kind: k }); return [x.now.from, x.now.to, x.was.from, x.was.to].map(QR.iso).join(" "); };
  eq(w("2027-03-31", "m0"), "2027-03-01 2027-03-31 2027-02-01 2027-02-28", "March against February"); eq(w("2027-03-25", "m0"), "2027-03-01 2027-03-25 2027-02-01 2027-02-25", "same days"); eq(w("2027-01-10", "m1"), "2026-12-01 2026-12-31 2026-11-01 2026-11-30", "across a year"); eq(w("2027-01-10", "all"), "2026-12-01 2026-12-31 2026-11-01 2026-11-30", "part month: the last full one"); eq(w("2027-01-30", "all"), "2027-01-01 2027-01-31 2026-12-01 2026-12-31", "month nearly done counts as full"); eq(w("2028-02-29", "y0"), "2028-01-01 2028-02-29 2027-01-01 2027-02-28", "leap year"); eq(w("2027-02-10", "m12"), "2026-03-01 2027-02-10 2025-03-01 2026-02-10", "12 months"); eq(w("2026-12-29", "m3"), "2026-10-01 2026-12-31 2026-07-01 2026-09-30", "a quarter");
  const r = B({ report: "repeat", min: 10 }), g = {}; r.table.forEach((x) => { g[x.key] = [x.n, x.value, QR.iso(x.first), QR.iso(x.last), x.days]; }); eq(Object.keys(g).sort(), Object.keys(E.repeat).sort(), "repeat problems found"); for (const k in E.repeat) ok(g[k] && E.repeat[k].every((v, i) => typeof v === "number" ? Math.abs(g[k][i] - v) < 1e-6 : g[k][i] === v), "repeat " + k, [g[k], E.repeat[k]]); eq(r.skip, E.repeat_skip, "no reason: left out and counted"); eq(B({ report: "repeat", min: 999 }).table.length, 0, "none"); ok(r.table.every((x, i) => !i || r.table[i - 1].n >= x.n), "most often first"); }
console.log(fail ? "FAILED " + fail + " of " + n : "OK " + n + " quick report checks passed"); process.exit(fail ? 1 : 0);
