/* End-to-end check of the workbench chart builder at phone width, against the made-up
   non-conformance register tests/wbnc-fixture.xlsx and its independently computed totals
   (tests/wbnc-fixture-expected.json, from make_wbnc_fixture.py, pandas).
   Scenario (Harsh's example): new column Total pieces = [Saved qty] + [Scrap qty];
   exclude reason RC-04 and department Paint; group by reason code; total cost as bars,
   total pieces as a line on the right axis, largest cost first with a cumulative % line;
   download the Excel file and check the native chart and its data.
   Run: NODE_PATH=<dir with playwright-core> CHROME=/path/to/chrome node tests/wbchart.e2e.js */
"use strict";
const { chromium } = require("playwright-core");
const fs = require("fs"), path = require("path"), os = require("os"), { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), EXP = JSON.parse(fs.readFileSync(path.join(__dirname, "wbnc-fixture-expected.json"), "utf8"));
let pass = 0, fail = 0;
const ok = (c, label, extra) => { if (c) pass++; else { fail++; console.log("FAIL", label, extra === undefined ? "" : JSON.stringify(extra)); } };
const money = (x) => Number(x).toLocaleString("en-US", { minimumFractionDigits: Math.abs(x - Math.round(x)) < 1e-9 ? 0 : 2, maximumFractionDigits: Math.abs(x - Math.round(x)) < 1e-9 ? 0 : 2 });

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, locale: "en-US" });
  const pg = await ctx.newPage();
  const errs = []; pg.on("pageerror", (e) => errs.push(String(e)));
  await pg.goto("file://" + path.join(ROOT, "index.html"));
  await pg.click("#clbtn-analyse"); await pg.click("#toolPicker"); await pg.waitForTimeout(250); await pg.click("#tabbtn-wb"); await pg.waitForTimeout(250);
  await pg.setInputFiles("#wbFile", path.join(__dirname, "wbnc-fixture.xlsx"));
  await pg.waitForSelector("#wbSetup:not(.hidden)");

  /* formula column, built by tapping the column chips */
  await pg.fill("#wbCName", "Total pieces");
  await pg.click('#wbCIns [data-wbins="Saved qty"]'); await pg.type("#wbCF", " + "); await pg.click('#wbCIns [data-wbins="Scrap qty"]');
  ok(await pg.inputValue("#wbCF") === "[Saved qty] + [Scrap qty]", "tapping column names writes the formula", await pg.inputValue("#wbCF"));
  await pg.click("#wbCAdd");
  const cl = await pg.$eval("#wbCList", (e) => e.innerText.replace(/\s+/g, " "));
  ok(cl.includes("Total pieces = [Saved qty] + [Scrap qty]") && EXP.bad_rows.every((r) => cl.includes("row " + r + " (text “n/a”)")), "formula listed; the n/a row is named, not guessed", cl);
  ok(await pg.$eval("#wbCols", (e) => e.innerText.includes("Total pieces")), "new column shows with the others");
  /* a wrong formula is refused with a reason */
  await pg.fill("#wbCName", "Oops"); await pg.fill("#wbCF", "[Saved qty] + [Nope]"); await pg.click("#wbCAdd");
  ok((await pg.textContent("#wbMsg")).includes("No column named [Nope]."), "unknown column refused", await pg.textContent("#wbMsg"));
  await pg.fill("#wbCName", ""); await pg.fill("#wbCF", "");

  /* exclusions: reason RC-04, department Paint */
  const col = async (name) => pg.$$eval("#wbCols button", (bs, n) => bs.findIndex((x) => x.firstChild.textContent === n), name);
  const tickExclude = async (cname, val) => {
    await pg.click('#wbCols [data-wbcol="' + (await col(cname)) + '"]');
    await pg.$$eval("#wbVals label", (els, v) => els.forEach((l) => { if (l.innerText.trim().toLowerCase().startsWith(v.toLowerCase())) l.querySelector("input").checked = true; }), val);
    await pg.click("#wbExcl");
  };
  await tickExclude("Reason code", "RC-04"); await tickExclude("Department", "Paint");
  ok((await pg.textContent("#wbFilters")).includes(EXP.rows_kept + " of 90 rows kept"), "rows kept after both exclusions", await pg.textContent("#wbFilters"));

  /* measures */
  await pg.selectOption("#wbG1", String(await col("Reason code")));
  await pg.selectOption("#wbVal", String(await col("Cost"))); await pg.selectOption("#wbHow", "sum");
  await pg.selectOption("#wbChart", "combo");
  ok(await pg.isVisible("#wbShow1") && await pg.isVisible("#wbCum"), "chart builder controls show for the Excel-style chart");
  await pg.click("#wbAddM");
  await pg.selectOption("#wbmv0", String(await col("Total pieces"))); await pg.selectOption("#wbms0", "line"); await pg.selectOption("#wbma0", "R");
  await pg.selectOption("#wbOrder", "desc"); await pg.check("#wbCum"); await pg.selectOption("#wbMax", "10");
  await pg.click("#wbGo"); await pg.waitForSelector("#wbResults:not(.hidden)");

  const svg = await pg.$eval("#wbOut .qcchart svg", (s) => ({
    bars: [...s.querySelectorAll("rect.wbbar title")].map((t) => t.textContent),
    pts: [...s.querySelectorAll("circle.wbpt title")].map((t) => t.textContent),
    cum: [...s.querySelectorAll("circle.wbcumpt title")].map((t) => t.textContent),
    line: !!s.querySelector("path.wbline.wbs2"), cumPath: !!s.querySelector("path.wbcum"),
    w: s.getBoundingClientRect().width }));
  const G = EXP.groups;
  ok(svg.bars.join("|") === G.map((g) => g.label + " — Total Cost: " + money(g.cost)).join("|"), "bars: total cost per reason, largest first", [svg.bars, G]);
  ok(svg.pts.join("|") === G.map((g) => g.label + " — Total pieces: " + money(g.pieces)).join("|"), "line: total pieces (saved + scrapped) per reason", svg.pts);
  ok(svg.line && svg.cumPath, "line and cumulative path drawn");
  ok(svg.cum.join("|") === G.map((g, i) => g.label + " — cumulative " + EXP.cum[i].toFixed(1) + "%").join("|"), "cumulative % of cost", svg.cum);
  ok(svg.w <= 390, "chart fits the phone width", svg.w);
  const leg = await pg.$eval("#wbOut .wblegend", (e) => e.innerText.replace(/\s+/g, " "));
  ok(leg.includes("Total Cost (left axis)") && leg.includes("Total pieces (right axis)") && leg.includes("Cumulative % of Total Cost"), "legend names each measure and its axis", leg);
  const tbl = await pg.$$eval("#wbOut table:first-of-type tr", (trs) => trs.map((tr) => [...tr.children].map((td) => td.textContent)));
  ok(tbl[0].join() === "Reason code,Rows,Total Cost,% of total,Cumulative %,Total pieces", "table has both measures", tbl[0]);
  ok(G.every((g) => tbl.some((r) => r[0] === g.label && r[1] === String(g.n) && r[2] === money(g.cost) && r[5] === money(g.pieces))), "table values", tbl);
  const totRow = tbl[tbl.length - 1];
  ok(totRow[2] === money(EXP.total_cost) && totRow[5] === money(EXP.total_pieces), "table totals", totRow);

  /* Excel file with a native chart */
  const [dl] = await Promise.all([pg.waitForEvent("download"), pg.click("#wbXlsx")]);
  const file = path.join(os.tmpdir(), "wbc-e2e-" + process.pid + ".xlsx"); fs.copyFileSync(await dl.path(), file);
  const py = spawnSync("python3", ["-c", `
import json, sys, zipfile, re
from openpyxl import load_workbook
z = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None
c = z.read("xl/charts/chart1.xml").decode()
wb = load_workbook(sys.argv[1])
print(json.dumps({"sheets": wb.sheetnames, "chart": [list(r) for r in wb["Chart"].iter_rows(values_only=True)],
  "bar": c.count("<c:barChart>"), "lineR": 'axPos val="r"' in c, "title": re.findall(r"<a:t>([^<]*)</a:t>", c),
  "steps": [list(r) for r in wb["Steps"].iter_rows(values_only=True)],
  "rows": [list(r) for r in wb["Rows kept"].iter_rows(max_row=1, values_only=True)][0]}, default=str))
`, file], { encoding: "utf8" });
  if (py.status) { fail++; console.log("FAIL read-back", py.stderr); }
  else {
    const x = JSON.parse(py.stdout);
    ok(x.sheets.join() === "Rows kept,Summary,Chart,Steps", "sheets", x.sheets);
    ok(x.chart[0].join() === "Reason code,Total Cost,Total pieces,Cumulative %", "Chart sheet header", x.chart[0]);
    ok(G.every((g, i) => x.chart[i + 1][0] === g.label && Math.abs(x.chart[i + 1][1] - g.cost) < 0.005 && x.chart[i + 1][2] === g.pieces && Math.abs(x.chart[i + 1][3] - EXP.cum[i] / 100) < 1e-7), "Chart sheet values in chart order", x.chart);
    ok(x.bar === 1 && x.lineR, "native Excel chart: bars and a right-axis line", [x.bar, x.lineR]);
    ok(x.title.includes("Total Cost and Total pieces by Reason code"), "chart title", x.title);
    ok(x.rows.includes("Total pieces"), "formula column is in the kept rows");
    const st = x.steps.map((r) => r.join(": ")).join("\n");
    ok(st.includes("Formula column: Total pieces = [Saved qty] + [Scrap qty] (blank cells as 0)") && st.includes("Measure 2: Total pieces") && st.includes("Cumulative %: In the Chart sheet column"), "steps record the formula, measures and chart", st);
    fs.copyFileSync(file, "/tmp/wbc-e2e.xlsx");
  }
  fs.unlinkSync(file);

  /* save these steps as a recipe */
  await pg.click("#wbRecBox summary"); await pg.fill("#wbRecName", "Monthly NCR Pareto"); await pg.click("#wbRecSave");
  ok((await pg.textContent("#wbRecOut")).includes("Saved recipe “Monthly NCR Pareto”") && (await pg.inputValue("#wbRecSel")) === "0", "recipe saved", await pg.textContent("#wbRecOut"));
  const [dlr] = await Promise.all([pg.waitForEvent("download"), pg.click("#wbRecExport")]);
  const recFile = path.join(os.tmpdir(), "rec-" + process.pid + ".recipe.json"); fs.copyFileSync(await dlr.path(), recFile);
  const rec = JSON.parse(fs.readFileSync(recFile, "utf8"));
  ok(rec.name === "Monthly NCR Pareto" && rec.calcs[0].formula === "[Saved qty] + [Scrap qty]" && rec.filters.length === 2 && rec.g1 === "Reason code" && rec.more[0].col === "Total pieces", "recipe file holds the steps by column name", rec);
  ok(!JSON.stringify(rec).includes("NCR-0"), "recipe holds no data rows");

  /* "All others" when there are more groups than bars */
  await pg.selectOption("#wbMax", "5"); await pg.click("#wbGo");
  const bars5 = await pg.$eval("#wbOut .qcchart svg", (s) => [...s.querySelectorAll("rect.wbbar title")].map((t) => t.textContent));
  ok(bars5.join("|") === EXP.top5.map((r) => r[0] + " — Total Cost: " + money(r[1])).join("|"), "top 4 then All others (total of the rest)", bars5);

  /* average as measure 1: cumulative % refused with a reason */
  await pg.selectOption("#wbHow", "mean"); await pg.click("#wbGo");
  ok((await pg.textContent("#wbFlags")).includes("A cumulative % line needs measure 1 to be a total or a count"), "no cumulative % of an average");
  await pg.screenshot({ path: "/tmp/wbc-phone.png", fullPage: false });

  /* stacked: cost by department split by reason, top 4 reasons named, rest as Other */
  await pg.selectOption("#wbHow", "sum");
  await pg.selectOption("#wbG1", String(await col("Department"))); await pg.dispatchEvent("#wbG1", "change");
  await pg.selectOption("#wbG2", String(await col("Reason code"))); await pg.selectOption("#wbChart", "stacked"); await pg.dispatchEvent("#wbChart", "change");
  ok(await pg.isVisible("#wbOrder") && !(await pg.isVisible("#wbCum")), "stacked: order shown, Pareto line hidden");
  await pg.selectOption("#wbOrder", "desc"); await pg.fill("#wbTitle", ""); await pg.click("#wbGo");
  const sv = await pg.$eval("#wbOut .qcchart svg", (s) => [...s.querySelectorAll("rect.wbbar title")].map((t) => t.textContent.toLowerCase()));
  const expS = []; EXP.stack.rows.forEach((r) => EXP.stack.segs.forEach((sg, k) => { if (r[k + 1] > 0) expS.push((r[0] + " — " + sg + ": " + money(r[k + 1])).toLowerCase()); }));
  ok(sv.join("|") === expS.join("|"), "stacked segments: department by reason, top 4 + Other", [sv, expS]);
  const legS = await pg.$eval("#wbOut .wblegend", (e) => e.innerText.replace(/\s+/g, " ").trim());
  ok(legS === EXP.stack.segs.join(" "), "stack legend", legS);
  { const [dl3] = await Promise.all([pg.waitForEvent("download"), pg.click("#wbXlsx")]); const f3 = path.join(os.tmpdir(), "wbc3-" + process.pid + ".xlsx"); fs.copyFileSync(await dl3.path(), f3);
    const p3 = spawnSync("python3", ["-c", "import sys,json,zipfile\nfrom openpyxl import load_workbook\nc=zipfile.ZipFile(sys.argv[1]).read('xl/charts/chart1.xml').decode()\nprint(json.dumps({'st': 'grouping val=\"stacked\"' in c and 'overlap val=\"100\"' in c, 'rows': [list(r) for r in load_workbook(sys.argv[1])['Chart'].iter_rows(values_only=True)]}))", f3], { encoding: "utf8" }); fs.unlinkSync(f3);
    const x3 = JSON.parse(p3.stdout);
    ok(x3.st, "native Excel chart is stacked");
    ok(x3.rows[0].slice(1).join() === EXP.stack.segs.concat(["Total"]).join() && EXP.stack.rows.every((r, i) => x3.rows[i + 1][0].toLowerCase() === r[0] && r.slice(1).every((v, k) => Math.abs(x3.rows[i + 1][k + 1] - v) < 0.005)), "Chart sheet: segments and totals", x3.rows); }
  await pg.selectOption("#wbG2", "-1"); await pg.selectOption("#wbChart", "combo"); await pg.dispatchEvent("#wbChart", "change");

  /* by month: the Date column is recognised, months in time order */
  await pg.selectOption("#wbHow", "sum");
  await pg.selectOption("#wbG1", String(await col("Date"))); await pg.dispatchEvent("#wbG1", "change");
  ok(await pg.isVisible("#wbPer") && await pg.inputValue("#wbPer") === "month" && await pg.inputValue("#wbOrder") === "time", "date column: month grouping offered, time order chosen");
  await pg.click("#wbGo");
  const mb = await pg.$eval("#wbOut .qcchart svg", (s) => ({ bars: [...s.querySelectorAll("rect.wbbar title")].map((t) => t.textContent), pts: [...s.querySelectorAll("circle.wbpt title")].map((t) => t.textContent) }));
  ok(mb.bars.join("|") === EXP.months.map((m) => m[0] + " — Total Cost: " + money(m[1])).join("|"), "cost by month, oldest first", mb.bars);
  ok(mb.pts.join("|") === EXP.months.map((m) => m[0] + " — Total pieces: " + money(m[2])).join("|"), "pieces by month", mb.pts);

  /* v75: Sunday-to-Saturday weeks, named by the Sunday; every week listed, empty weeks as 0 */
  await pg.selectOption("#wbPer", "sweek"); await pg.dispatchEvent("#wbPer", "change"); await pg.click("#wbGo");
  const wkRows = await pg.$$eval("#wbOut table tr", (trs) => trs.map((tr) => [...tr.children].map((c) => c.textContent)).filter((r) => /^Week of /.test(r[0])));
  ok(wkRows.length === EXP.sweeks.length && EXP.sweeks.every((w, i) => wkRows[i][0] === w[0] && wkRows[i].includes(money(w[1]))), "cost by Sunday-to-Saturday week, every week in time order", [wkRows, EXP.sweeks]);
  await pg.selectOption("#wbPer", "month"); await pg.dispatchEvent("#wbPer", "change");

  /* combine Assembly and Welding into one group */
  if ((await pg.$eval("#wbColInfo", (e) => (e.querySelector("h4") || {}).textContent || "")) !== "Department") await pg.click('#wbCols [data-wbcol="' + (await col("Department")) + '"]');
  await pg.$$eval("#wbVals label", (els) => els.forEach((l) => { if (/^(assembly|welding)\b/i.test(l.innerText.trim())) l.querySelector("input").checked = true; }));
  await pg.fill("#wbCombName", "Fabrication"); await pg.click("#wbComb");
  ok((await pg.textContent("#wbCombos")).includes("Fabrication"), "combine listed above the filters", await pg.textContent("#wbCombos"));
  await pg.selectOption("#wbG1", String(await col("Department"))); await pg.dispatchEvent("#wbG1", "change");
  ok(await pg.inputValue("#wbOrder") === "desc", "back to largest first for a text column");
  await pg.click("#wbGo");
  const db = await pg.$eval("#wbOut .qcchart svg", (s) => [...s.querySelectorAll("rect.wbbar title")].map((t) => t.textContent.toLowerCase()));
  ok(db.join("|") === EXP.dept_combined.map((d) => d[0].toLowerCase() + " — total cost: " + money(d[1])).join("|"), "Assembly + Welding totalled as Fabrication", db);
  const st2 = await (async () => { const [dl2] = await Promise.all([pg.waitForEvent("download"), pg.click("#wbXlsx")]); const f2 = path.join(os.tmpdir(), "wbc2-" + process.pid + ".xlsx"); fs.copyFileSync(await dl2.path(), f2);
    const p2 = spawnSync("python3", ["-c", "import sys,json\nfrom openpyxl import load_workbook\nprint(json.dumps([list(r) for r in load_workbook(sys.argv[1])['Steps'].iter_rows(values_only=True)], default=str))", f2], { encoding: "utf8" }); fs.unlinkSync(f2); return JSON.parse(p2.stdout).map((r) => r.join(": ")).join("\n"); })();
  ok(/Combined: Department: .*→ Fabrication \(\d+ rows\)/.test(st2), "steps record the combine", st2);

  /* next month's export, columns in another order: apply the saved recipe in a new page */
  const EXP2 = JSON.parse(fs.readFileSync(path.join(__dirname, "wbnc-fixture-2-expected.json"), "utf8"));
  const checkRecipe = async (p2, label) => {
    await p2.goto("file://" + path.join(ROOT, "index.html"));
    await p2.click("#clbtn-analyse"); await p2.click("#toolPicker"); await p2.waitForTimeout(250); await p2.click("#tabbtn-wb"); await p2.waitForTimeout(250);
    await p2.setInputFiles("#wbFile", path.join(__dirname, "wbnc-fixture-2.xlsx")); await p2.waitForSelector("#wbSetup:not(.hidden)");
    if (label === "imported") { await p2.click("#wbRecBox summary"); await p2.setInputFiles("#wbRecFile", recFile); await p2.waitForTimeout(200); }
    else await p2.click("#wbRecBox summary");
    await p2.click("#wbRecApply"); await p2.waitForSelector("#wbResults:not(.hidden)");
    const b2 = await p2.$eval("#wbOut .qcchart svg", (s) => ({ bars: [...s.querySelectorAll("rect.wbbar title")].map((t) => t.textContent), pts: [...s.querySelectorAll("circle.wbpt title")].map((t) => t.textContent), cum: !!s.querySelector("path.wbcum") }));
    ok(b2.bars.join("|") === EXP2.groups.map((g) => g[0] + " — Total Cost: " + money(g[1])).join("|") && b2.pts.join("|") === EXP2.groups.map((g) => g[0] + " — Total pieces: " + money(g[2])).join("|") && b2.cum,
      "recipe (" + label + ") on next month's file: same steps, new totals", [b2, EXP2.groups]);
    ok((await p2.textContent("#wbRecOut")).includes("every step matched"), "recipe (" + label + "): every step matched", await p2.textContent("#wbRecOut"));
  };
  const p2 = await ctx.newPage(); p2.on("pageerror", (e) => errs.push(String(e))); await checkRecipe(p2, "saved");
  const ctx3 = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, locale: "en-US" });
  const p3 = await ctx3.newPage(); p3.on("pageerror", (e) => errs.push(String(e))); await checkRecipe(p3, "imported");
  /* a recipe whose column is missing says so */
  await p3.evaluate(() => { const r = JSON.parse(localStorage.getItem("spcTools.wb.recipes.v1"))[0]; r.g2 = "Shift"; localStorage.setItem("spcTools.wb.recipes.v1", JSON.stringify([r])); });
  await p3.click("#wbRecApply");
  ok((await p3.textContent("#wbRecOut")).includes("column Shift (split by)"), "missing column named, step skipped", await p3.textContent("#wbRecOut"));
  fs.unlinkSync(recFile);

  ok(errs.length === 0, "no page errors", errs);
  await b.close();
  console.log(fail ? `wbchart.e2e: ${fail} FAILED, ${pass} passed` : `OK wbchart.e2e: ${pass} checks passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
