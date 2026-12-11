"""Builds tests/wbnc-fixture.xlsx: a MADE-UP non-conformance register for the Data
workbench chart builder: department, reason code, cost, pieces saved and pieces
scrapped. Nothing in it comes from any real company. Cells are typed the messy
ways real logs are: department spellings that differ in case and spacing, cost as
text ($1,234.50), blank saved quantities, one "n/a" in scrap.
Also writes tests/wbnc-fixture-expected.json, computed here with pandas,
independently of the app's code, for the e2e scenario:
  new column Total pieces = Saved qty + Scrap qty (blank counts as 0; text is not
  worked out); exclude reason RC-04 and department Paint; group by reason code;
  measure 1 = total Cost (bars), measure 2 = total of Total pieces (line, right
  axis); largest cost first with a cumulative % of cost. Then by month, and by
  department with Assembly and Welding combined as "Fabrication".
Run: python3 tests/make_wbnc_fixture.py   (needs openpyxl and pandas)"""
import datetime as dt, json, os, random, re
from openpyxl import Workbook
import pandas as pd

random.seed(11)
HERE = os.path.dirname(os.path.abspath(__file__))
DEPTS = ["Machining", "machining", "MACHINING ", "Assembly", "Welding", "welding", "Paint", "Receiving"]
CODES = ["RC-01", "RC-02", "RC-03", "RC-04", "RC-05", "RC-06", "RC-07", "RC-08"]
rows = []
for i in range(90):
    saved = random.choice([None, 0, 1, 2, 5, 8, 12])
    scrap = random.randint(0, 9)
    if i == 17: scrap = "n/a"
    cost = round(random.uniform(20, 1500), 2)
    if i % 9 == 0: cost = "${:,.2f}".format(cost)
    rows.append([dt.date(2026, 9, 1) + dt.timedelta(days=i % 75), "NCR-%04d" % (500 + i), random.choice(DEPTS), random.choice(CODES), cost, saved, scrap])
wb = Workbook(); ws = wb.active; ws.title = "NCR register"
ws.append(["Date", "NCR #", "Department", "Reason code", "Cost", "Saved qty", "Scrap qty"])
for r in rows: ws.append(r)
wb.save(os.path.join(HERE, "wbnc-fixture.xlsx"))

def num(x):
    if x is None or (isinstance(x, float) and x != x): return None
    if isinstance(x, (int, float)): return float(x)
    s = str(x).strip().replace("$", "").replace(",", "")
    try: return float(s)
    except ValueError: return "bad"
def key(s): return re.sub(r"\s+", " ", str(s)).strip().lower()
df = pd.DataFrame(rows, columns=["Date", "NCR", "Dept", "Reason", "Cost", "Saved", "Scrap"])
df["cost"] = df["Cost"].map(num)
def pieces(r):
    a, b = num(r["Saved"]), num(r["Scrap"])
    if a == "bad" or b == "bad": return None
    return (a or 0) + (b or 0)
df["pieces"] = df.apply(pieces, axis=1)
bad_rows = [int(i) + 2 for i in df.index[df["pieces"].isna()]]
df = df[(df["Reason"].map(key) != "rc-04") & (df["Dept"].map(key) != "paint")]
g = df.groupby(df["Reason"].map(key)).agg(cost=("cost", "sum"), pieces=("pieces", "sum"), n=("cost", "size"))
g = g.sort_values("cost", ascending=False)
tot = g["cost"].sum()
out = {"bad_rows": bad_rows, "rows_kept": int(len(df)),
       "groups": [{"label": k.upper(), "cost": round(float(r.cost), 2), "pieces": float(r.pieces), "n": int(r.n)} for k, r in g.iterrows()],
       "cum": [round(float(x), 6) for x in (g["cost"].cumsum() / tot * 100)],
       "total_cost": round(float(tot), 2), "total_pieces": float(g["pieces"].sum())}
top4 = g.iloc[:4]; rest = g.iloc[4:]
out["top5"] = [[k.upper(), round(float(r.cost), 2), float(r.pieces)] for k, r in top4.iterrows()] + [["All others (%d)" % len(rest), round(float(rest["cost"].sum()), 2), float(rest["pieces"].sum())]]
# by month (dates are real dates in the sheet), same exclusions
mo = df.groupby(df["Date"].map(lambda d: d.strftime("%b %Y")), sort=False).agg(cost=("cost", "sum"), pieces=("pieces", "sum"))
order = sorted(mo.index, key=lambda s: dt.datetime.strptime(s, "%b %Y"))
out["months"] = [[m, round(float(mo.loc[m, "cost"]), 2), float(mo.loc[m, "pieces"])] for m in order]
# by Sunday-to-Saturday week (v75), named by the Sunday; every week from the first to the last, empty ones as 0
sun = df["Date"].map(lambda d: (d - dt.timedelta(days=(d.weekday() + 1) % 7)).strftime("%Y-%m-%d"))
wk = df.groupby(sun)["cost"].sum()
first = dt.datetime.strptime(min(wk.index), "%Y-%m-%d"); last = dt.datetime.strptime(max(wk.index), "%Y-%m-%d")
out["sweeks"] = []
d = first
while d <= last:
    k = d.strftime("%Y-%m-%d"); out["sweeks"].append(["Week of " + k, round(float(wk.get(k, 0.0)), 2)]); d += dt.timedelta(days=7)
# Assembly and Welding (any spelling) combined as "Fabrication", grouped by department, same exclusions
dk = df["Dept"].map(key).map(lambda k: "Fabrication" if k in ("assembly", "welding") else k)
dd = df.groupby(dk).agg(cost=("cost", "sum"), n=("cost", "size")).sort_values("cost", ascending=False)
out["dept_combined"] = [[k, round(float(r.cost), 2), int(r.n)] for k, r in dd.iterrows()]
# stacked: cost by department (spellings joined), split by reason; reasons largest first, top 4 named, rest "Other (n)"
rk = df["Reason"].map(key); dk2 = df["Dept"].map(key)
rt = df.groupby(rk)["cost"].sum().sort_values(ascending=False)
top = list(rt.index[:4]); nrest = len(rt) - 4
seg = rk.map(lambda k: k.upper() if k in top else "Other (%d)" % nrest)
ct = df.groupby([dk2, seg])["cost"].sum().unstack(fill_value=0)
cols = [k.upper() for k in top] + ["Other (%d)" % nrest]
ct = ct[cols]; ct["Total"] = ct.sum(axis=1); ct = ct.sort_values("Total", ascending=False)
out["stack"] = {"segs": cols, "rows": [[k] + [round(float(x), 2) for x in r] for k, r in ct.iterrows()]}
json.dump(out, open(os.path.join(HERE, "wbnc-fixture-expected.json"), "w"), indent=1)
print(json.dumps(out)[:400])

# ---- second month's export for the recipe test: other data, columns in another order ----
random.seed(23)
rows2 = []
for i in range(60):
    saved = random.choice([None, 0, 1, 3, 6]); scrap = random.randint(0, 12)
    cost = round(random.uniform(10, 2000), 2)
    rows2.append([random.choice(CODES), dt.date(2026, 12, 1) + dt.timedelta(days=i % 28), cost, random.choice(DEPTS), scrap, "NCR-%04d" % (900 + i), saved])
wb2 = Workbook(); ws2 = wb2.active; ws2.title = "December"
ws2.append(["Reason code", "Date", "Cost", "Department", "Scrap qty", "NCR #", "Saved qty"])
for r in rows2: ws2.append(r)
wb2.save(os.path.join(HERE, "wbnc-fixture-2.xlsx"))
d2 = pd.DataFrame(rows2, columns=["Reason", "Date", "Cost", "Dept", "Scrap", "NCR", "Saved"])
d2["cost"] = d2["Cost"].map(num); d2["pieces"] = d2.apply(pieces, axis=1)
d2 = d2[(d2["Reason"].map(key) != "rc-04") & (d2["Dept"].map(key) != "paint")]
g2 = d2.groupby(d2["Reason"].map(key)).agg(cost=("cost", "sum"), pieces=("pieces", "sum")).sort_values("cost", ascending=False)
json.dump({"groups": [[k.upper(), round(float(r.cost), 2), float(r.pieces)] for k, r in g2.iterrows()]}, open(os.path.join(HERE, "wbnc-fixture-2-expected.json"), "w"), indent=1)
