/* End-to-end check of the workbench statistics at phone width, against the made-up workbook
   tests/wbstats-fixture.xlsx and results computed by SciPy / NumPy (tests/wbstats-fixture-expected.json,
   from make_wbstats_fixture.py). Run: NODE_PATH=<dir with playwright-core> node tests/wbstats.e2e.js */
"use strict";
const { chromium } = require("playwright-core");
const fs = require("fs"), path = require("path"), os = require("os"), { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), E = JSON.parse(fs.readFileSync(path.join(__dirname, "wbstats-fixture-expected.json"), "utf8"));
let pass = 0, fail = 0;
const ok = (c, label, extra) => { if (c) pass++; else { fail++; console.log("FAIL", label, extra === undefined ? "" : JSON.stringify(extra)); } };
const sig = (x, d) => String(Number(x.toPrecision(d || 5)));
const P = (p) => p < 0.001 ? "< 0.001" : p.toFixed(3);
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, locale: "en-US" });
  const pg = await ctx.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(String(e)));
  await pg.goto("file://" + path.join(ROOT, "index.html"));
  await pg.click("#clbtn-analyse"); await pg.click("#toolPicker"); await pg.waitForTimeout(250); await pg.click("#tabbtn-wb"); await pg.waitForTimeout(250);
  await pg.setInputFiles("#wbFile", path.join(__dirname, "wbstats-fixture.xlsx")); await pg.waitForSelector("#wbSetup:not(.hidden)");
  const tables = () => pg.$$eval("#wbStOut table", (ts) => ts.map((t) => [...t.querySelectorAll("tr")].map((tr) => [...tr.children].map((c) => c.textContent))));
  const txt = () => pg.$eval("#wbStOut", (e) => e.innerText.replace(/\s+/g, " "));

  /* describe by line */
  await pg.selectOption("#wbStT", "describe"); await pg.selectOption("#wbStA", "2"); await pg.selectOption("#wbStB", "0"); await pg.click("#wbStGo");
  const d = (await tables())[0];
  ok(d[0].join() === "Line,N,N missing,Mean,SE mean,StDev,Minimum,Q1,Median,Q3,Maximum", "describe header", d[0]);
  Object.entries(E.desc).forEach(([l, x]) => { const r = d.find((row) => row[0] === l); ok(r && r[1] === String(x.n) && r[3] === sig(x.mean) && r[5] === sig(x.sd) && r[7] === sig(x.q1) && r[8] === sig(x.median) && r[9] === sig(x.q3), "describe " + l, [r, x]); });
  ok(d.find((r) => r[0] === "Line A")[2] === "1" && (await txt()).includes("rows " + E.bad_row), "the text value is counted missing and named by row", await txt());

  /* ANOVA */
  await pg.selectOption("#wbStT", "anova"); await pg.selectOption("#wbStA", "2"); await pg.selectOption("#wbStB", "0"); await pg.click("#wbStGo");
  const a = (await tables())[0];
  ok(a[1][4] === sig(E.anova.F) && a[1][5] === P(E.anova.p) && a[1][1] === "2" && a[2][1] === "51", "ANOVA F, p and DF match SciPy", [a, E.anova]);
  ok((await txt()).includes("the averages are not all the same"), "ANOVA reading");

  /* Welch t, Line A vs Line B */
  await pg.selectOption("#wbStT", "ttest"); await pg.selectOption("#wbStA", "2"); await pg.selectOption("#wbStB", "0"); await pg.dispatchEvent("#wbStB", "change");
  await pg.selectOption("#wbStV1", "0"); await pg.selectOption("#wbStV2", "1"); await pg.click("#wbStGo");
  const tt = await txt();
  ok(tt.includes("T = " + sig(E.welch.t, 4)) && tt.includes("DF = " + E.welch.df.toFixed(1)) && tt.includes("P = " + P(E.welch.p)) && tt.includes("95% CI (" + sig(E.welch.lo) + ", " + sig(E.welch.hi) + ")"), "Welch t, df, p and CI match SciPy", [tt, E.welch]);

  /* chi-square */
  await pg.selectOption("#wbStT", "chisq"); await pg.selectOption("#wbStA", "0"); await pg.selectOption("#wbStB", "1"); await pg.click("#wbStGo");
  const ct = await txt();
  ok(ct.includes("Pearson chi-square = " + sig(E.chi.stat) + " · DF = " + E.chi.df + " · P = " + P(E.chi.p)), "chi-square matches SciPy (no continuity correction)", [ct, E.chi]);

  /* regression */
  await pg.selectOption("#wbStT", "reg"); await pg.selectOption("#wbStA", "3"); await pg.selectOption("#wbStB", "4"); await pg.click("#wbStGo");
  const rg = await tables(), rt = await txt();
  ok(rg[0][1][1] === sig(E.reg.intercept, 6) && rg[0][2][1] === sig(E.reg.slope, 6) && rg[0][2][4] === P(E.reg.p) && rt.includes("Pearson r = " + sig(E.reg.r, 4)), "regression coefficients, p and r match SciPy", [rg[0], E.reg]);
  ok(await pg.$eval("#wbStOut svg", (s) => s.querySelectorAll("circle").length) === 55, "scatter has every row");
  await pg.$eval("#wbStOut", (e) => e.scrollIntoView()); await (await pg.$("#wbStOut")).screenshot({ path: "/tmp/wbstats-reg.png" });

  /* Excel: Statistics sheet */
  const [dl] = await Promise.all([pg.waitForEvent("download"), pg.click("#wbXlsx")]);
  const f = path.join(os.tmpdir(), "wbs-" + process.pid + ".xlsx"); fs.copyFileSync(await dl.path(), f);
  const py = spawnSync("python3", ["-c", "import sys,json\nfrom openpyxl import load_workbook\nw=load_workbook(sys.argv[1])\nprint(json.dumps({'s':w.sheetnames,'t':[list(r) for r in w['Statistics'].iter_rows(values_only=True)]},default=str))", f], { encoding: "utf8" }); fs.unlinkSync(f);
  const x = JSON.parse(py.stdout);
  ok(x.s.includes("Statistics") && x.t[0][0] === "Regression: Wear versus Hours" && x.t.some((r) => r[0] === "Pearson r" && Math.abs(r[1] - E.reg.r) < 1e-12), "Statistics sheet in the Excel file", x);

  /* v75: normality, Tukey, Mann-Whitney, Kruskal-Wallis (against SciPy, tests/wbstats-fixture-expected.json "v75") */
  const V = E.v75, adp = (p) => p < 0.005 ? "< 0.005" : p.toFixed(3);
  await pg.selectOption("#wbStT", "norm"); await pg.selectOption("#wbStA", "2"); await pg.selectOption("#wbStB", "-1"); await pg.click("#wbStGo");
  const nt = (await tables())[0][1];
  ok(nt[1] === String(V.ad.n) && nt[4] === sig(V.ad.A2, 4) && nt[5] === sig(V.ad.A2s, 4) && nt[6] === adp(V.ad.p) && nt[7] === "could be normal", "Anderson-Darling A², A²* and p match SciPy + the D'Agostino-Stephens formula", [nt, V.ad]);
  ok(await pg.$eval("#wbStOut svg", (s) => s.querySelectorAll("circle").length) === V.ad.n && (await txt()).includes("No evidence at the 5% level against a normal distribution"), "probability plot has every value; reading");
  await pg.selectOption("#wbStB", "0"); await pg.click("#wbStGo");
  ok((await tables())[0].length === 4 && !(await pg.$("#wbStOut svg")), "normality by group: one row per line, no plot");

  await pg.selectOption("#wbStT", "anova"); await pg.selectOption("#wbStA", "2"); await pg.selectOption("#wbStB", "0"); await pg.click("#wbStGo");
  const T = await tables(), grp = T[2], prs = T[3];
  const want = [[1, 0, "Line B − Line A"], [2, 0, "Line C − Line A"], [2, 1, "Line C − Line B"]];
  want.forEach(([j, i, lab]) => { const r = prs.find((x) => x[0] === lab); ok(r && r[3] === "(" + sig(V.tukey.lo[j][i]) + ", " + sig(V.tukey.hi[j][i]) + ")" && r[5] === P(V.tukey.p[j][i]), "Tukey " + lab + " CI and adjusted p match SciPy tukey_hsd", [r, V.tukey.lo[j][i], V.tukey.hi[j][i], V.tukey.p[j][i]]); });
  const L = Object.fromEntries(grp.slice(1).map((r) => [r[0], r[3].split(" ")]));
  const share = (x, y) => L[x].some((c) => L[y].includes(c));
  ok(grp[1][0] === "Line B" && !share("Line A", "Line B") && share("Line A", "Line C") && !share("Line B", "Line C"), "grouping letters: B differs from A and C; A and C share a letter", grp);

  await pg.selectOption("#wbStT", "mw"); await pg.selectOption("#wbStA", "2"); await pg.selectOption("#wbStB", "0"); await pg.dispatchEvent("#wbStB", "change");
  ok(await pg.isVisible("#wbStV1"), "Mann-Whitney shows the two group pickers");
  await pg.selectOption("#wbStV1", "0"); await pg.selectOption("#wbStV2", "1"); await pg.click("#wbStGo");
  const mw = await txt(), mt = (await tables())[0];
  ok(mt[1][2] === sig(V.mw.medA) && mt[2][2] === sig(V.mw.medB) && mw.includes("= " + sig(V.mw.hl) + " (Hodges") && mw.includes("W = " + sig(V.mw.W, 8)) && mw.includes("P = " + P(V.mw.p) + ", " + (V.mw.method === "exact" ? "exact" : "normal approximation")), "Mann-Whitney medians, estimate, W and p match SciPy / NumPy", [mt, mw, V.mw]);

  await pg.selectOption("#wbStT", "kw"); await pg.selectOption("#wbStA", "2"); await pg.selectOption("#wbStB", "0"); await pg.click("#wbStGo");
  const kt = (await tables())[1];
  ok(kt[2][0] === "Adjusted for ties" && kt[2][2] === sig(V.kw.H) && kt[2][3] === P(V.kw.p) && kt[2][1] === "2", "Kruskal-Wallis H (adjusted) and p match SciPy", [kt, V.kw]);

  /* a filter makes the old result stale: it is not exported */
  await pg.click('#wbCols [data-wbcol="0"]'); await pg.check("#wbVals input"); await pg.click("#wbExcl");
  await pg.click("#wbGo"); await pg.waitForSelector("#wbDl:not(.hidden)");
  const [dl2] = await Promise.all([pg.waitForEvent("download"), pg.click("#wbXlsx")]);
  const f2 = path.join(os.tmpdir(), "wbs2-" + process.pid + ".xlsx"); fs.copyFileSync(await dl2.path(), f2);
  const py2 = spawnSync("python3", ["-c", "import sys,json\nfrom openpyxl import load_workbook\nprint(json.dumps(load_workbook(sys.argv[1]).sheetnames))", f2], { encoding: "utf8" }); fs.unlinkSync(f2);
  ok(!JSON.parse(py2.stdout).includes("Statistics"), "after a filter change the old statistics are not exported", py2.stdout);

  ok(errs.length === 0, "no page errors", errs);
  await b.close();
  console.log(fail ? `wbstats.e2e: ${fail} FAILED, ${pass} passed` : `OK wbstats.e2e: ${pass} checks passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
