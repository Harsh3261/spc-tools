"""Independent expected values for tests/audit.e2e.js (numpy / scipy, not the app's code).
AQL plans: read from the AQLSchemes R package source (cran/AQLSchemes, R/AAZ14Single.R), path given as argument 1.
Run: python3 tests/make_audit_fixture.py AAZ14Single.R > tests/audit-expected.json"""
import json, re, sys
import numpy as np
from scipy import integrate, stats, special
Phi = stats.norm.cdf
def d2(n): return integrate.quad(lambda x: 1 - (1 - Phi(x))**n - Phi(x)**n, -12, 12, epsabs=1e-12, limit=400)[0]
def d3(n):
    f = lambda y, x: 1 - Phi(y)**n - (1 - Phi(x))**n + (Phi(y) - Phi(x))**n
    return np.sqrt(2 * integrate.dblquad(f, -9, 9, lambda x: x, lambda x: 9, epsabs=1e-9)[0] - d2(n)**2)
def c4(n): return np.sqrt(2 / (n - 1)) * np.exp(special.gammaln(n / 2) - special.gammaln((n - 1) / 2))
out = {}
def study(g, lsl, usl):
    k, m = g.shape; mean = g.mean(1); a = g.ravel(); X = mean.mean()
    if m <= 8: D = g.max(1) - g.min(1); sw = D.mean() / d2(m); f = 3 * d3(m) / d2(m)
    else: D = g.std(1, ddof=1); sw = D.mean() / c4(m); f = 3 * np.sqrt(1 - c4(m)**2) / c4(m)
    so = a.std(ddof=1); ppm = (Phi((lsl - X) / so) + stats.norm.sf((usl - X) / so)) * 1e6
    return dict(rows=[[repr(float(v)) for v in r] for r in g], lsl=lsl, usl=usl, xbar=X, sdW=sw, sdO=so, ucl=X + 3 * sw / m**.5, lcl=X - 3 * sw / m**.5, bar=D.mean(), dU=D.mean() * (1 + f), dL=max(0, D.mean() * (1 - f)),
                cp=(usl - lsl) / 6 / sw, cpk=min(usl - X, X - lsl) / 3 / sw, pp=(usl - lsl) / 6 / so, ppk=min(usl - X, X - lsl) / 3 / so, ppm=ppm,
                out=[int(i) + 1 for i in np.where((mean > X + 3 * sw / m**.5) | (mean < X - 3 * sw / m**.5))[0]], dOut=[int(i) + 1 for i in np.where((D > D.mean() * (1 + f)) | (D < max(0, D.mean() * (1 - f))))[0]])
r = np.random.default_rng(20261229)
g5 = np.round(2.5 + r.normal(0, .0003, (24, 5)), 4); g5[17] += .0009; g5[9, 2] += .0024; g5 = np.round(g5, 4)
g10 = np.round(40 + r.normal(0, .02, (20, 10)), 3)
g3 = np.round(12 + r.normal(0, .01, (25, 3)), 3)
out["groups"] = [study(g5, 2.498, 2.502), study(g10, 39.9, 40.1), study(g3, 11.95, 12.05)]
x = np.round(1.2345 + r.normal(0, .000004, 30), 7); x[14] += .00003; x = np.round(x, 7); mr = np.abs(np.diff(x)); sw = mr.mean() / 1.128
out["ind"] = dict(x=["%.7f" % v for v in x], xbar=x.mean(), sdW=sw, sdO=x.std(ddof=1), ucl=x.mean() + 3 * sw, lcl=x.mean() - 3 * sw, mrBar=mr.mean(), mrU=3.267 * mr.mean(), mrOut=[int(i) + 2 for i in np.where(mr > 3.267 * mr.mean())[0]])
# Gage R&R, two-way crossed ANOVA with small inch values
p, o, t = 10, 3, 3
y = 0.5 + r.normal(0, .0002, p)[:, None, None] + np.array([0, .00001, -.00002])[None, :, None] + r.normal(0, .000015, (p, o, t)); y = np.round(y, 6)
G = y.mean(); ssp = o * t * ((y.mean((1, 2)) - G)**2).sum(); sso = p * t * ((y.mean((0, 2)) - G)**2).sum(); cell = y.mean(2); ssc = t * ((cell - G)**2).sum(); ssi = ssc - ssp - sso; sse = ((y - cell[:, :, None])**2).sum()
dp_, do, di, de = p - 1, o - 1, (p - 1) * (o - 1), p * o * (t - 1); F = (ssi / di) / (sse / de); pv = stats.f.sf(F, di, de)
if pv > .25: e = (ssi + sse) / (di + de); vi = 0; vo = max(0, (sso / do - e) / (p * t)); vp = max(0, (ssp / dp_ - e) / (o * t))
else: e = sse / de; vi = max(0, (ssi / di - e) / t); vo = max(0, (sso / do - ssi / di) / (p * t)); vp = max(0, (ssp / dp_ - ssi / di) / (o * t))
grr = (e + vi + vo)**.5; tv = (grr**2 + vp)**.5
out["grr"] = dict(y=y.tolist(), EV=e**.5, AV=(vi + vo)**.5, GRR=grr, PV=vp**.5, TV=tv, pct=6 * grr / .002 * 100, study=grr / tv * 100, ndc=int(1.41 * vp**.5 / grr))
# sampling plans
src = open(sys.argv[1]).read()
def arr(name):
    m = re.search(r'temp<-array\(c\(([\d,\s]+)\),\s*dim=c\(26,16\)\)\s*' + name + r'\s*<-', src); return np.array([int(v) for v in m.group(1).split(',')]).reshape(16, 26)
def ac(name):
    cols = re.search(r'((?:\s*c\d+<-[^\n]+\n)+)\s*' + name + r'<-cbind', src).group(1); env = {}
    rep = lambda v, n: [v] * n
    def c(*a): return [z for q in a for z in (q if isinstance(q, list) else [q])]
    for l in cols.strip().split('\n'): k, v = l.strip().split('<-'); env[k] = eval(v, {"rep": rep, "c": c, **env})
    return np.array([env['c%d' % i] for i in range(1, 27)]).T
AQL = ["0.065", "0.10", "0.15", "0.25", "0.40", "0.65", "1.0", "1.5", "2.5", "4.0", "6.5", "10"]
for key, s, a in (("N", "ANSIASQSingleNormalss", "ANSIASQSingleNormalac"), ("T", "ANSASQSingleTightenedss", "ANSIASQSingleTightenedac")):
    S, A = arr(s), ac(a); out["aql" + key] = {q: [[int(S[i, 4 + j]), int(A[i, 4 + j])] for i in range(16)] for j, q in enumerate(AQL)}
json.dump(out, sys.stdout, separators=(",", ":"), default=float)
