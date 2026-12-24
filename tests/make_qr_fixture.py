"""Builds tests/qr-fixture.xlsx (MADE-UP scrap log with the usual mess) and tests/qr-fixture-expected.json, whose totals are
worked out here with pandas, separately from the app. Run: python3 tests/make_qr_fixture.py (needs openpyxl, pandas)."""
import datetime as dt, json, os, random
from openpyxl import Workbook
import pandas as pd
random.seed(23)
H = os.path.dirname(os.path.abspath(__file__))
REASONS = ["R10 Size", "R10 size", "R20 Finish", "R30 Porosity", "R40 Thread", "R50 Plating", None]
DEPTS = ["Machining", "machining ", "MACHINING", "Welding", "Plating", "Assembly"]
rows, recs = [], []
for i in range(400):
    d = dt.date(2026, 3, 2) + dt.timedelta(days=random.randint(0, 283))          # 2 Mar .. 10 Dec 2026
    r, p, q = random.choice(REASONS), random.choice(DEPTS), random.randint(1, 12)
    c = round(random.uniform(4, 900), 2); k = random.random()
    cost = c if k < .8 else "${:,.2f}".format(c) if k < .92 else "n/a" if k < .95 else None
    m = random.random()                                                           # the same date typed four ways
    cell = d if m < .5 else d.strftime("%d-%b-%Y") if m < .7 else d.strftime("%m/%d/%Y") if m < .95 else ("tbd" if m < .975 else None)
    rows.append([cell, "X-%d" % random.randint(1, 6), p, "M-%d" % random.randint(1, 3), r, q, cost])
    recs.append(dict(d=None if cell in ("tbd", None) else pd.Timestamp(d), part=rows[-1][1].lower(), reason="(blank)" if r is None else r.lower(), dept=p.strip().lower(), mach=rows[-1][3], qty=q, cost=c if k < .92 else 0.0, bad=.92 <= k < .95, blank=k >= .95))
rows.append([dt.date(2062, 5, 5), "X-1", "Welding", "M-1", "R10 Size", 5, 50.0])   # a typing mistake: year 2062
recs.append(dict(d=None, part="x-1", reason="r10 size", dept="welding", mach="M-1", qty=5, cost=50.0, bad=False, blank=False))
df = pd.DataFrame(recs)
wb = Workbook(); n = wb.active; n.title = "Read me"; n.append(["Made-up data"])
ws = wb.create_sheet("Log"); ws.append(["Scrap log, made-up test data"]); ws.append([])
ws.append(["Date reported", "Part no.", "Dept", "Machine", "Reason code", "Scrap qty", "Ext. cost"])
for r in rows: ws.append(r)
ws.append(["Total", None, None, None, None, int(df.qty.sum()), round(float(df.cost.sum()), 2)])
wb.save(os.path.join(H, "qr-fixture.xlsx"))
def grp(x, by, v): return {k: round(float(a), 6) for k, a in (x.groupby(by)[v].sum() if v else x.groupby(by).size()).items()}
nov = df[(df.d >= "2026-11-01") & (df.d <= "2026-11-30")]; q3 = df[(df.d >= "2026-10-01") & (df.d <= "2026-12-31")]; dated = df[df.d.notna()]
E = dict(rows=len(df), max=str(dated.d.max().date()), min=str(dated.d.min().date()), undated=int(df.d.isna().sum()) - 1, unread_cost=int(df.bad.sum()), blank_cost=int(df.blank.sum()),
  reason_cost=grp(df, "reason", "cost"), dept_qty=grp(df, "dept", "qty"), dept_n=grp(df, "dept", None),
  nov_rows=len(nov), nov_reason_cost=grp(nov, "reason", "cost"), last3_rows=len(q3),
  last3_mach_no_blank=grp(q3[(q3.dept == "machining") & (q3.reason != "(blank)")], "reason", "cost"),
  month_cost={k.strftime("%b %Y"): round(float(v), 6) for k, v in dated.set_index("d").cost.resample("MS").sum().items()},
  month_n={k.strftime("%b %Y"): int(v) for k, v in dated.set_index("d").cost.resample("MS").count().items()},
  week_n={"%d-W%02d" % (k.isocalendar()[0], k.isocalendar()[1]): int(v) for k, v in dated.set_index("d").cost.resample("W-SUN").count().items()})
top = df.groupby(["reason", "dept"]).cost.sum().unstack().fillna(0); E["best_dept"] = {k: top.loc[k].idxmax() for k in top.index}
# What changed: now against before, and Repeat problems
def cmp(a, b, by, v):
    z = pd.DataFrame({"now": a.groupby(by)[v].sum(), "was": b.groupby(by)[v].sum()}).fillna(0); return {k: [round(float(r.now), 6), round(float(r.was), 6)] for k, r in z.iterrows()}
def span(x, y): return df[(df.d >= x) & (df.d <= y)]
last = dated.d.max(); dd = min(last.day, 30)
E["cmp_all"] = cmp(nov, span("2026-10-01", "2026-10-31"), "reason", "cost")
E["cmp_m0"] = cmp(span("2026-12-01", last), span("2026-11-01", "2026-11-%02d" % dd), "reason", "cost")
E["cmp_m3_dept_qty"] = cmp(span("2026-10-01", last), span("2026-07-01", "2026-09-%02d" % dd), "dept", "qty")
E["cmp_dates"] = cmp(span("2026-08-10", "2026-09-08"), span("2026-07-11", "2026-08-09"), "reason", "cost")
rp = df[df.reason != "(blank)"].groupby(["part", "reason"]).agg(n=("cost", "size"), cost=("cost", "sum"), first=("d", "min"), last=("d", "max"), days=("d", "nunique")).reset_index()
E["repeat"] = {r.part + ", " + r.reason: [int(r.n), round(float(r.cost), 6), str(r["first"].date()), str(r["last"].date()), int(r.days)] for _, r in rp[rp.n >= 10].iterrows()}
E["repeat_skip"] = int((df.reason == "(blank)").sum())
json.dump(E, open(os.path.join(H, "qr-fixture-expected.json"), "w"), indent=1)
