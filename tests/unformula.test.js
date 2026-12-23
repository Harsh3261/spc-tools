/* Every UN row in Threads recalculated from the ASME B1.1 tolerance formulas, not from any table:
   Td2(2A) = 0.0015·D^(1/3) + 0.0015·√LE + 0.015·P^(2/3); allowance = 0.3·Td2; TD2(2B) = 1.3·Td2; Td = 0.06·P^(2/3).
   LE = D for UNC, UNF and the 4/6/8-UN series, 9P for the rest. A 12-UN row whose size is also the UNF size
   (1-1/8, 1-1/4, 1-3/8, 1-1/2) carries the UNF limits, so LE = D is accepted there. Also: gauge limits against part limits. */
"use strict";
const s = require("fs").readFileSync(require("path").join(__dirname, "..", "index.html"), "utf8");
const grab = (n, a, z) => { const i = s.indexOf("var " + n + " = " + a); return Function("return " + s.slice(i + 7 + n.length, s.indexOf(z + ";", i) + z.length))(); };
const U = grab("TH_U", "[", "\n      ]").concat(grab("TH_U_ADD", "[", "\n      ]")), G = grab("TH_G", "{", "\n      }");
let n = 0, bad = []; const near = (a, b, t, m) => { n++; if (!(Math.abs(a - b) <= t)) bad.push(m + ": app " + a + ", formula " + b.toFixed(5)); };
for (const [lab, D, tpi, ser, al, eM, em, pM, pm, , iM, iPm, iPM, iMn, iMx] of U) {
  const P = 1 / tpi, unf = ser === "UNC" || ser === "UNF" || [4, 6, 8].includes(tpi) || (tpi === 12 && [1.125, 1.25, 1.375, 1.5].includes(D));
  const T = 0.0015 * Math.cbrt(D) + 0.0015 * Math.sqrt(unf ? D : 9 * P) + 0.015 * Math.pow(P, 2 / 3), A = 0.3 * T, d2 = D - 0.64951905 * P, tm = 0.06 * Math.pow(P, 2 / 3);
  const t = 0.00018; // the standard rounds each term, so limits can differ in the 4th decimal
  near(al, A, t, lab + " allowance"); near(eM, D - A, t, lab + " 2A major max"); near(em, D - A - tm, t, lab + " 2A major min");
  near(pM, d2 - A, t, lab + " 2A PD max"); near(pm, d2 - A - T, t, lab + " 2A PD min"); near(iPm, d2, t, lab + " 2B PD min"); near(iPM, d2 + 1.3 * T, t, lab + " 2B PD max");
  n++; if (!(iMn < iMx && iMx < iPm && iPm < iPM && iPM < iM)) bad.push(lab + " internal limits out of order");
}
for (const k in G) {
  const g = G[k], r = U.find((u) => u[0] === k), t = 0.00006, x = g.x;
  if (!r) { bad.push(k + " gauge without a part row"); continue; }
  [["goP", r[11], r[11] + x], ["ngP", r[12] - x, r[12]], ["goR", r[7] - x, r[7]], ["ngR", r[8], r[8] + x]].forEach(([f, a, b]) => { near(g[f][0], a, t, k + " " + f); near(g[f][1], b, t, k + " " + f); });
  near(g.setGo, r[7], t, k + " GO setting plug"); near(g.setLo, r[8], t, k + " LO setting plug");
}
if (U.length < 174 || Object.keys(G).length < 28) bad.push("rows missing: " + U.length + " threads, " + Object.keys(G).length + " gauges");
console.log(bad.length ? "FAILED " + bad.length + "\n" + bad.join("\n") : "OK " + n + " UN limits and gauge limits match the formulas (" + U.length + " threads, " + Object.keys(G).length + " gauges)");
process.exit(bad.length ? 1 : 0);
