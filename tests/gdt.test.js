/* Verification for the GD&T helper (GDT block in index.html, v76). Run: node tests/gdt.test.js
   - Callout rules: the matrix below is typed from the two sources named in the GDT block ([Z] ZEISS ASME Y14.5
     poster, [B] GD&T Basics), not from the app.
   - Boundaries: same results as gdMmc (tests/cyl-gdt.test.js, hand-worked).
   - Pattern with datum shift: the app's search is compared with a brute-force fine grid over the shift disc.
   - Plane fit: compared with NumPy least squares (run here by Python). Profile, FIM, wall: hand-worked. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), { spawnSync } = require("child_process");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const m = html.match(/\/\* @@GDT-CALC BEGIN[\s\S]*?\/\* @@GDT-CALC END \*\//);
if (!m) { console.log("GDT block not found"); process.exit(1); }
const ctx = {}; vm.createContext(ctx); vm.runInContext(m[0] + "\nthis.GDT = GDT;", ctx);
const G = ctx.GDT;
let pass = 0, fail = 0;
const ok = (c, label, x) => { if (c) pass++; else { fail++; console.log("FAIL", label, x === undefined ? "" : JSON.stringify(x)); } };
const near = (a, b, t, label) => ok(Math.abs(a - b) <= t, label, [a, b]);

/* ---- rule matrix [Z][B]: datum none / optional / required; Ⓜ allowed on a feature of size ---- */
const RULES = {
  straight: ["none", true], flat: ["none", true], circ: ["none", false], cyl: ["none", false],
  pline: ["optional", false], psurf: ["optional", false],
  perp: ["required", true], par: ["required", true], ang: ["required", true],
  pos: ["required", true], crun: ["required", false], trun: ["required", false],
};
ok(G.CH.filter((c) => !c.legacy).length === 12, "12 characteristics in Y14.5-2018");
ok(G.CH.filter((c) => c.legacy).map((c) => c.id).join() === "conc,sym", "concentricity and symmetry kept as removed");
Object.entries(RULES).forEach(([id, [d, mod]]) => { const c = G.ch(id); ok(c && c.datum === d && c.mod === mod, "rule " + id, c && [c.datum, c.mod]); });
ok(G.ch("pos").dia && G.ch("perp").dia && G.ch("straight").dia && !G.ch("flat").dia && !G.ch("crun").dia && !G.ch("psurf").dia, "Ø zone only where an axis can be controlled");

const F = (o) => Object.assign({ ch: "pos", fos: true, dia: true, tol: 0.25, mod: "M", u: null, proj: null, datums: [{ l: "A", m: "" }, { l: "B", m: "" }, { l: "C", m: "" }] }, o);
const errs = (o) => G.check(F(o)).errors;
ok(errs({}).length === 0, "position Ø0.25 Ⓜ A B C is legal");
ok(errs({ datums: [] }).some((e) => /needs at least one datum/.test(e)), "position needs a datum");
ok(errs({ ch: "flat", fos: false, dia: false, mod: "" }).some((e) => /takes no datum/.test(e)), "flatness takes no datum");
ok(errs({ ch: "flat", fos: false, dia: false, mod: "", datums: [] }).length === 0, "flatness of a surface, no modifiers, legal");
ok(errs({ ch: "flat", fos: false, dia: false, mod: "M", datums: [] }).some((e) => /feature of size/.test(e)), "Ⓜ on a plain surface: no size, no bonus");
ok(errs({ ch: "flat", fos: true, dia: false, mod: "M", datums: [] }).length === 0, "flatness of a median plane at Ⓜ, legal");
ok(errs({ ch: "crun", dia: false, mod: "M", datums: [{ l: "A", m: "" }] }).some((e) => /runout is always regardless/.test(e)), "Ⓜ on runout refused");
ok(errs({ ch: "crun", dia: false, mod: "", datums: [{ l: "A", m: "M" }] }).some((e) => /Runout datums/.test(e)), "Ⓜ after a runout datum refused");
ok(errs({ ch: "trun", dia: true, mod: "", datums: [{ l: "A", m: "" }] }).some((e) => /Ø zone does not apply/.test(e)), "Ø on total runout refused");
ok(errs({ ch: "circ", dia: false, mod: "M", datums: [] }).some((e) => /cannot be used on circularity/.test(e)), "Ⓜ on circularity refused");
ok(errs({ ch: "psurf", fos: false, dia: false, mod: "M" }).some((e) => /cannot be used on profile/.test(e)), "Ⓜ on profile refused");
ok(errs({ ch: "psurf", fos: false, dia: false, mod: "", datums: [] }).length === 0, "profile without datums, legal");
ok(errs({ ch: "psurf", fos: false, dia: false, mod: "", u: 0.3, tol: 0.4 }).length === 0, "profile Ⓤ0.3 of 0.4, legal");
ok(errs({ ch: "psurf", fos: false, dia: false, mod: "", u: 0.5, tol: 0.4 }).some((e) => /between 0 and the total/.test(e)), "Ⓤ larger than the tolerance refused");
ok(errs({ ch: "perp", fos: false, dia: true, mod: "", datums: [{ l: "A", m: "" }] }).some((e) => /cylindrical feature of size/.test(e)), "Ø perpendicularity on a surface refused");
ok(errs({ ch: "perp", u: 0.1 }).some((e) => /only used with profile/.test(e)), "Ⓤ on perpendicularity refused");
ok(errs({ datums: [{ l: "A", m: "" }, { l: "A", m: "" }] }).some((e) => /listed twice/.test(e)), "same datum twice refused");
ok(G.check(F({ ch: "conc", mod: "", datums: [{ l: "A", m: "" }] })).warns.some((w) => /removed from ASME Y14.5-2018/.test(w)), "concentricity warns it was removed");
ok(errs({ tol: 0 }).some((e) => /above zero/.test(e)), "zero tolerance refused");

/* ---- boundaries: identical to gdMmc (tests/cyl-gdt.test.js) ---- */
const gm = html.match(/function gdMmc\(feat, mod, tol, mn, mx, act\)\{[\s\S]*?\n      \}/)[0];
const c2 = {}; vm.createContext(c2); vm.runInContext(gm + "\nthis.gdMmc = gdMmc;", c2);
[["hole", "M"], ["hole", "L"], ["hole", "S"], ["pin", "M"], ["pin", "L"], ["pin", "S"]].forEach(([ft, md]) => {
  const mn = ft === "hole" ? 10 : 24.9, mx = ft === "hole" ? 10.15 : 25, act = (mn + mx) / 2, a = G.bound(ft, md, 0.2, mn, mx, act), b = c2.gdMmc(ft === "pin" ? "pin" : "hole", md, 0.2, mn, mx, act);
  ok(["MMC", "LMC", "VC", "RC", "bonusMax", "bonus", "allowed"].every((k) => Math.abs(a[k] - b[k]) < 1e-12), "bound = gdMmc " + ft + " " + md, [a, b]);
});
ok(G.bound("hole", "M", 0.2, 10, 10.15, 10.2).inSize === false && G.bound("hole", "M", 0.2, 10, 10.15, 10.2).bonus === 0, "out of size: no bonus");

/* ---- pattern: no shift ---- */
const holes = [{ dx: 0.06, dy: -0.04, size: 10.08 }, { dx: -0.05, dy: 0.07, size: 10.12 }, { dx: 0.09, dy: 0.02, size: 10.05 }, { dx: 0.03, dy: 0.10, size: 10.10 }];
let P = G.pattern(holes, { feat: "hole", mod: "M", tol: 0.10, mn: 10, mx: 10.15, shift: 0 });
near(P.rows[0].dev0, 2 * Math.hypot(0.06, 0.04), 1e-15, "position Ø = 2√(Δx²+Δy²)"); near(P.rows[0].allowed, 0.18, 1e-12, "allowed = tol + bonus");
ok(P.tx === 0 && P.ty === 0 && !P.ok && P.rows[2].ok0 === false, "no shift: nothing moves; hole 3 out (0.184 > 0.15)");
/* with datum shift Ø0.10 the pattern can move up to 0.05: optimum vs brute force */
function brute(rows, R, N) { let best = Infinity, bx = 0, by = 0; for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const x = R * i / N, y = R * j / N; if (Math.hypot(x, y) > R) continue; let w = -Infinity; rows.forEach((r) => { w = Math.max(w, 2 * Math.hypot(r.dx - x, r.dy - y) - r.allowed); }); if (w < best) { best = w; bx = x; by = y; } } return { best, bx, by }; }
P = G.pattern(holes, { feat: "hole", mod: "M", tol: 0.10, mn: 10, mx: 10.15, shift: 0.10 });
let B = brute(P.rows, 0.05, 400);
ok(P.worst <= B.best + 1e-6 && P.ok && Math.hypot(P.tx, P.ty) <= 0.05 + 1e-12, "datum shift: search at least as good as a 801×801 grid, inside the disc, now passes", [P.worst, B.best]);
/* random cases */
let rnd = 12345; const r01 = () => (rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648;
for (let k = 0; k < 25; k++) {
  const hs = []; const n = 2 + Math.floor(r01() * 7); for (let i = 0; i < n; i++) hs.push({ dx: (r01() - 0.5) * 0.4, dy: (r01() - 0.5) * 0.4, size: 10 + r01() * 0.15 });
  const sh = r01() * 0.3, Q = G.pattern(hs, { feat: "hole", mod: "M", tol: 0.1 + r01() * 0.2, mn: 10, mx: 10.15, shift: sh }), BB = brute(Q.rows, sh / 2, 160);
  ok(Q.worst <= BB.best + 2e-5 && Math.hypot(Q.tx, Q.ty) <= sh / 2 + 1e-12, "random pattern " + k, [Q.worst, BB.best]);
}

/* ---- FIM, profile, wall ---- */
const fm = G.fim([0.012, 0.018, 0.025, 0.031, 0.027, 0.019, 0.010, 0.006, 0.004, 0.008]); near(fm.fim, 0.027, 1e-15, "FIM = 0.031 − 0.004");
let pr = G.profile([0.05, -0.12, 0.18, 0.09, -0.15, 0.02, -0.08, 0.11], 0.4, null); ok(pr.up === 0.2 && Math.abs(pr.lo + 0.2) < 1e-15 && pr.ok, "equal profile ±0.2");
pr = G.profile([0.25, -0.05], 0.4, 0.3); ok(Math.abs(pr.up - 0.3) < 1e-15 && Math.abs(pr.lo + 0.1) < 1e-15 && pr.ok, "Ⓤ0.3 of 0.4: +0.3 outside, 0.1 inside [B][Z]");
pr = G.profile([0.05], 0.4, 0); ok(pr.up === 0 && !pr.ok, "Ⓤ0: unilateral into the material, any + point out");
ok(G.profile([0.25, -0.05], 0.4, null).rows[0].ok === false, "equal ±0.2: +0.25 out");
/* wall: hole Ø10–10.15 at Ⓜ Ø0.2: RC = 10.15 + 0.2 + 0.15 = 10.5; basic 12 -> 12 − 5.25 = 6.75 */
const b1 = G.bound("hole", "M", 0.2, 10, 10.15, null); near(Math.max(b1.VC, b1.RC), 10.5, 1e-12, "outer boundary at Ⓜ"); near(G.wallEdge(12, 10.5), 6.75, 1e-12, "wall to edge");
const b2 = G.bound("hole", "L", 0.2, 10, 10.15, null); near(Math.max(b2.VC, b2.RC), 10.35, 1e-12, "outer boundary at Ⓛ = LMC + tol");
near(G.wallHoles(20, 10.5, 8.35), 20 - 5.25 - 4.175, 1e-12, "wall between holes");

/* ---- plane fit vs NumPy ---- */
const pts = []; for (let i = 0; i < 30; i++) { const x = r01() * 100, y = r01() * 60; pts.push([x, y, 5 + 0.001 * x - 0.0005 * y + (r01() - 0.5) * 0.02]); }
const py = spawnSync("python3", ["-c", "import json,sys,numpy as np\np=np.array(json.loads(sys.stdin.read()))\nA=np.c_[np.ones(len(p)),p[:,0],p[:,1]]\nc,*_=np.linalg.lstsq(A,p[:,2],rcond=None)\nd=(p[:,2]-A@c)/np.sqrt(1+c[1]**2+c[2]**2)\nprint(json.dumps([float(c[1]),float(c[2]),float(d.max()-d.min())]))"], { input: JSON.stringify(pts), encoding: "utf8" });
const [nb, nc, nf] = JSON.parse(py.stdout), L = G.lsqPlane(pts);
near(L.b, nb, 1e-12, "plane slope x vs NumPy"); near(L.c, nc, 1e-12, "plane slope y vs NumPy"); near(L.flat, nf, 1e-12, "flatness (LSQ) vs NumPy");
ok(G.lsqPlane([[0, 0, 1], [1, 1, 1], [2, 2, 1]]) === null, "points on one line: no plane");

console.log(fail ? `gdt.test: ${fail} FAILED, ${pass} passed` : `OK gdt.test: ${pass} GD&T helper checks (rules from 2 sources, brute force, NumPy, hand-worked)`);
process.exit(fail ? 1 : 0);
