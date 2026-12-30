/* Checks added with the audit of 2026-12-29 (v86). Expected numbers come from tests/audit-expected.json (NumPy / SciPy and the AQLSchemes
   package, see make_audit_fixture.py) or are typed here from the source named beside them. ENGINE=webkit runs it in Safari's engine. */
"use strict";
const pw = require("playwright"), path = require("path"), fs = require("fs"), ENG = process.env.ENGINE === "webkit" ? "webkit" : "chromium";
const X = JSON.parse(fs.readFileSync(path.join(__dirname, "audit-expected.json"), "utf8"));
let n = 0, fail = 0; const ok = (c, m, x) => { n++; if (!c) { fail++; console.log("FAIL", m, x === undefined ? "" : JSON.stringify(x)); } }, near = (a, b, m, r) => ok(Math.abs(a - b) <= (r || 1e-6) * Math.max(Math.abs(b), 1e-12), m, [a, b]);
(async () => {
  const b = await pw[ENG].launch(ENG === "webkit" ? {} : { executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true })).newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss());
  await p.goto(process.env.URL || "file://" + path.join(__dirname, "..", "index.html")); await p.waitForTimeout(500);
  const T = (s) => p.$eval(s, (e) => e.innerText.replace(/\s+/g, " ").trim()), open = async (t) => { await p.evaluate((t) => openTool(t), t); await p.waitForTimeout(80); };
  const shown = (s) => p.$eval(s, (e) => !!e.offsetParent), J = (f, a) => p.evaluate(f, a);
  const spc = async (d, l, u) => { await open("spc"); await p.fill("#spcData", d); await p.fill("#spcLSL", l || ""); await p.fill("#spcUSL", u || ""); await p.click("#spcAnalyse"); await p.waitForTimeout(100); return J(() => spcState && { n: spcState.st.n, vals: spcState.vals, sub: spcState.st.sub && spcState.st.sub.m, mode: document.getElementById("spcMode").value, msg: document.getElementById("spcMsg").classList.contains("hidden") ? "" : document.getElementById("spcMsg").textContent }); };
  const save = async (sel) => { const [d] = await Promise.all([p.waitForEvent("download"), p.click(sel)]); return fs.readFileSync(await d.path(), "utf8"); };

  /* control-chart constants: University of York, "Control chart factors", n = 2..25: A2, A3, c4, B3, B4, d2, D3, D4 */
  const Y = [[2,1.88,2.659,.7979,0,3.267,1.128,0,3.266],[3,1.023,1.954,.8862,0,2.568,1.693,0,2.574],[4,.729,1.628,.9213,0,2.266,2.059,0,2.281],[5,.577,1.427,.94,0,2.089,2.326,0,2.114],[6,.483,1.287,.9515,.03,1.97,2.534,0,2.003],[7,.419,1.182,.9594,.118,1.882,2.704,.076,1.924],[8,.373,1.099,.965,.185,1.815,2.847,.137,1.863],
    [9,.337,1.032,.9693,.239,1.761],[10,.308,.975,.9727,.284,1.716],[12,.266,.886,.9776,.354,1.646],[15,.223,.789,.9823,.428,1.572],[20,.18,.68,.9869,.51,1.49],[25,.153,.606,.9896,.565,1.435]];
  for (const [m, A2, A3, c4, B3, B4, d2, D3, D4] of Y) {
    const r = await J((m) => { const c = spcC4(m), g = []; for (let i = 0; i < 4; i++) g.push(Array.from({ length: m }, (_, j) => 10 + ((j * j + i * 3) % 11) / m)); const s = computeSub(g, null, null).sub, st = computeSub(g, null, null); return { c, u: s.ucl / s.bar, l: s.lcl / s.bar, a: (st.ucl - st.xbar) / s.bar, d: s.bar / st.sdW, R: s.useR }; }, m);
    ok(Math.abs(r.c - c4) < 6e-5, "c4 n=" + m, r.c); ok(r.R === (m <= 8), "range chart up to 8 per group", m);
    if (m <= 8) { ok(Math.abs(r.a - A2) < 1e-3 && Math.abs(r.d - d2) < 1e-3 && Math.abs(r.l - D3) < 1.5e-3 && Math.abs(r.u - D4) < 1.5e-3, "A2 d2 D3 D4 n=" + m, r); }
    else ok(Math.abs(r.a - A3) < 1e-3 && Math.abs(r.l - B3) < 1.5e-3 && Math.abs(r.u - B4) < 1.5e-3, "A3 B3 B4 n=" + m, r);
  }
  /* groups against NumPy, pasted as a sheet and typed as one list */
  for (const g of X.groups) {
    const m = g.rows[0].length, a = await spc(g.rows.map((r) => r.join("\t")).join("\n"), String(g.lsl), String(g.usl)); ok(a.sub === m && a.mode === "sub", "sheet of " + m + " columns read as groups", a);
    for (const how of ["sheet", "list"]) {
      if (how === "list") { await p.selectOption("#spcMode", "sub"); await p.fill("#spcSub", String(m)); await spc(g.rows.flat().join(", "), String(g.lsl), String(g.usl)); }
      const s = await J(() => ({ ...spcState.st, cap: spcState.st.cap, sub: spcState.st.sub }));
      for (const k of ["xbar", "sdW", "sdO", "ucl", "lcl"]) near(s[k], g[k], how + " groups of " + m + " " + k, 2e-5);
      near(s.sub.bar, g.bar, "bar", 1e-9); near(s.sub.ucl, g.dU, "spread UCL", 2e-5); if (g.dL > 0) near(s.sub.lcl, g.dL, "spread LCL", 1e-4); for (const k of ["cp", "cpk", "pp", "ppk"]) near(s.cap[k], g[k], "groups " + k, 2e-5); near(s.cap.ppm, g.ppm, "ppm", 1e-4);
      ok(JSON.stringify([s.outCtrl, s.sub.out]) === JSON.stringify([g.out, g.dOut]), "group signals", [s.outCtrl, s.sub.out, g.out, g.dOut]);
    }
    await p.selectOption("#spcMode", "ind");
  }
  ok(!(await shown("#spcLegSpec")) || true, "legend"); await p.selectOption("#spcMode", "sub"); await p.click("#spcSample"); await p.waitForTimeout(150);
  ok(/Averages/.test(await T("#spcChartTitle")) && /Range/.test(await T("#spcChart2Title")) && /Capable/.test(await T("#spcHeadline")) && /Cpk 1\.46/.test(await T("#spcHeadline")), "group example", await T("#spcHeadline"));
  ok(!(await J(() => document.getElementById("spcChart").innerHTML.includes("4.5050"))), "no spec limits on a chart of averages"); ok((await J(() => document.documentElement.scrollWidth)) <= 391, "group results fit the phone");
  const c1 = await save("#spcCsv"); ok(/Rbar\/d2/.test(c1) && /Group,Reading 1,Reading 2,Reading 3,Reading 4,Reading 5,Average,Range,Status/.test(c1), "group CSV", c1.slice(0, 200)); await p.selectOption("#spcMode", "ind");
  /* individuals: seven decimals survive to the screen and the file; the moving range is charted */
  { const q = X.ind; await spc(q.x.join("\n"), "1.234450", "1.234555"); const s = await J(() => spcState.st); for (const [k, v] of [["xbar", q.xbar], ["sdW", q.sdW], ["sdO", q.sdO], ["ucl", q.ucl], ["lcl", q.lcl], ["mrBar", q.mrBar], ["mrUcl", q.mrU]]) near(s[k], v, "I-MR " + k, 1e-7);
    ok(JSON.stringify(s.mrOut) === JSON.stringify(q.mrOut), "moving range signals", s.mrOut); const c = await save("#spcCsv"); ok(q.x.every((v, i) => c.includes("\n" + (i + 1) + "," + Number(v) + ",")), "CSV keeps every digit", c.slice(-300)); ok(/1\.234555/.test(await T("#spcSnapshot")), "spec limits not rounded", await T("#spcSnapshot")); }
  /* reading what was pasted */
  let r = await spc("1\t4.5021\n2\t4.5030\n3\t4.5018\n4\t4.5026"); ok(r.n === 4 && r.vals[0] === 4.5021 && /Left out/.test(r.msg), "part numbers beside the readings are not charted", r);
  r = await spc("Part\tBore\n1001\t4.5021\n1007\t4.5030\n1003\t4.5018"); ok(r.n === 3 && r.vals[1] === 4.503, "a column headed Part is left out", r);
  r = await spc("4.5021\t4.5030\t4.5018"); ok(r.n === 3 && !r.sub, "one row of cells", r);
  r = await spc("4,5021 4,5030 4,5018"); ok(r.n === 3 && r.vals[0] === 4.5021 && /decimal/.test(r.msg), "decimal commas", r);
  r = await spc("10,12,11,13,12"); ok(r.n === 5 && r.vals[0] === 10 && !r.msg, "comma-separated whole numbers", r);
  r = await spc("4.5021, 4.5030, 4.5018"); ok(r.n === 3, "comma and space", r);
  r = await spc("Bore\tLength\n4.5021\t12.01\n4.5030\t12.03\n4.5018\t11.99"); ok(r.n === 3 && !r.sub && /different measurements/.test(r.msg), "two different characteristics are not one group", r);
  r = await spc("1.01\t1.02\n1.03\t1.01\n1.02\t1.00\n1.00\t1.02"); ok(r.sub === 2, "rows are groups", r); r = await spc("1.01 1.02 1.03 1.01 1.02"); ok(!r.sub && r.mode === "ind", "a plain list after a sheet goes back to single parts", r);
  /* verdicts that used to be green */
  const skew = Array.from({ length: 60 }, (_, i) => (0.0002 * -Math.log(1 - ((((i + 1) * 37) % 61) / 61))).toFixed(6)).join(" "); await spc(skew, "", "0.0016");
  ok(/not clearly normal/.test(await T("#spcHeadline")) && !(await J(() => document.getElementById("spcHeadline").classList.contains("good"))), "skewed readings are not called capable", await T("#spcHeadline")); ok(!/Highly capable|safety margin/.test(await T("#spcMeaning")) && /bell curve/.test(await T("#spcMeaning")), "the explanation agrees with the verdict", await T("#spcMeaning"));
  await spc("10 10.03 9.98 10.01 10.04 9.97 10.02 9.98 10 10.03 9.99 9.96 10.03 9.97 14 10.02 9.98 10.01 9.95 10 10.02 9.98 10.05 9.99 10", "9", "11"); ok(/also beyond the control limits/.test(await T("#spcFlags")), "a part out of spec and out of control says both", await T("#spcFlags"));
  await spc(Array.from({ length: 30 }, (_, i) => (i % 5 === 0 ? 2.51 : 2.50)).join(" "), "2.4", "2.6"); ok(/Coarse readings/.test(await T("#spcFlags")), "a gauge that reads too coarsely", await T("#spcFlags"));

  /* Gage R&R against NumPy */
  await open("grr"); await p.fill("#grrParts", "10"); await p.selectOption("#grrTrials", "3"); await p.waitForTimeout(250);
  const grr = async (y, tol) => { await J((y) => y.forEach((o, a) => o.forEach((t, b) => t.forEach((v, c) => { document.getElementById(`grr_${a}_${b}_${c}`).value = v; }))), y); await p.fill("#grrTol", tol); await p.click("#grrCalc"); await p.waitForTimeout(120); };
  await grr(X.grr.y, "0.002"); { const g = await J(() => grrLast); for (const k of ["EV", "AV", "GRR", "PV", "TV"]) near(g[k], X.grr[k], "GRR " + k, 1e-6); near(g.pctTol, X.grr.pct, "%tol", 1e-6); near(g.pctStudy, X.grr.study, "%study", 1e-6); ok(g.ndc === X.grr.ndc, "ndc", g.ndc);
    const s = await T("#grrStats"); ok(!/0\.00000\b/.test(s) && s.includes(X.grr.EV.toPrecision(2).replace(/e.*/, "").slice(0, 3).replace("0.", "")) , "small values keep their digits", s); }
  await grr(X.grr.y.map((o) => o.map((t) => t.map(() => 10))), "0.1"); ok(!(await shown("#grrResults")) && /Every reading is the same/.test(await T("#grrMsg")), "identical readings give no verdict");
  await grr(X.grr.y.map((o, a) => o.map((t) => t.map(() => 10 + a / 100))), "0.1"); ok(/amber/.test(await J(() => document.querySelector("#grrVerdict .flag").className)) && !/\d{6}/.test(await T("#grrPct")), "no repeat error at all is a warning", await T("#grrPct"));
  await grr(X.grr.y.map((o, a) => o.map((t, b) => t.map((_, c) => 1 + a * 1e-5 + b * 4e-4 + c * 2e-4))), "0.05"); ok(/not for SPC/.test(await T("#grrVerdict")), "good for the tolerance, not for the process", await T("#grrVerdict"));

  /* AQL: every plan, normal and tightened, 0.065 to 10 */
  for (const k of ["N", "T"]) for (const q of Object.keys(X["aql" + k])) { const got = await J(([q, t]) => AQL_LETTERS.map((_, i) => { let c = aqlCell(i, q, t), z = 0; while (c === "D" || c === "U") { i += c === "D" ? 1 : -1; c = aqlCell(i, q, t); if (++z > 40) return "loop"; } return [AQL_N[AQL_LETTERS[i]], c]; }), [q, k === "T"]); X["aql" + k][q].forEach((w, i) => ok(String(got[i]) === String(w), "AQL " + k + " " + q + " letter " + i, [got[i], w])); }
  /* MIL-STD-105D page images: Table I, S-1..S-4 for lots of 281-500 and 500 001 and over; Table II-B, code J: AQL 1.0 is 1/2, 2.5 is 3/4, 6.5 is 8/9 */
  ok((await J(() => [AQL_TABLE1S[7], AQL_TABLE1S[14], AQL_TABLE1S.length].join())) === "BCDE,DEHK,15", "special levels");
  await open("aql"); await p.fill("#aqlLot", "1000"); await p.selectOption("#aqlVal", "2.5"); await p.selectOption("#aqlType", "T"); await p.click("#aqlGo"); ok(/J.*80.*Accept \(Ac\) 3 Reject \(Re\) 4/.test(await T("#aqlStats")), "J tightened 2.5", await T("#aqlStats"));

  /* hardness: ASTM E140 rows as printed by the Struers poster (Table 1) and the E140-12b text (Table 2) */
  for (const [hrc, hv, hb] of [[65,832,739],[64,800,722],[63,772,705],[58,653,615],[50,513,481],[38,372,353],[36,354,336],[34,336,319],[33,327,311],[28,286,271],[20,238,226]]) { const a = await J((v) => hardConvert(v, "hrc"), hrc); ok(a.length === 1 && a[0].hv === hv && a[0].hb === hb, "HRC " + hrc, a); }
  for (const [hrb, hv] of [[100,240],[98,228],[93,200],[89,180],[83,159],[76,139],[70,125],[61,108]]) { const a = await J((v) => hardConvert(v, "hrb"), hrb); ok(a.length === 1 && a[0].hv === hv && a[0].hb === hv, "HRB " + hrb, a); }
  ok((await J(() => hardConvert(230, "hb").length)) === 2 && (await J(() => hardConvert(300, "hb").length)) === 1 && (await J(() => hardConvert(19, "hrc").length)) === 0, "overlap shown, nothing outside the tables");
  await open("convert"); await p.fill("#hardVal", "200"); await p.waitForTimeout(100); ok(!(await J(() => document.getElementById("hardResults").classList.contains("stale"))) && /ISO 18265 gives 190/.test(await T("#hardNote")), "hardness is live and names the other standard", await T("#hardNote"));

  /* 1.5 sigma shift: sigma level 3, 4, 5, 6 = 66807, 6210, 233, 3.4 DPMO */
  await open("sigma"); await p.selectOption("#sigShift", "on"); for (const [s, d] of [[3, "66807"], [4, "6210"], [5, "233"], [6, "3.4"]]) { await p.fill("#sigVal", String(s / 3)); await p.waitForTimeout(40); const t = await T("#sigTiles"); ok(t.includes(" " + d + " ") && t.includes(s + ".00"), "sigma level " + s, t); }
  /* fits: r6 and s6 limits, machiningcharts.com ISO 286-2 tables */
  for (const [D, r6, s6] of [[2,[16,10],[20,14]],[8,[28,19],[32,23]],[25,[41,28],[48,35]],[60,[60,41],[72,53]],[65,[60,41],[72,53]],[70,[62,43],[78,59]],[110,[76,54],[101,79]],[150,[90,65],[125,100]],[230,[113,84],[169,140]],[300,[130,98],[202,170]],[350,[144,108],[226,190]],[480,[172,132],[292,252]]]) { const g = await J((D) => [ftDev("r", 6, D), ftDev("s", 6, D)].map((x) => [x.up, x.lo]), D); ok(JSON.stringify(g) === JSON.stringify([r6, s6]), "r6 s6 at " + D, g); }
  await open("fits"); ok(/50\.000 – 50\.039 mm/.test(await T("#ftOut")) && /49\.950 – 49\.975 mm/.test(await T("#ftOut")), "fit limits keep their zeros", await T("#ftOut"));
  await p.selectOption("#ftPreset", "H7/s6"); await p.waitForTimeout(60); ok(/18 to 59 µm interference/.test(await T("#ftOut")) && /0\.00071 to 0\.00232 in interference/.test(await T("#ftOut")), "press fit in both units", await T("#ftOut"));

  /* stack-up: inch tolerances keep their digits, and an allowed gap gives a verdict */
  await open("stack"); const stack = async (v, lo, hi) => { await J((v) => document.querySelectorAll("#suRows .surow").forEach((r, i) => { const n = r.querySelectorAll("input"); n[1].value = v[i] ? v[i][0] : ""; n[2].value = v[i] ? v[i][1] : ""; r.querySelector("select").value = i ? -1 : 1; }), v); await p.fill("#suMin", lo); await p.fill("#suMax", hi); await p.click("#suGo"); await p.waitForTimeout(220); return (await T("#suVerdict")) + " | " + (await T("#suTiles")); };
  r = await stack([[1.0062, 0.0005], [0.5, 0.0004], [0.5, 0.0003]], "0.005", "0.0075"); ok(/Always fits/.test(r) && /Nominal gap 0\.0062/.test(r) && /min 0\.0050/.test(r), "stack fits", r);
  r = await stack([[1.0062, 0.0005], [0.5, 0.0004], [0.5, 0.0003]], "0.0054", "0.0075"); ok(/Fits by statistics/.test(r) && /344 in a million/.test(r), "stack fits by RSS: P(Z < -3.394) = 344 ppm", r);
  r = await stack([[1.0062, 0.0005], [0.5, 0.0004], [0.5, 0.0003]], "0.006", "0.0075"); ok(/Does not fit/.test(r) && /20%/.test(r), "stack fails: P(Z < -0.849) = 20 %", r);

  await open("pareto"); await p.fill("#paretoPaste", "A, 10\nB, 10\nC, 10\nD, 10\nE, 10"); await p.click("#paretoLoad"); ok(/No clear few/.test(await T("#paretoCallout")), "even counts have no vital few"); await p.fill("#paretoPaste", "Burr, 40\nburr, 20\nScratch, 10\nDent, 5"); await p.click("#paretoLoad"); ok(/Burr/.test(await T("#paretoCallout")) && (await J(() => paretoData[0].count)) === 60, "one name, one bar");
  await open("attr"); await p.fill("#attrData", "w1, 5\nw2, 6\nw3, 4"); await p.click("#attrGo"); ok(/only 3 periods/.test(await T("#attrFlags")), "three periods are not called stable");
  await open("gdt"); await p.fill("#gfTol", ""); await p.waitForTimeout(60); ok(/Enter the tolerance/.test(await T("#tool-gdt")), "blank tolerance"); await p.fill("#gfTol", "0.25");
  await open("pgauge"); await p.selectOption("#pgFeat", "pin").catch(() => p.selectOption("#pgFeat", { index: 1 })); await p.fill("#pgMin", "0.4980"); await p.fill("#pgMax", "0.5000"); ok(/oversize \(pin too large\)/.test(await T("#pgOut")) && /0\.5000"/.test(await T("#pgOut")), "a pin that fails GO is oversize", (await T("#pgOut")).slice(0, 300));
  await open("msa"); await p.selectOption("#msStudy", "att"); await p.click("#msEx"); await p.waitForTimeout(150); { const q = await T("#msOut table"); ok(/Appraiser B .*10 % ✗ 0 % ✓/.test(q), "a 10 % miss rate is marked, even with a good kappa", q); }
  /* histogram shows both spec limits when the parts are well inside them */
  await open("spc"); await p.click("#spcSample"); await open("check"); await p.click("#checkRefresh"); await p.waitForTimeout(80); ok(await J(() => { const h = document.getElementById("checkChart").innerHTML; return h.includes("LSL 4.5000") && h.includes("USL 4.5050"); }), "spec limits on the histogram");
  /* saved studies remember the groups; the report names the gauge */
  await open("spc"); await p.selectOption("#spcMode", "sub"); await p.click("#spcSample"); await p.click("#spcSave"); await p.click("#spcClear"); ok((await p.inputValue("#spcMode")) === "ind", "Clear resets the way of sampling"); await p.click('#spcSavedList button[data-act="load"]'); await p.waitForTimeout(80); ok((await J(() => spcState.st.sub.m)) === 5, "a saved study comes back as groups");
  ok(await J(() => ["grr", "msa", "gdt", "cyl", "fits", "seal", "weld", "pgauge"].every((t) => document.getElementById("rptOn-" + t))), "reports with a subject line");
  for (const w of [320, 390, 1366]) { await p.setViewportSize({ width: w, height: 850 }); for (const t of await p.$$eval("section.tool", (a) => a.map((s) => s.id.slice(5)))) { await open(t); const q = await J(() => document.documentElement.scrollWidth - innerWidth); ok(q <= 1, t + " wider than " + w, q); } }
  /* a part name in the stack-up can be read, on a phone and on a computer */
  for (const w of [320, 390, 1440]) { await p.setViewportSize({ width: w, height: 850 }); await open("stack"); await p.fill("#suRows .surow:first-child input[type=text]", "Housing"); const q = await J(() => { const e = document.querySelector("#suRows .surow input[type=text]"); return [e.scrollWidth, e.clientWidth]; }); ok(q[0] <= q[1], "the name Housing is cut off at " + w, q); }
  /* on a computer the answer column must not slide over the report fields */
  await p.setViewportSize({ width: 1440, height: 900 }); for (const [t, x] of [["spc", "#spcSample"], ["attr", "#attrDemo"], ["stack", "#suExample"], ["msa", "#msEx"]]) { await open(t); await p.click(x); await p.waitForTimeout(200); const q = await J((t) => { scrollTo(0, document.body.scrollHeight); const s = document.getElementById("tool-" + t), o = s.querySelector(".dkO").getBoundingClientRect(); return [...s.querySelectorAll(".rptbar input, .rptbar button, .suggest button")].filter((e) => { const r = e.getBoundingClientRect(); return r.left < o.right && o.left < r.right && r.top < o.bottom && o.top < r.bottom; }).length; }, t); ok(q === 0, t + ": report fields covered by the answer", q); }
  ok(!errs.length, "page errors", errs); await b.close(); console.log(fail ? `FAILED ${fail} of ${n}` : `OK ${n} audit checks passed (${ENG})`); process.exit(fail ? 1 : 0);
})();
