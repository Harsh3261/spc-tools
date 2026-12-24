/* Quick report in a real browser at phone width, by tapping only. Expected totals: tests/qr-fixture-expected.json (pandas).
   ENGINE=webkit runs it in Safari's engine. The saved Excel file is read back with openpyxl (python3). */
"use strict";
const pw = require("playwright"), path = require("path"), fs = require("fs"), os = require("os"), { spawnSync } = require("child_process");
const E = JSON.parse(fs.readFileSync(path.join(__dirname, "qr-fixture-expected.json"), "utf8")), ENG = process.env.ENGINE === "webkit" ? "webkit" : "chromium";
let n = 0, fail = 0; const ok = (c, m, x) => { n++; if (!c) { fail++; console.log("FAIL", m, x === undefined ? "" : JSON.stringify(x)); } };
const num = (s) => Number(String(s).replace(/[^0-9.-]/g, "")), sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
(async () => {
  const b = await pw[ENG].launch(ENG === "webkit" ? {} : { executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, locale: "en-US" }), p = await ctx.newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.accept()); await p.route(/google|gstatic/, (r) => r.abort());
  await p.clock.setFixedTime(new Date("2026-12-23T17:00:00Z"));
  await p.goto(process.env.URL || "file://" + path.join(__dirname, "..", "index.html")); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('nav.tabs button[data-tab="qr"]').click());
  const table = () => p.$$eval("#qrTab tr", (r) => r.map((x) => [...x.children].map((c) => c.textContent))), about = () => p.$eval("#qrAbout", (e) => e.innerText);
  const check = async (exp, m) => { const t = await table(), g = {}; t.slice(1, -1).forEach((r) => { g[r[0].toLowerCase()] = num(r[1]); }); ok(Object.keys(exp).length === t.length - 2 && Object.keys(exp).every((k) => Math.abs(g[k.toLowerCase()] - exp[k]) < 0.006), m, [g, exp]); ok(Math.abs(num(t[t.length - 1][1]) - sum(exp)) < 0.006, m + ": total", [t[t.length - 1], sum(exp)]); };
  const shut = async () => { if (await p.$("#qrDlg[open]")) { await p.click("#qrDlgX"); await p.waitForTimeout(200); } };
  /* choices sit in the panel behind a pill: open the right one first */
  const tap = async (s) => { const m = /data-qrm=/.test(s) ? "measure" : /data-qrd=/.test(s) ? "range" : (/data-qr(?:v|none|all|only)="(\w+)"/.exec(s) || [])[1]; if (m) { await shut(); await p.click('#qrPicks [data-qrpan="' + m + '"]'); await p.click("#qrDlg " + s); await p.waitForTimeout(200); await shut(); } else { await p.click("#tool-qr " + s); await p.waitForTimeout(200); } };

  await p.setInputFiles("#qrFile", path.join(__dirname, "qr-fixture.xlsx")); await p.waitForSelector("#qrHead");
  ok(/Date reported, Reason code, Dept, Part no\., Machine, Scrap qty, Ext\. cost/.test(await p.textContent("#qrColSum")), "tab, header row and columns found", await p.textContent("#qrColSum"));
  await check(E.reason_cost, "cost by reason as soon as the sheet is in");
  let a = await about(); ok(/1 total row left out/.test(a) && /2062-05-05/.test(a) && a.includes(E.unread_cost + " cells in Ext. cost could not be read") && a.includes(E.blank_cost + " rows with no Ext. cost"), "total row, typing mistake, unread and blank cells are listed", a);
  await tap("[data-qrrep=dept]"); await tap("[data-qrm=qty]"); await check(E.dept_qty, "pieces by department"); await tap("[data-qrm=n]"); await check(E.dept_n, "records by department");
  await tap("[data-qrrep=reason]"); await tap("[data-qrm=cost]"); await tap("[data-qrd=m1]"); await check(E.nov_reason_cost, "Nov 2026 cost by reason");
  await tap("[data-qrd=m3]"); await tap('[data-qrnone="dept"]'); ok(/Tap at least one Dept/.test(await p.textContent("#qrOut")) && !(await p.isVisible("#qrXlsx")), "None: asks for a tap instead of showing everything");
  await tap('[data-qrv="dept"][data-k="machining"]'); await tap('[data-qrv="reason"][data-k=""]'); await check(E.last3_mach_no_blank, "last 3 months, Machining, no blank reasons");
  ok(/Dept: only Machining/i.test(await about()) && /all except \(blank\)/.test(await about()), "the taps are written in the report", await about());

  // the bars: whole names, the same numbers as the table, and what a tap on one does
  const bars = await p.$$eval("#qrOut [data-qrbar]", (r) => r.map((x) => [x.querySelector(".n").textContent, x.querySelector("b").textContent])), tb = (await table()).slice(1, -1);
  ok(bars.length && bars.every((r, i) => r[0] === tb[i][0] && r[1] === tb[i][1]), "bars match the table", [bars, tb]);
  await p.click("#qrOut [data-qrbar] >> nth=0"); await p.click("#qrOut [data-qrrows]"); await p.waitForSelector("#qrDlg[open]");
  ok((await p.$$("#qrDlgB tr")).length - 1 === num(tb[0][2 + 2]) || (await p.$$("#qrDlgB tr")).length - 1 === num((await p.textContent("#qrDlgB p")).match(/\d+/)[0]), "the records behind a bar"); await shut();
  await p.click("#qrOut [data-qrout]"); await p.waitForTimeout(200); ok((await table()).slice(1, -1).every((r) => r[0] !== tb[0][0]), "Leave out"); await tap(`[data-qrv="reason"][data-k="${tb[0][0].toLowerCase()}"]`); await check(E.last3_mach_no_blank, "and ticked back in");

  // Excel: same numbers, a real chart, and the rows
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#qrXlsx")]); const f = path.join(os.tmpdir(), "qr-" + ENG + ".xlsx"); await dl.saveAs(f);
  const x = spawnSync("python3", ["-c", "import openpyxl,json,sys\nw=openpyxl.load_workbook(sys.argv[1])\nprint(json.dumps(dict(names=w.sheetnames,charts=len(w['Chart']._charts),table=[list(r) for r in w['Table'].iter_rows(values_only=True)],rows=w['Rows used'].max_row-1,about=[r[0] for r in w['About'].iter_rows(values_only=True)])))", f], { encoding: "utf8" });
  const X = x.status === 0 ? JSON.parse(x.stdout) : null; ok(X && X.names.join() === "Chart,Table,About,Rows used" && X.charts === 1, "Excel file opens with four sheets and a chart", x.stderr || X);
  if (X) { const T = X.table; ok(Math.abs(T[T.length - 1][1] - sum(E.last3_mach_no_blank)) < 0.005 && X.about.some((l) => /only Machining/i.test(l || "")), "Excel total and notes", T); ok(X.rows === num((await about()).match(/([\d,]+) of [\d,]+ rows used/)[1]), "Excel holds the rows used", X.rows); }

  // save as a button, then repeat it on a new sheet with moved columns, a new reason and new months
  await p.fill("#qrName", "Machining scrap"); await tap("#qrSave");
  const csv = "Reason code,Dept,Ext. cost,Date reported\nR10 Size,Machining,10,2027-01-05\nR99 New,machining,30,2027-01-20\nR10 Size,Welding,500,2027-01-21\n,Machining,7,2027-01-22\nR10 Size,Machining,999,2026-06-01\nR10 Size,Machining,5,2026-11-30\n";
  await p.clock.setFixedTime(new Date("2027-01-25T17:00:00Z"));
  await p.setInputFiles("#qrFile", { name: "january.csv", mimeType: "text/csv", buffer: Buffer.from(csv) }); await p.waitForTimeout(200); await tap("[data-qrrun='0']");
  await check({ "R99 New": 30, "R10 Size": 15 }, "saved button on the next sheet: Nov to Jan, Machining only, the new reason included");
  ok(/done with this sheet/.test(await p.textContent("#qrMsg")), "says it is done");
  await p.setInputFiles("#qrFile", { name: "other.csv", mimeType: "text/csv", buffer: Buffer.from("Reason code,Dept\nA,Machining\nB,Paint\n") }); await p.waitForTimeout(200); await tap("[data-qrrun='0']");
  ok(/could not be repeated fully.*Ext\. cost/.test(await p.textContent("#qrMsg")), "a sheet without the cost column is reported", await p.textContent("#qrMsg"));
  await p.reload(); await p.waitForTimeout(300); ok(!/january|R99/.test(await p.evaluate(() => JSON.stringify(localStorage))), "no rows are kept in the browser");

  // trend, split, PDF view, example, phone width
  await p.evaluate(() => document.querySelector('nav.tabs button[data-tab="qr"]').click()); await p.setInputFiles("#qrFile", path.join(__dirname, "qr-fixture.xlsx")); await p.waitForSelector("#qrHead");
  await tap("[data-qrrep=trend]"); await tap("[data-qru=month]"); let t = await table(); const mk = Object.keys(E.month_cost);
  ok(t.slice(1, -1).every((r, i) => r[0].replace(" (part)", "") === mk[i] && Math.abs(num(r[1]) - E.month_cost[mk[i]]) < 0.006), "cost by month", t); ok(/Dec 2026 \(part\)/.test(t[t.length - 2][0]), "December marked as part of a month");
  await tap("[data-qrs]"); ok((await p.$$("#qrOut svg .wbbar")).length > 10, "split bars drawn"); ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 391, "fits the phone");
  // What changed and Repeat problems: table, records, Excel, saved button
  const book = async () => { const [d] = await Promise.all([p.waitForEvent("download"), p.click("#qrXlsx")]); const f2 = path.join(os.tmpdir(), "qr2-" + ENG + ".xlsx"); await d.saveAs(f2); const r = spawnSync("python3", ["-c", "import openpyxl,json,sys\nw=openpyxl.load_workbook(sys.argv[1])\nprint(json.dumps(dict(series=len(w['Chart']._charts[0].series),table=[list(r) for r in w['Table'].iter_rows(values_only=True)],rows=w['Rows used'].max_row-1)))", f2], { encoding: "utf8" }); return r.status === 0 ? JSON.parse(r.stdout) : { err: r.stderr }; };
  await tap("[data-qrrep=compare]"); await tap("[data-qrm=cost]"); t = await table(); ok(t[0].join("|") === "Reason code|Nov 2026|Oct 2026|Change|Change %" && t.slice(1, -1).every((r) => { const e = E.cmp_all[r[0].toLowerCase()]; return e && Math.abs(num(r[1]) - e[0]) < 0.006 && Math.abs(num(r[2]) - e[1]) < 0.006 && Math.abs(num(r[3]) - (e[0] - e[1])) < 0.011; }) && t.length - 2 === Object.keys(E.cmp_all).length, "what changed", [t, E.cmp_all]);
  let bk = await book(); ok(bk.series === 2 && bk.table.length === t.length, "what changed in Excel: two bars each", bk);
  await tap("[data-qrby=dept]"); ok(/^Dept$/.test((await table())[0][0]), "what changed by department"); await p.click("#qrOut [data-qrbar] >> nth=0"); await p.click("#qrOut [data-qrrows]"); ok((await p.$$("#qrDlgB tr")).length > 1, "its records"); await shut();
  await p.fill("#qrName", "Monthly change"); await tap("#qrSave"); await tap("[data-qrrep=repeat]"); await tap('[data-qrmin="10"]'); t = await table();
  ok(t.slice(1, -1).every((r) => { const e = E.repeat[r[0].toLowerCase()]; return e && num(r[1]) === e[0] && Math.abs(num(r[2]) - e[1]) < 0.006 && num(r[3]) === e[4] && r[4] === e[2] && r[5] === e[3]; }), "repeat problems", [t, E.repeat]); bk = await book(); ok(bk.series === 1 && bk.table.length === t.length, "repeat problems in Excel", bk);
  await p.click("#qrOut [data-qrbar] >> nth=0"); await p.click("#qrOut [data-qronly]"); ok(new Set((await table()).slice(1, -1).map((r) => r[0].split(",")[0])).size <= 1, "only this part"); await tap('[data-qrall="part"]');
  await tap("[data-qrrun='1']"); ok(/^Nov 2026/.test(await p.textContent("#qrHead")) && /^Dept$/.test((await table())[0][0]) && /done with this sheet/.test(await p.textContent("#qrMsg")), "a saved What changed button runs", await p.textContent("#qrMsg"));
  await tap("[data-qrd=m12]"); ok(/no earlier period/.test(await p.textContent("#qrHead")) && !(await p.isVisible("#qrXlsx")), "nothing earlier: says so"); await tap("[data-qrd=all]"); ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 391, "still fits the phone");
  await p.evaluate(() => { window.print = () => { window.__p = document.body.className; }; }); await p.fill("#qrBy", "Test"); await tap("#qrPdf"); ok(/print-qr/.test(await p.evaluate(() => window.__p)) && /Test/.test(await p.textContent("#rptHead")), "PDF view");
  if (ENG === "chromium") { await p.emulateMedia({ media: "print" }); ok(!(await p.isVisible("#qrPicks")) && !(await p.isVisible("#qrFile")) && (await p.isVisible("#qrTab")), "the PDF holds the report only"); await p.emulateMedia({ media: "screen" }); }
  await p.$eval("#qrEx", (e) => e.click()); ok(/EXAMPLE DATA/.test(await p.textContent("#qrOut")), "example is labelled");
  for (const s of await p.$$("#tool-qr button:visible")) { const h = (await s.boundingBox()).height; if (h < 40 && !/Suggest a change/.test(await s.textContent())) { ok(false, "button too small to tap: " + (await s.textContent()) + " " + h); break; } }
  ok(!errs.length, "page errors", errs); console.log(ENG + ": " + (fail ? fail + " of " + n + " FAILED" : "OK " + n + " quick report taps passed")); await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAILED", e); process.exit(1); });
