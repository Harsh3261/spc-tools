/* A green verdict must mean everything was checked, an edited input must mark the result as old, and every tool must
   open and fit a phone. Runs in Safari's engine too: ENGINE=webkit node tests/verdict.e2e.js (default Chrome).
   Limits used here: 25 readings minimum and Cpk 1.33 are the app's own stated rules, not standard data. */
"use strict";
const pw = require("playwright"), path = require("path");
const ENG = process.env.ENGINE === "webkit" ? "webkit" : "chromium";
(async () => {
  const b = await pw[ENG].launch(ENG === "webkit" ? {} : { executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; let n = 0, fail = 0;
  const chk = (c, m) => { n++; if (!c) { fail++; console.log("FAIL", m); } };
  p.on("pageerror", (e) => errs.push(String(e))); p.on("dialog", (d) => d.dismiss());
  await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await p.goto(process.env.URL || "file://" + path.join(__dirname, "..", "index.html")); await p.waitForTimeout(500);
  const tab = async (t) => { await p.evaluate((t) => document.querySelector('nav.tabs button[data-tab="' + t + '"]').click(), t); await p.waitForTimeout(80); };
  const set = (id, v) => p.$eval("#" + id, (e, v) => { e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }, v);
  const stale = (box) => p.$eval("#" + box, (x) => x.classList.contains("stale") && !x.previousElementSibling.classList.contains("hidden"));

  // every tool opens and is no wider than the phone
  const tabs = await p.$$eval("nav.tabs button[data-tab]", (x) => x.map((e) => e.dataset.tab));
  chk(tabs.length >= 27, "expected at least 27 tools, found " + tabs.length);
  for (const t of tabs) {
    await tab(t);
    const r = await p.evaluate((t) => ({ on: !!document.getElementById("tool-" + t).offsetParent, w: document.documentElement.scrollWidth }), t);
    chk(r.on, t + " did not open"); chk(r.w <= 391, t + " is " + r.w + " px wide on a 390 px phone: " + (r.w <= 391 ? "" : await p.evaluate((t) => [...document.querySelectorAll("#tool-" + t + " *")].filter((e) => {
      if (!e.offsetParent || e.getBoundingClientRect().right <= 391) return false;
      for (let c = e.parentElement; c && c !== document.body; c = c.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(c).overflowX)) return false;
      return true;
    }).slice(0, 8).map((e) => e.tagName + (e.id ? "#" + e.id : "") + " to " + Math.round(e.getBoundingClientRect().right) + " (" + getComputedStyle(e).fontFamily.slice(0, 30) + ") " + e.textContent.trim().slice(0, 40)).join(" | "), t)));
  }

  // SPC: green only when stable, capable and at least 25 readings
  await tab("spc");
  const good = "10 10.03 9.98 10.01 10.04 9.97 10.02 9.98 10 10.03 9.99 9.96 10.03 9.97 10 10.02 9.98 10.01 9.95 10 10.02 9.98 10.05 9.99 10 ";
  const spc = async (d) => { await p.fill("#spcData", d); await p.fill("#spcLSL", "5"); await p.fill("#spcUSL", "15"); await p.click("#spcAnalyse"); await p.waitForTimeout(120); return p.$eval("#spcResults .verdict", (e) => e.className + ": " + e.textContent); };
  let v = await spc(good + "10.02"); chk(/good/.test(v), "26 stable readings: " + v);
  v = await spc("10 10.1"); chk(/warn/.test(v) && /Too few/.test(v), "2 readings: " + v);
  v = await spc(good + "11"); chk(/warn/.test(v) && /Not stable/.test(v), "outlier: " + v);

  // an edited input marks the result as old; calculating again clears it
  chk(!(await stale("spcResults")), "fresh result marked old"); await p.fill("#spcUSL", "14");
  chk(await stale("spcResults"), "SPC result not marked old after an edit"); await p.click("#spcAnalyse"); await p.waitForTimeout(120);
  chk(!(await stale("spcResults")), "SPC old mark not cleared");
  await tab("tp");
  for (const id of await p.$$eval("#tool-tp input[type=number]", (x) => x.filter((e) => e.offsetParent).map((e) => e.id))) await p.fill("#" + id, id === "tpTol" ? "0.02" : /D?[xy]$/i.test(id) ? "0.003" : "0");
  await p.click("#tpGo"); await p.waitForTimeout(120); const tp1 = await p.$eval("#tpVerdict", (e) => e.textContent);
  await p.fill("#tpTol", "0.001"); chk(await stale("tpResults"), "true position not marked old: " + tp1);
  await p.click("#tpGo"); await p.waitForTimeout(120); const tp2 = await p.$eval("#tpVerdict", (e) => e.textContent);
  chk(/pass|within|in tol/i.test(tp1) && tp1 !== tp2 && !(await stale("tpResults")), "true position recalculation: " + tp1 + " → " + tp2);

  // stack-up: a blank tolerance is refused, never read as 0
  await tab("stack"); await p.click("#suExample"); await p.waitForTimeout(150);
  await p.evaluate(() => { document.querySelectorAll(".surow input[type=number]")[1].value = ""; }); await p.click("#suGo");
  chk(/needs both a nominal and a tolerance/.test(await p.$eval("#suMsg", (e) => e.textContent)), "blank tolerance accepted");

  // weld: ACCEPT only when every check was entered
  await tab("weld"); const wv = () => p.$eval("#wiOut .verdict", (e) => e.className + ": " + e.textContent);
  await set("wiCrack", "no"); v = await wv(); chk(/warn/.test(v) && !/^\S* ?good/.test(v), "weld with one check: " + v);
  for (const [k, x] of [["wiFusion", "ok"], ["wiCrater", "filled"], ["wiL", "1/4"], ["wiLm", "1/4"], ["wiT", "1/2"], ["wiU", "0"], ["wiP1", "0"]]) await set(k, x);
  v = await wv(); chk(/good/.test(v) && /ACCEPT/.test(v), "weld with all checks: " + v);

  // general tolerances: the edition stands beside the answer. ISO 2768-1:1989 Table 1, m, over 30 to 120: ±0.3
  await tab("gentol"); await p.$eval("#tool-gentol input[type=number], #tool-gentol input[type=text]", (e) => { e.value = "50"; e.dispatchEvent(new Event("input", { bubbles: true })); }); await p.waitForTimeout(80);
  v = await p.$eval("#gtOut", (e) => e.innerText); chk(/0\.3\b/.test(v) && /1989 edition/.test(v) && /hole position/.test(v), "gentol: " + v.slice(0, 200));

  // a GO plug over the 1983 limit may be a good ASME B1.2-2025 plug, so the check has to say so. 1/2-13 UNC-2B: 0.4504 in
  await tab("mgauge"); await p.evaluate(() => { location.hash = "#tool=mgauge&sys=un&cls=2&size=" + encodeURIComponent("1/2-13 UNC"); }); await p.waitForTimeout(400);
  await p.evaluate(() => { const c = document.getElementById("mgCg"); c.value = "goP"; c.dispatchEvent(new Event("change", { bubbles: true })); });
  const wire = 0.0444; await set("mgCw", String(wire)); await set("mgCm", (0.4504 + 3 * wire - 0.866025 / 13).toFixed(5));
  v = await p.$eval("#mgCout", (e) => e.innerText); chk(/OUTSIDE/.test(v) && /B1\.2-2025/.test(v), "GO plug over: " + v.slice(-300));
  await set("mgCm", (0.4502 + 3 * wire - 0.866025 / 13).toFixed(5)); v = await p.$eval("#mgCout", (e) => e.innerText); chk(/within/.test(v) && !/B1\.2-2025/.test(v), "GO plug inside: " + v.slice(-300));

  // metric masters: setting plugs carry major and minor limits, no placeholders left. M8x1.25-6g, ISO 1502 Table 10
  await p.evaluate(() => { location.hash = "#tool=mgauge&sys=metric&d=8&p=1.25&ext=6g"; }); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('#mgSysSeg button[data-sys]:not([data-sys="un"])').click(); }); await set("mgD", "8"); await set("mgP", "1.25"); await set("mgSide", "mst");
  v = await p.$eval("#mgOut", (e) => e.innerText); chk(/full form ±13′, truncated ±16′/.test(v) && !/±4 µm/.test(v), "metric flank angles"); chk(/6\.4214/.test(v) && /truncated part/i.test(v) && !/not included ᵈ|nominal ᵇ|NaN|undefined/.test(v), "metric masters: " + v.slice(0, 300));
  await p.waitForTimeout(100); v = await p.evaluate(() => document.documentElement.scrollWidth); chk(v <= 391, "metric masters are " + v + " px wide");

  // JIC -6 comes from another maker family and must say so
  await tab("torque"); await set("tqConn", "jic"); await set("tqSize", "-6"); v = await p.$eval("#tqOut", (e) => e.innerText);
  chk(/18 to 20/.test(v) && /different source/.test(v) && !/null|undefined|NaN/.test(v), "JIC -6: " + v.slice(0, 300));
  await set("tqMat", "brass"); v = await p.$eval("#tqOut", (e) => e.innerText); chk(/steel value only/.test(v) && !/null|undefined|NaN/.test(v), "JIC -6 brass: " + v.slice(0, 300)); await set("tqMat", "steel");

  chk(errs.length === 0, "page errors: " + errs.join(" | "));
  console.log(ENG + ": " + (fail ? fail + " of " + n + " FAILED" : "OK " + n + " verdict and phone checks passed"));
  await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAILED", e); process.exit(1); });
