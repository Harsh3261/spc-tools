"""Builds tests/wb-fixture.xlsx: a MADE-UP scrap log for the Data workbench, laid
out the way real exports often are: a title row and a blank row above the
column names, department names typed with different case and spacing, cost
cells typed as numbers and as text ($1,234.50, (12.00) for a credit, n/a,
blank), and a second sheet. Nothing in it comes from any real company.
Also writes tests/wb-fixture-expected.json: totals computed here with pandas,
independently of the app's code, for the e2e test's scenario:
  exclude reason codes RC-04 and RC-11, group by department (case and spaces
  ignored), total the cost; and the same split by reason code.
Run: python3 tests/make_wb_fixture.py   (needs openpyxl and pandas)"""
import datetime as dt, json, os, random, re
from openpyxl import Workbook
import pandas as pd

random.seed(7)
HERE = os.path.dirname(os.path.abspath(__file__))
DEPTS = ["Dep 10", "dep 10", "DEP 10 ", " Dep  10", "Dep 20", "Dep 30", "Dep 30", "Welding", "welding", "Paint"]
CODES = ["RC-01", "RC-02", "RC-04", "RC-07", "RC-11", "RC-12"]
PARTS = ["XA-100", "XA-200", "0012", "QB-7"]

rows = []
day0 = dt.date(2026, 10, 1)
for i in range(120):
    d = random.choice(DEPTS)
    c = random.choice(CODES)
    q = random.randint(1, 20)
    kind = random.random()
    if kind < 0.70:
        cost = round(random.uniform(5, 900), 2)                 # a number cell
    elif kind < 0.85:
        v = round(random.uniform(1000, 5000), 2)
        cost = "${:,.2f}".format(v)                               # text: $1,234.50
    elif kind < 0.92:
        cost = "({:.2f})".format(round(random.uniform(1, 50), 2))  # text: a credit
    elif kind < 0.96:
        cost = "n/a"                                              # not a number
    else:
        cost = None                                               # blank
    rows.append([day0 + dt.timedelta(days=i % 60), d, c, random.choice(PARTS), q, cost])

wb = Workbook()
ws = wb.active; ws.title = "Scrap log"
ws.append(["Scrap log — made-up test data"])
ws.append([])
ws.append(["Date", "Department", "Reason code", "Part", "Qty", "Cost"])
for r in rows:
    ws.append(r)
ws.append([])                                                      # a trailing blank row
ws2 = wb.create_sheet("Notes")
ws2.append(["Note"]); ws2.append(["Made-up data for tests."])
wb.save(os.path.join(HERE, "wb-fixture.xlsx"))

# ---- expected, computed independently ----
def money(x):
    """What a cost cell is worth, or 'blank' / 'bad' (same rules the app documents)."""
    if x is None:
        return "blank"
    if isinstance(x, (int, float)):
        return float(x)
    s = str(x).strip()
    neg = s.startswith("(") and s.endswith(")")
    if neg:
        s = s[1:-1].strip()
    s = s.replace("$", "")
    if re.fullmatch(r"\d{1,3}(,\d{3})+(\.\d+)?", s):
        s = s.replace(",", "")
    try:
        v = float(s)
    except ValueError:
        return "bad"
    return -v if neg else v

df = pd.DataFrame(rows, columns=["Date", "Department", "Reason", "Part", "Qty", "Cost"])
df["sheet_row"] = range(4, 4 + len(df))
df["dkey"] = df["Department"].str.replace(r"\s+", " ", regex=True).str.strip().str.lower()
df["m"] = df["Cost"].map(money)
kept = df[~df["Reason"].isin(["RC-04", "RC-11"])].copy()
num = kept[kept["m"].map(lambda v: isinstance(v, float))].copy()
num["m"] = num["m"].astype(float)
by_dept = num.groupby("dkey")["m"].sum().round(2).to_dict()
n_dept = kept.groupby("dkey").size().to_dict()
cross = num.groupby(["dkey", "Reason"])["m"].sum().round(2)
# the name shown for a merged value: the spelling typed most often (first seen on a tie),
# with its spaces tidied
labels = {}
for k, grp in df.groupby("dkey", sort=False):
    counts = {}
    for raw in grp["Department"]:
        counts[raw] = counts.get(raw, 0) + 1
    bestv = None
    for raw in grp["Department"]:
        if bestv is None or counts[raw] > counts[bestv]:
            bestv = raw
    labels[k] = re.sub(r"\s+", " ", bestv).strip()
exp = {
    "labels": labels,
    "header_row": 3,
    "data_rows": len(df),
    "kept_rows": len(kept),
    "removed_rc04": int((df["Reason"] == "RC-04").sum()),
    "removed_rc11": int((df["Reason"] == "RC-11").sum()),
    "dept_values_all": sorted(df["dkey"].unique().tolist()),
    "dep10_rows_all": int((df["dkey"] == "dep 10").sum()),
    "total_cost": round(float(num["m"].sum()), 2),
    "by_dept_cost": by_dept,
    "by_dept_rows": {k: int(v) for k, v in n_dept.items()},
    "unread_rows": kept[kept["m"] == "bad"]["sheet_row"].tolist(),
    "blank_cost": int((kept["m"] == "blank").sum()),
    "cross_cost": {a + "|" + b: float(v) for (a, b), v in cross.items()},
}
with open(os.path.join(HERE, "wb-fixture-expected.json"), "w") as f:
    json.dump(exp, f, indent=1, sort_keys=True)
print("wrote wb-fixture.xlsx and wb-fixture-expected.json:", exp["kept_rows"], "rows kept, total", exp["total_cost"])
