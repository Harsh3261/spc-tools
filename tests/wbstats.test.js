/* Verification for the workbench statistics (WBS block in index.html).
   Run: node tests/wbstats.test.js
   1. NIST StRD certified values (tests/nist/*.dat, public NIST/ITL Statistical Reference Datasets,
      copied from SciPy's test data): one-way ANOVA SiRstv, SmLs01-09, AtmWtAg; linear regression
      Norris. Accuracy is the log relative error (LRE, digits that agree); NIST's own guidance treats
      about 6 or more as acceptable for the hard sets; the thresholds below are stricter.
   2. SciPy (an independent implementation) for t, F and chi-square p-values, the Welch t-test,
      the chi-square test of association and (n+1)p quartiles (numpy method "weibull"). */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), { spawnSync } = require("child_process");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const m = html.match(/\/\* @@WB-CALC BEGIN[\s\S]*?\/\* @@WB-CALC END \*\//);
const ctx = { TextEncoder }; vm.createContext(ctx); vm.runInContext(m[0] + "\nthis.WB = WB; this.WBS = WBS;", ctx);
const { WB, WBS } = ctx;
let pass = 0, fail = 0;
const lre = (est, cert) => cert === 0 ? -Math.log10(Math.abs(est) || 1e-16) : Math.min(15, -Math.log10(Math.abs(est - cert) / Math.abs(cert) || 1e-16));
const atLeast = (est, cert, digits, label) => { const L = lre(est, cert); if (L >= digits) pass++; else { fail++; console.log("FAIL", label, "LRE", L.toFixed(2), "<", digits, "got", est, "certified", cert); } return L; };
const near = (a, b, tol, label) => { if (Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))) pass++; else { fail++; console.log("FAIL", label, "got", a, "expected", b); } };
const txt = (s) => WB.num(s).text;

/* ---- NIST one-way ANOVA ---- */
const report = [];
fs.readdirSync(path.join(__dirname, "nist")).filter((f) => !/Norris/.test(f)).sort().forEach((f) => {
  const lines = fs.readFileSync(path.join(__dirname, "nist", f), "utf8").split(/\r?\n/);
  const num = (l) => l.trim().split(/\s+/).filter((x) => /^[-+]?\d/.test(x)).map(Number);
  const bl = lines.find((l) => /^Between/.test(l)), wl = lines.find((l) => /^Within/.test(l));
  const [dfb, ssb, msb, F] = num(bl.replace(/^Between \w+/, "")), [dfw, ssw, msw] = num(wl.replace(/^Within \w+/, ""));
  const r2 = Number(lines.find((l) => /Certified R-Squared/.test(l)).trim().split(/\s+/).pop());
  const sdl = lines.findIndex((l) => /Standard Deviation/.test(l) && /Certified|^\s*Standard/.test(l)); const sd = Number(lines[sdl].trim().split(/\s+/).pop());
  const di = lines.findIndex((l) => /^Data:\s/.test(l) && !/1 Factor/.test(l) && /Response|Resistance|Ag/.test(l));
  const g = {}; lines.slice(di + 1).forEach((l) => { const p = l.trim().split(/\s+/); if (p.length === 2 && /^\d+$/.test(p[0])) (g[p[0]] = g[p[0]] || []).push(txt(p[1])); });
  const r = WBS.anova(Object.keys(g).map((k) => ({ label: k, texts: g[k] })));
  const need = /SmLs0[789]|AtmWtAg/.test(f) ? 9 : 10;
  const L = [atLeast(r.ssb, ssb, need, f + " SS between"), atLeast(r.ssw, ssw, need, f + " SS within"), atLeast(r.msb, msb, need, f + " MS between"), atLeast(r.msw, msw, need, f + " MS within"),
    atLeast(r.F, F, need, f + " F"), atLeast(r.r2, r2, need, f + " R-squared"), atLeast(r.s, sd, need, f + " residual SD")];
  if (r.dfb === dfb && r.dfw === dfw) pass++; else { fail++; console.log("FAIL", f, "df", r.dfb, r.dfw); }
  report.push(f.replace(".dat", "") + " " + Math.min(...L).toFixed(1));
});

/* ---- NIST Norris linear regression ---- */
{
  const lines = fs.readFileSync(path.join(__dirname, "nist", "Norris.dat"), "utf8").split(/\r?\n/);
  const di = lines.findIndex((l) => /^Data:\s+y\s+x/.test(l)), ys = [], xs = [];
  lines.slice(di + 1).forEach((l) => { const p = l.trim().split(/\s+/); if (p.length === 2 && !isNaN(+p[0])) { ys.push(txt(p[0])); xs.push(txt(p[1])); } });
  const r = WBS.linreg(xs, ys);
  const L = [atLeast(r.b0, -0.262323073774029, 10, "Norris B0"), atLeast(r.se0, 0.232818234301152, 10, "Norris SE B0"), atLeast(r.b1, 1.00211681802045, 10, "Norris B1"), atLeast(r.se1, 0.429796848199937e-3, 10, "Norris SE B1"),
    atLeast(r.s, 0.884796396144373, 10, "Norris residual SD"), atLeast(r.r2, 0.999993745883712, 10, "Norris R-squared"), atLeast(r.ssr, 4255954.13232369, 10, "Norris SS regression"),
    atLeast(r.sse, 26.6173985294224, 10, "Norris SS residual"), atLeast(r.F, 5436385.54079785, 10, "Norris F")];
  if (r.n === 36 && r.df === 34) pass++; else { fail++; console.log("FAIL Norris n/df", r.n, r.df); }
  report.push("Norris " + Math.min(...L).toFixed(1));
}

/* ---- against SciPy ---- */
const py = spawnSync("python3", ["-c", `
import json, numpy as np
from scipy import stats
rng = np.random.default_rng(5)
out = {"t": [], "f": [], "c": [], "welch": [], "chi": [], "q": []}
for t, df in [(0.5, 3), (2.1, 10), (-3.7, 4.6), (1.96, 1000), (8.0, 25)]: out["t"].append([t, df, float(2 * stats.t.sf(abs(t), df))])
for F, a, b in [(1.18046237440255, 4, 20), (2001, 8, 18000), (0.3, 2, 5), (4.5, 3, 12)]: out["f"].append([F, a, b, float(stats.f.sf(F, a, b))])
for x, df in [(3.84, 1), (12.5, 6), (0.2, 2), (40, 20)]: out["c"].append([x, df, float(stats.chi2.sf(x, df))])
for _ in range(4):
  a = np.round(rng.normal(50, 5, rng.integers(5, 30)), 2); b = np.round(rng.normal(52, 9, rng.integers(5, 30)), 2)
  r = stats.ttest_ind(a, b, equal_var=False); ci = r.confidence_interval(0.95)
  out["welch"].append([[f"{v:.2f}" for v in a], [f"{v:.2f}" for v in b], float(r.statistic), float(r.df), float(r.pvalue), float(ci.low), float(ci.high)])
for tab in [[[12, 5], [7, 14]], [[20, 15, 30], [10, 25, 12], [5, 5, 9]], [[3, 1, 8, 2], [6, 9, 4, 7]]]:
  r = stats.chi2_contingency(tab, correction=False); out["chi"].append([tab, float(r.statistic), int(r.dof), float(r.pvalue)])
for n in [5, 8, 11, 24]:
  v = np.round(rng.normal(10, 3, n), 3); out["q"].append([[f"{x:.3f}" for x in v], [float(np.percentile(v, p, method="weibull")) for p in (25, 50, 75)], float(np.std(v, ddof=1))])
print(json.dumps(out))
`], { encoding: "utf8" });
if (py.status) { fail++; console.log("FAIL scipy", py.stderr); }
else {
  const S = JSON.parse(py.stdout);
  S.t.forEach(([t, df, p]) => near(WBS.tP2(t, df), p, 1e-10, `t p-value t=${t} df=${df}`));
  S.f.forEach(([F, a, b, p]) => near(WBS.fP(F, a, b), p, 1e-10, `F p-value F=${F} (${a}, ${b})`));
  S.c.forEach(([x, df, p]) => near(WBS.chiP(x, df), p, 1e-10, `chi-square p-value ${x} df=${df}`));
  S.welch.forEach(([a, b, t, df, p, lo, hi], i) => { const r = WBS.welch(a, b); near(r.t, t, 1e-10, "Welch t " + i); near(r.df, df, 1e-10, "Welch df " + i); near(r.p, p, 1e-9, "Welch p " + i); near(r.lo, lo, 1e-8, "Welch CI low " + i); near(r.hi, hi, 1e-8, "Welch CI high " + i); });
  S.chi.forEach(([tab, x2, df, p], i) => { const r = WBS.chisq(tab); near(r.chi2, x2, 1e-12, "chi-square " + i); if (r.df === df) pass++; else { fail++; console.log("FAIL chi df", i); } near(r.p, p, 1e-10, "chi-square p " + i); });
  S.q.forEach(([v, q, sd], i) => { const d = WBS.describe(v); near(d.q1, q[0], 1e-12, "Q1 " + i); near(d.median, q[1], 1e-12, "median " + i); near(d.q3, q[2], 1e-12, "Q3 " + i); near(d.sd, sd, 1e-12, "SD " + i); });
}
/* hand-worked: 2, 4, 4, 4, 5, 5, 7, 9 -> mean 5, SD sqrt(32/7), Q1 = 4 ((n+1)/4 = 2.25 -> 4 + .25*0), median 4.5, Q3 = 6.5 (6.75 -> 5 + .75*2) */
const hw = WBS.describe(["2", "4", "4", "4", "5", "5", "7", "9"]);
near(hw.mean, 5, 1e-15, "hand mean"); near(hw.sd, Math.sqrt(32 / 7), 1e-15, "hand SD"); near(hw.q1, 4, 1e-15, "hand Q1"); near(hw.median, 4.5, 1e-15, "hand median"); near(hw.q3, 6.5, 1e-15, "hand Q3");
console.log("NIST minimum LRE (digits agreeing): " + report.join(", "));
console.log(fail ? `wbstats.test: ${fail} FAILED, ${pass} passed` : `OK wbstats.test: ${pass} checks (NIST StRD + SciPy)`);
process.exit(fail ? 1 : 0);
