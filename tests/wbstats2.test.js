/* Verification for the workbench statistics added in v75 (WBS block in index.html):
   Tukey comparisons (studentized range), Mann-Whitney, Kruskal-Wallis, Anderson-Darling normality,
   the normal distribution helpers. Run: node tests/wbstats2.test.js
   Expected values come from SciPy / NumPy (an independent implementation), run here by Python,
   plus a few hand-worked cases. The Anderson-Darling p-value formula (D'Agostino & Stephens 1986,
   Table 4.9, case 3) is typed into the Python below from the reference, not from the app, and the
   app's two Anderson-Darling functions (Data Check and workbench) are checked against each other. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), { spawnSync } = require("child_process");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const m = html.match(/\/\* @@WB-CALC BEGIN[\s\S]*?\/\* @@WB-CALC END \*\//);
const ctx = { TextEncoder }; vm.createContext(ctx); vm.runInContext(m[0] + "\nthis.WB = WB; this.WBS = WBS;", ctx);
const { WB, WBS } = ctx;
let pass = 0, fail = 0;
const near = (a, b, tol, label) => { if (Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))) pass++; else { fail++; console.log("FAIL", label, "got", a, "expected", b, "diff", a - b); } };
const same = (a, b, label) => { if (JSON.stringify(a) === JSON.stringify(b)) pass++; else { fail++; console.log("FAIL", label, "got", JSON.stringify(a), "expected", JSON.stringify(b)); } };

const py = spawnSync("python3", ["-c", `
import json, warnings, numpy as np
warnings.simplefilter("ignore", FutureWarning)
from scipy import stats
rng = np.random.default_rng(11)
out = {"norm": [], "inv": [], "ptk": [], "qtk": [], "tukey": [], "mw": [], "kw": [], "ad": []}
for z in [-8, -5.5, -3, -1.96, -0.3, 0, 0.7, 2.5, 6]: out["norm"].append([z, float(stats.norm.cdf(z)), float(2 * stats.norm.sf(abs(z)))])
for p in [1e-10, 1e-4, 0.01, 0.025, 0.3, 0.5, 0.9, 0.975, 0.999999]: out["inv"].append([p, float(stats.norm.ppf(p))])
for q, k, df in [(0.5, 2, 5), (2.0, 3, 10), (3.5, 3, 10), (3.877, 3, 20), (4.2, 5, 30), (5.5, 10, 60), (1.2, 4, 2), (6.0, 20, 120), (3.31, 3, 1000), (3.31, 3, 40000), (3.31, 3, 6000), (8.0, 6, 15)]:
  out["ptk"].append([q, k, df, float(stats.studentized_range.cdf(q, k, df)), float(stats.studentized_range.sf(q, k, df))])
# very large DF: SciPy switches to the infinite-DF formula there, so the reference is a direct double
# integral (scipy.integrate.quad) of the studentized range definition
from scipy import integrate
def ptk_quad(q, k, df):
  inner = lambda w: integrate.quad(lambda z: k * stats.norm.pdf(z) * (stats.norm.cdf(z) - stats.norm.cdf(z - w)) ** (k - 1), -12, 12, epsabs=1e-15, epsrel=1e-13)[0]
  sd = np.sqrt(2 / df); g = stats.gamma(df / 2, scale=2 / df)
  return integrate.quad(lambda x: g.pdf(x) * inner(q * np.sqrt(x)), 1 - 12 * sd, 1 + 12 * sd, epsabs=1e-14, epsrel=1e-12, limit=200)[0]
out["ptkq"] = [[4.0, 8, 250000, ptk_quad(4.0, 8, 250000)], [3.31, 3, 40000, ptk_quad(3.31, 3, 40000)]]
for k, df in [(2, 5), (3, 10), (3, 51), (4, 20), (6, 100), (10, 30), (15, 200)]: out["qtk"].append([k, df, float(stats.studentized_range.ppf(0.95, k, df))])
for sizes, mus in [([8, 8, 8], [10, 10.5, 12]), ([22, 17, 15], [25.40, 25.41, 25.395]), ([5, 9, 12, 7], [3, 3.1, 4, 3.05]), ([10, 10, 10, 10, 10], [1, 1, 1, 1, 1])]:
  g = [np.round(rng.normal(m_, 0.01 if m_ > 20 else 0.8, n), 4) for n, m_ in zip(sizes, mus)]
  r = stats.tukey_hsd(*g); ci = r.confidence_interval(0.95)
  out["tukey"].append([[[f"{v:.4f}" for v in x] for x in g], r.pvalue.tolist(), ci.low.tolist(), ci.high.tolist()])
for n1, n2, tie in [(6, 7, False), (10, 12, False), (20, 25, False), (5, 9, True), (30, 28, True), (40, 45, False), (3, 4, False)]:
  if tie: a = rng.integers(0, 8, n1).astype(float); b = rng.integers(1, 9, n2).astype(float)
  else: a = np.round(rng.normal(10, 2, n1), 3); b = np.round(rng.normal(11, 2, n2), 3)
  meth = "exact" if (not tie and n1 + n2 <= 50) else "asymptotic"
  r = stats.mannwhitneyu(a, b, alternative="two-sided", method=meth)
  ra = stats.rankdata(np.concatenate([a, b]))
  out["mw"].append([a.tolist(), b.tolist(), meth, float(r.statistic), float(r.pvalue), float(ra[:n1].sum()), float(np.median(np.subtract.outer(a, b))), float(np.median(a)), float(np.median(b))])
for sizes, tie in [([5, 6, 7], False), ([12, 15, 9, 20], True), ([30, 30], False), ([4, 4, 4, 4, 4], True)]:
  g = [rng.integers(0, 6, n).astype(float) if tie else np.round(rng.normal(5 + i * 0.4, 1, n), 3) for i, n in enumerate(sizes)]
  r = stats.kruskal(*g); allv = np.concatenate(g); rk = stats.rankdata(allv); N = len(allv)
  T = sum(t ** 3 - t for t in np.unique(allv, return_counts=True)[1]); H = float(r.statistic) * (1 - T / (N ** 3 - N))
  at = 0; z = []
  for x in g:
    mr = rk[at:at + len(x)].mean(); at += len(x); z.append(float((mr - (N + 1) / 2) / np.sqrt((N + 1) * (N / len(x) - 1) / 12)))
  out["kw"].append([[x.tolist() for x in g], float(r.statistic), float(r.pvalue), H, float(stats.chi2.sf(H, len(g) - 1)), z])
def ad_p(A):  # D'Agostino & Stephens (1986) Table 4.9, case 3 (mean and variance estimated)
  if A < 0.2: return 1 - np.exp(-13.436 + 101.14 * A - 223.73 * A ** 2)
  if A < 0.34: return 1 - np.exp(-8.318 + 42.796 * A - 59.938 * A ** 2)
  if A < 0.6: return np.exp(0.9177 - 4.279 * A - 1.38 * A ** 2)
  return np.exp(1.2937 - 5.709 * A + 0.0186 * A ** 2)
for n, kind in [(10, "n"), (25, "n"), (60, "e"), (8, "u"), (200, "n"), (40, "l")]:
  x = {"n": rng.normal(25, 0.02, n), "e": rng.exponential(3, n), "u": rng.uniform(0, 1, n), "l": rng.lognormal(0, 0.6, n)}[kind]
  x = np.round(x, 5); A2 = float(stats.anderson(x, "norm").statistic); As = A2 * (1 + 0.75 / n + 2.25 / n ** 2)
  out["ad"].append([[f"{v:.5f}" for v in x], A2, As, float(min(1, max(0, ad_p(As))))])
print(json.dumps(out))
`], { encoding: "utf8" });
if (py.status) { console.log("FAIL python", py.stderr); process.exit(1); }
const S = JSON.parse(py.stdout);

/* normal distribution */
S.norm.forEach(([z, cdf, p2]) => { near(WBS.normCdf(z), cdf, 1e-14, "normal cdf z=" + z); near(WBS.normP2(z), p2, 1e-14, "two-sided p z=" + z); if (z < -5) near(WBS.normCdf(z) / cdf, 1, 1e-10, "deep tail relative z=" + z); });
S.inv.forEach(([p, x]) => near(WBS.normInv(p), x, 1e-12, "inverse normal p=" + p));

/* studentized range */
S.ptk.forEach(([q, k, df, cdf, sf]) => { near(WBS.ptukey(q, k, df), cdf, 2e-8, `ptukey q=${q} k=${k} df=${df}`); near(1 - WBS.ptukey(q, k, df), sf, 2e-8, `tukey p q=${q} k=${k} df=${df}`); });
S.ptkq.forEach(([q, k, df, cdf]) => near(WBS.ptukey(q, k, df), cdf, 2e-8, `ptukey (direct integral) q=${q} k=${k} df=${df}`));
S.qtk.forEach(([k, df, q]) => near(WBS.qtukey(0.95, k, df), q, 1e-6, `q(0.95; ${k}, ${df})`));
/* published table check (Harter 1960, as in Montgomery, Design and Analysis of Experiments, Table VIII): q0.05(3, 10) = 3.88, q0.05(5, 20) = 4.23, q0.05(4, 60) = 3.74 */
near(Number(WBS.qtukey(0.95, 3, 10).toFixed(2)), 3.88, 0, "table q.05(3,10)"); near(Number(WBS.qtukey(0.95, 5, 20).toFixed(2)), 4.23, 0, "table q.05(5,20)"); near(Number(WBS.qtukey(0.95, 4, 60).toFixed(2)), 3.74, 0, "table q.05(4,60)");

/* Tukey after ANOVA, against scipy.stats.tukey_hsd (p-values and simultaneous 95% intervals for mean_i - mean_j) */
S.tukey.forEach(([g, pm, lo, hi], ti) => {
  const A = WBS.anova(g.map((x, i) => ({ label: "G" + i, texts: x }))), T = WBS.tukey(A);
  T.pairs.forEach((pr) => { const i = pr.b, j = pr.a; /* pr.diff = mean_j - mean_i; scipy [j][i] is mean_j - mean_i */
    near(pr.p, pm[j][i], 2e-7, `Tukey p ${ti} (${j}-${i})`); near(pr.lo, lo[j][i], 1e-6, `Tukey CI low ${ti} (${j}-${i})`); near(pr.hi, hi[j][i], 1e-6, `Tukey CI high ${ti} (${j}-${i})`); });
  /* letters: two groups share a letter exactly when their pair is not significant */
  let okL = true; T.pairs.forEach((pr) => { const sh = T.letters[pr.a].split(" ").some((c) => T.letters[pr.b].split(" ").includes(c)); if (sh === pr.sig) okL = false; });
  same(okL, true, "grouping letters agree with the pairwise results " + ti);
});
/* hand-built letters: means 10 > 8 > 6 with only 10 vs 6 significant -> A, A B, B */
{
  const A = { s: 1, dfw: 1e6, groups: [{ label: "x", n: 1e6, mean: 10 }, { label: "y", n: 1e6, mean: 10 - 1e-3 }, { label: "z", n: 1e6, mean: 10 - 4e-3 }] };
  const T = WBS.tukey(A); same(T.letters, ["A", "A B", "B"], "letters A / A B / B");
}

/* Mann-Whitney */
S.mw.forEach(([a, b, meth, U, p, W, hl, m1, m2], i) => {
  const r = WBS.mannWhitney(a, b);
  same(r.method, meth === "exact" ? "exact" : "normal", "MW method " + i);
  near(r.U, U, 1e-12, "MW U " + i); near(r.W, W, 1e-12, "MW W (rank sum) " + i); near(r.p, p, 1e-10, `MW p ${i} (${meth})`);
  near(r.hl, hl, 1e-12, "Hodges-Lehmann " + i); near(r.med1, m1, 1e-12, "median 1 " + i); near(r.med2, m2, 1e-12, "median 2 " + i);
});
/* hand-worked: a = 1,2,3  b = 4,5,6: ranks of a 1+2+3 = 6, U = 0; exact p = 2 * 1/C(6,3) = 0.1 */
{ const r = WBS.mannWhitney([1, 2, 3], [4, 5, 6]); same([r.W, r.U, r.method], [6, 0, "exact"], "hand MW W, U"); near(r.p, 0.1, 1e-15, "hand MW p"); near(r.hl, -3, 0, "hand HL"); }
/* exact U counts: n1 = 2, n2 = 2 -> U 0..4 occurs 1,1,2,1,1 (6 orderings) */
same(WBS.uCounts(2, 2), [1, 1, 2, 1, 1], "U distribution n1 = n2 = 2");

/* Kruskal-Wallis: SciPy's statistic is the tie-adjusted H */
S.kw.forEach(([g, Hadj, pAdj, H, p, z], i) => {
  const r = WBS.kruskal(g.map((x, j) => ({ label: "G" + j, values: x })));
  near(r.Hadj, Hadj, 1e-12, "KW H adjusted " + i); near(r.pAdj, pAdj, 1e-10, "KW p adjusted " + i); near(r.H, H, 1e-12, "KW H " + i); near(r.p, p, 1e-10, "KW p " + i);
  r.groups.forEach((gr, j) => near(gr.z, z[j], 1e-12, `KW Z ${i}.${j}`));
});
/* hand-worked (no ties): groups {1,2}, {3,4}, {5,6}: rank sums 3, 7, 11; H = 12/42 * (9+49+121)/2 - 21 = 4.571428... */
near(WBS.kruskal([{ label: "a", values: [1, 2] }, { label: "b", values: [3, 4] }, { label: "c", values: [5, 6] }]).H, 12 / 42 * (179 / 2) - 21, 1e-14, "hand KW H");

/* Anderson-Darling */
S.ad.forEach(([x, A2, As, p], i) => { const r = WBS.andersonDarling(x); near(r.A2, A2, 1e-9, "AD A2 " + i); near(r.A2s, As, 1e-9, "AD A2* " + i); near(r.p, p, 1e-9, "AD p " + i); });
/* the Data Check tool's andersonDarling() and the workbench's agree */
{
  const dc = html.match(/function andersonDarling\(vals\)\{[\s\S]*?\n      \}/)[0], nc = html.match(/function erfcNR\(x\)\{[\s\S]*?\n      \}/)[0] + html.match(/function normCdf\(z\)\{[\s\S]*?\n      \}/)[0];
  const c2 = {}; vm.createContext(c2);
  vm.runInContext(nc + dc + "\nfunction mean(v){ return v.reduce((s, x) => s + x, 0) / v.length; } function sampleSD(v){ const m = mean(v); return Math.sqrt(v.reduce((s, x) => s + (x - m) * (x - m), 0) / (v.length - 1)); } this.ad = andersonDarling;", c2);
  S.ad.forEach(([x], i) => { const a = c2.ad(x.map(Number)), b = WBS.andersonDarling(x); near(a.A2s, b.A2s, 1e-6, "Data Check vs workbench A2* " + i); near(a.p, b.p, 1e-5, "Data Check vs workbench p " + i); });
}
/* probability plot positions: (i - 0.3)/(n + 0.4) */
{ const r = WBS.andersonDarling(["3", "1", "2"]); same(r.pts.map((p) => [p.x, Number(p.pct.toFixed(12))]), [[1, Number((0.7 / 3.4).toFixed(12))], [2, Number((1.7 / 3.4).toFixed(12))], [3, Number((2.7 / 3.4).toFixed(12))]], "plot positions"); }

/* Sunday-to-Saturday weeks (WB.periodOf "sweek"): labelled by the Sunday they start on */
const D = (s) => new Date(s + "T00:00:00Z");
same(WB.periodOf(D("2026-12-06"), "sweek").label, "Week of 2026-12-06", "Sunday starts its own week");
same(WB.periodOf(D("2026-12-12"), "sweek").label, "Week of 2026-12-06", "Saturday ends the week");
same(WB.periodOf(D("2026-12-13"), "sweek").label, "Week of 2026-12-13", "next Sunday, next week");
same(WB.periodOf(D("2027-01-01"), "sweek").label, "Week of 2026-12-27", "a week across New Year stays one week");
same(WB.periodOf(D("2026-12-07"), "week").label, "2026-W50", "ISO weeks unchanged");
{
  const t = WB.table([["Date", "x"], ["2026-12-05", "1"], ["2026-12-06", "1"], ["2026-12-20", "1"]], 0);
  const P = WB.withPeriod(t, 0, "sweek", true);
  same(P.periods, ["Week of 2026-11-29", "Week of 2026-12-06", "Week of 2026-12-13", "Week of 2026-12-20"], "every Sunday week from first to last, the empty one included");
  same(P.t.rows.map((r) => r[2]), ["Week of 2026-11-29", "Week of 2026-12-06", "Week of 2026-12-20"], "rows labelled with their Sunday week");
}

console.log(fail ? `wbstats2.test: ${fail} FAILED, ${pass} passed` : `OK wbstats2.test: ${pass} checks (SciPy + hand-worked)`);
process.exit(fail ? 1 : 0);
