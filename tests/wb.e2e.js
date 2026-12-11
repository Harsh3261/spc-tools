/* End-to-end check of the Data workbench in a real browser at phone width, against
   the made-up workbook tests/wb-fixture.xlsx and its independently computed totals
   (tests/wb-fixture-expected.json, from make_wb_fixture.py, pandas).
   Scenario: import -> header row found -> find "dep 10" -> open Reason code,
   exclude RC-04 and RC-11 -> total Cost by Department (Pareto) -> split by Reason
   -> download the Excel file and read it back with openpyxl.
   Run: NODE_PATH=<dir with playwright-core> CHROME=/path/to/chrome node tests/wb.e2e.js */
"use strict";
const { chromium } = require("playwright-core");
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), EXP = JSON.parse(fs.readFileSync(path.join(__dirname, "wb-fixture-expected.json"), "utf8"));
let pass = 0, fail = 0;
const ok = (c, label, extra) => { if (c) pass++; else { fail++; console.log("FAIL", label, extra === undefined ? "" : JSON.stringify(extra)); } };
const money = (x) => Number(x).toLocaleString("en-US", { minimumFractionDigits: Math.abs(x - Math.round(x)) < 1e-9 ? 0 : 2, maximumFractionDigits: Math.abs(x - Math.round(x)) < 1e-9 ? 0 : 2 });
const LABEL = EXP.labels;

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, locale: "en-US" });
  const pg = await ctx.newPage();
  const errs = []; pg.on("pageerror", (e) => errs.push(String(e)));
  await pg.goto("file://" + path.join(ROOT, "index.html"));
  await pg.click("#clbtn-analyse"); await pg.click("#toolPicker"); await pg.waitForTimeout(250); await pg.click("#tabbtn-wb"); await pg.waitForTimeout(250);
  ok(await pg.isVisible("#tool-wb"), "workbench opens from the Analyse group");

  await pg.setInputFiles("#wbFile", path.join(__dirname, "wb-fixture.xlsx"));
  await pg.waitForSelector("#wbSetup:not(.hidden)");
  ok(/^Row 3: Date/.test(await pg.$eval("#wbHdr", (e) => e.selectedOptions[0].textContent)), "column names found on row 3 (title and blank row skipped)", await pg.$eval("#wbHdr", (e) => e.selectedOptions[0].textContent));
  ok(await pg.isVisible("#wbSheet"), "two sheets: the sheet picker is shown");
  ok((await pg.textContent("#wbInfo")).startsWith(EXP.data_rows + " data rows and 6 columns"), "row and column count", await pg.textContent("#wbInfo"));
  const gridDate = await pg.$eval("#wbGrid tr:nth-child(2) td:nth-child(2)", (e) => e.textContent);
  ok(gridDate === "2026-10-01", "dates shown as dates in the preview", gridDate);

  /* find "dep 10": every spelling is one value */
  await pg.fill("#wbFind", "dep 10");
  const hits = await pg.$$eval("#wbFindOut .wbfilter", (els) => els.map((e) => e.innerText.replace(/\s+/g, " ")));
  ok(hits.length === 1 && hits[0].includes("in Department · " + EXP.dep10_rows_all + " rows"), "find 'dep 10' gives one value with all its rows", hits);

  /* open Reason code, tick RC-04 and RC-11, exclude */
  await pg.click('#wbCols [data-wbcol="2"]');
  await pg.fill("#wbValFind", "rc-04"); await pg.check('#wbVals input');
  await pg.fill("#wbValFind", ""); await pg.dispatchEvent("#wbValFind", "input");
  ok(await pg.$eval("#wbVals", (e) => e.querySelectorAll("input:checked").length) === 0, "list redrawn when the search is cleared (ticks are per view)");
  /* tick both in the full list */
  await pg.$$eval("#wbVals label", (els) => els.forEach((l) => { if (/^(RC-04|RC-11)\b/.test(l.innerText.trim())) l.querySelector("input").checked = true; }));
  await pg.click("#wbExcl");
  const flt = await pg.$eval("#wbFilters", (e) => e.innerText.replace(/\s+/g, " "));
  ok(/Exclude Reason code: (RC-04, RC-11|RC-11, RC-04) /.test(flt) && flt.includes((EXP.removed_rc04 + EXP.removed_rc11) + " rows removed") && flt.includes(EXP.kept_rows + " of " + EXP.data_rows + " rows kept"), "filter listed with rows removed", flt);

  /* total cost by department, Pareto */
  await pg.selectOption("#wbG1", "1"); await pg.selectOption("#wbVal", "5"); await pg.selectOption("#wbHow", "sum"); await pg.selectOption("#wbChart", "pareto");
  await pg.click("#wbGo"); await pg.waitForSelector("#wbResults:not(.hidden)");
  const tiles = await pg.$$eval("#wbTiles .stat", (els) => els.map((e) => e.innerText.split("\n").filter(Boolean)));
  const tv = (k) => (tiles.find((t) => t[0].toLowerCase() === k.toLowerCase()) || [])[1];
  ok(tv("Rows used") === String(EXP.kept_rows), "rows used", tiles);
  ok(tv("Grand total") === money(EXP.total_cost), "grand total cost", [tv("Grand total"), money(EXP.total_cost)]);
  ok(tv("Values not read") === String(EXP.unread_rows.length), "unreadable cost cells counted");
  const flags = await pg.$eval("#wbFlags", (e) => e.innerText);
  ok(EXP.unread_rows.every((r) => flags.includes("row " + r + " ")), "unreadable cells named by sheet row", flags);
  ok(new RegExp(EXP.blank_cost + " rows? had no value").test(flags), "blank costs reported");
  const par = await pg.$eval("#wbOut .qcchart svg", (s) => ({ labels: [...s.querySelectorAll("text.qc-ax title")].map((x) => x.textContent), vals: [...s.querySelectorAll("text.qc-val")].map((x) => x.textContent) }));
  const expD = Object.entries(EXP.by_dept_cost).sort((a, b) => b[1] - a[1]);
  ok(par.labels.join() === expD.map((x) => LABEL[x[0]]).join() && par.vals.join() === expD.map((x) => money(x[1])).join(), "Pareto: departments merged, ordered and totalled", [par, expD]);
  const tbl = await pg.$$eval("#wbOut table:first-of-type tr", (trs) => trs.slice(1).map((tr) => [...tr.children].map((td) => td.textContent)));
  ok(expD.every((x) => tbl.some((r) => r[0] === LABEL[x[0]] && r[1] === String(EXP.by_dept_rows[x[0]]) && r[2] === money(x[1]))), "summary table rows and totals", tbl);

  /* split by reason code */
  await pg.selectOption("#wbG2", "2"); await pg.click("#wbGo");
  const cross = await pg.$$eval("#wbOut .wbgrid", (gs) => { const t = gs[gs.length - 1].querySelector("table"); const rows = [...t.querySelectorAll("tr")].map((tr) => [...tr.children].map((c) => c.textContent)); return rows; });
  const head = cross[0]; let cellsOk = 0, cellsAll = 0;
  Object.entries(EXP.cross_cost).forEach(([k, v]) => { const [d, r] = k.split("|"); const row = cross.find((x) => x[0] === LABEL[d]); const ci = head.indexOf(r); cellsAll++; if (row && ci > 0 && row[ci] === money(v)) cellsOk++; });
  ok(cellsAll > 0 && cellsOk === cellsAll, "cross-tab cells (department × reason)", [cellsOk, cellsAll]);
  ok(!head.includes("RC-04") && !head.includes("RC-11"), "excluded codes are not in the cross-tab");

  /* the Excel file */
  const [dl] = await Promise.all([pg.waitForEvent("download"), pg.click("#wbXlsx")]);
  const file = path.join(require("os").tmpdir(), "wb-e2e-" + process.pid + ".xlsx"); fs.copyFileSync(await dl.path(), file);
  ok(/^wb-fixture - workbench \d{4}-\d\d-\d\d\.xlsx$/.test(dl.suggestedFilename()), "file name", dl.suggestedFilename());
  const py = spawnSync("python3", ["-c", `
import json, sys, zipfile
from openpyxl import load_workbook
assert zipfile.ZipFile(sys.argv[1]).testzip() is None
wb = load_workbook(sys.argv[1]); r = wb["Rows kept"]; s = wb["Summary"]; st = wb["Steps"]
rows = list(r.iter_rows(values_only=True))
print(json.dumps({"sheets": wb.sheetnames, "n": len(rows) - 1, "head": list(rows[0]),
  "codes": sorted(set(x[3] for x in rows[1:])), "firstdate": str(rows[1][1])[:10], "parts": sorted(set(str(x[4]) for x in rows[1:])),
  "summary": [list(x) for x in s.iter_rows(values_only=True)], "steps": [list(x) for x in st.iter_rows(values_only=True)]}, default=str))
`, file], { encoding: "utf8" }); fs.unlinkSync(file);
  if (py.status) { fail++; console.log("FAIL read-back", py.stderr); }
  else {
    const x = JSON.parse(py.stdout);
    ok(x.sheets.join() === "Rows kept,Summary,Cross-tab,Chart,Steps", "five sheets (Chart added for the Pareto)", x.sheets);
    ok(x.n === EXP.kept_rows && x.head.join() === "Sheet row,Date,Department,Reason code,Part,Qty,Cost", "kept rows with their sheet row number", [x.n, x.head]);
    ok(!x.codes.includes("RC-04") && !x.codes.includes("RC-11"), "excluded rows not in the file");
    ok(x.firstdate === "2026-10-01", "dates stay dates in Excel", x.firstdate);
    ok(x.parts.includes("0012"), "part number 0012 keeps its zeros", x.parts);
    const tot = x.summary.find((r) => r[0] === "Total");
    ok(tot && Math.abs(tot[2] - EXP.total_cost) < 0.005 && tot[1] === EXP.kept_rows, "summary total in Excel", tot);
    ok(expD.every((d) => x.summary.some((r) => r[0] === LABEL[d[0]] && Math.abs(r[2] - d[1]) < 0.005)), "summary per department in Excel");
    const stepTxt = x.steps.map((r) => r.join(": ")).join("\n");
    ok(/Filter 1: Exclude Reason code: (RC-04, RC-11|RC-11, RC-04)/.test(stepTxt) && /Total of Cost/.test(stepTxt) && /Not read as numbers/.test(stepTxt), "steps sheet explains what was done", stepTxt);
  }

  /* remove the filter: back to all rows; switch off clean matching: spellings split */
  await pg.click('#wbFilters [data-wbdel="0"]');
  ok((await pg.textContent("#wbFilters")).includes("all " + EXP.data_rows + " rows are used"), "filter removed");
  await pg.uncheck("#wbClean"); await pg.click('#wbCols [data-wbcol="1"]');
  const nExact = await pg.$$eval("#wbVals label", (e) => e.length);
  ok(nExact > EXP.dept_values_all.length, "exact matching shows each spelling separately", nExact);
  await pg.check("#wbClean");

  /* paste path: a tab-separated paste with a header */
  await pg.click("#tool-wb details.lesson summary");
  await pg.fill("#wbPaste", "Dept\tCost\nA\t10\na \t5\nB\t$1,000.00\n");
  await pg.click("#wbPasteGo"); await pg.waitForTimeout(150);
  await pg.selectOption("#wbG1", "0"); await pg.selectOption("#wbVal", "1"); await pg.selectOption("#wbChart", "az"); await pg.click("#wbGo");
  const pv = await pg.$eval("#wbOut .qcchart svg", (s) => [...s.querySelectorAll("text.qc-val")].map((x) => x.textContent));
  ok(pv.join() === "15,1,000", "pasted table: A and 'a ' merged, $1,000.00 read, A to Z order", pv);

  ok(!errs.length, "no page errors", errs);
  await b.close();
  console.log(fail ? `wb.e2e: ${fail} FAILED, ${pass} passed` : `wb.e2e: OK (${pass} checks)`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL", e.message); process.exit(1); });
