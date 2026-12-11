"""Builds tests/wbstats-fixture.xlsx: MADE-UP measurements for the workbench statistics, and
tests/wbstats-fixture-expected.json with results computed by SciPy / NumPy (independent of the app):
describe Diameter by Line, one-way ANOVA of Diameter by Line, Welch t-test Line A vs Line B,
chi-square of Line vs Shift (no continuity correction), regression of Wear on Hours.
Run: python3 tests/make_wbstats_fixture.py"""
import json, os, warnings
warnings.simplefilter("ignore", FutureWarning)  # (scipy.stats.anderson: only .statistic is used)
import numpy as np
from scipy import stats
from openpyxl import Workbook
HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(31)
rows = []
for line, mu, sd, n in [("Line A", 25.40, 0.012, 22), ("Line B", 25.41, 0.02, 18), ("Line C", 25.395, 0.015, 15)]:
    for i in range(n):
        h = round(float(rng.uniform(50, 900)), 1)
        rows.append([line, "Day" if rng.random() < (0.7 if line == "Line A" else 0.4) else "Night", round(float(rng.normal(mu, sd)), 4), h, round(0.002 * h + float(rng.normal(0, 0.25)) + 1, 3)])
rows[5][2] = "bad"
wb = Workbook(); ws = wb.active; ws.title = "Measurements"
ws.append(["Line", "Shift", "Diameter", "Hours", "Wear"])
for r in rows: ws.append(r)
wb.save(os.path.join(HERE, "wbstats-fixture.xlsx"))
def nums(line): return np.array([r[2] for r in rows if r[0] == line and not isinstance(r[2], str)])
A, B, C = nums("Line A"), nums("Line B"), nums("Line C")
an = stats.f_oneway(A, B, C)
w = stats.ttest_ind(A, B, equal_var=False); ci = w.confidence_interval(0.95)
tab = [[sum(1 for r in rows if r[0] == l and r[1] == s) for s in ("Day", "Night")] for l in ("Line A", "Line B", "Line C")]
ch = stats.chi2_contingency(tab, correction=False)
hrs = np.array([r[3] for r in rows]); wear = np.array([r[4] for r in rows]); lr = stats.linregress(hrs, wear)
desc = {l: {"n": len(v), "mean": float(v.mean()), "sd": float(v.std(ddof=1)), "q1": float(np.percentile(v, 25, method="weibull")), "median": float(np.median(v)), "q3": float(np.percentile(v, 75, method="weibull"))} for l, v in (("Line A", A), ("Line B", B), ("Line C", C))}
# v75: Tukey after the ANOVA, Mann-Whitney A vs B, Kruskal-Wallis by line, Anderson-Darling on all diameters
tk = stats.tukey_hsd(A, B, C); tci = tk.confidence_interval(0.95)
ties = len(np.unique(np.concatenate([A, B]))) < len(A) + len(B)
mwm = "exact" if (not ties and len(A) + len(B) <= 50) else "asymptotic"
mw = stats.mannwhitneyu(A, B, alternative="two-sided", method=mwm)
kw = stats.kruskal(A, B, C)
D = np.concatenate([A, B, C]); n = len(D); A2 = float(stats.anderson(D, "norm").statistic); As = A2 * (1 + 0.75 / n + 2.25 / n ** 2)
def ad_p(a):  # D'Agostino & Stephens (1986) Table 4.9, case 3
    if a < 0.2: return 1 - np.exp(-13.436 + 101.14 * a - 223.73 * a ** 2)
    if a < 0.34: return 1 - np.exp(-8.318 + 42.796 * a - 59.938 * a ** 2)
    if a < 0.6: return np.exp(0.9177 - 4.279 * a - 1.38 * a ** 2)
    return np.exp(1.2937 - 5.709 * a + 0.0186 * a ** 2)
v75 = {"tukey": {"p": tk.pvalue.tolist(), "lo": tci.low.tolist(), "hi": tci.high.tolist()},
       "mw": {"method": mwm, "p": float(mw.pvalue), "W": float(stats.rankdata(np.concatenate([A, B]))[:len(A)].sum()), "hl": float(np.median(np.subtract.outer(A, B))), "medA": float(np.median(A)), "medB": float(np.median(B))},
       "kw": {"H": float(kw.statistic), "p": float(kw.pvalue)},
       "ad": {"n": n, "A2": A2, "A2s": As, "p": float(min(1, max(0, ad_p(As))))}}
json.dump({"v75": v75, "desc": desc, "anova": {"F": float(an.statistic), "p": float(an.pvalue)}, "welch": {"t": float(w.statistic), "df": float(w.df), "p": float(w.pvalue), "lo": float(ci.low), "hi": float(ci.high)},
           "chi": {"stat": float(ch.statistic), "df": int(ch.dof), "p": float(ch.pvalue)}, "reg": {"slope": float(lr.slope), "intercept": float(lr.intercept), "r": float(lr.rvalue), "p": float(lr.pvalue)}, "bad_row": 7},
          open(os.path.join(HERE, "wbstats-fixture-expected.json"), "w"), indent=1)
