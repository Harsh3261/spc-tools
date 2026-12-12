/* GD&T helper in the browser at phone width (v76). Run: NODE_PATH=<playwright-core dir> node tests/gdt.e2e.js
   Values typed by hand from the formulas (see tests/gdt.test.js); nothing from the app's own output. */
"use strict";
const { chromium } = require("playwright-core"), path = require("path");
let pass = 0, fail = 0;
const ok = (c, label, x) => { if (c) pass++; else { fail++; console.log("FAIL", label, x === undefined ? "" : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; pg.on("pageerror", (e) => errs.push(String(e)));
  await pg.goto("file://" + path.join(__dirname, "..", "index.html"));
  await pg.click("#clbtn-measure"); await pg.click("#toolPicker"); await pg.waitForTimeout(250); await pg.click("#tabbtn-gdt"); await pg.waitForTimeout(250);
  const out = () => pg.$eval("#gdOut", (e) => e.innerText);
  ok(await pg.inputValue("#gdMode") === "fcf" && (await out()).includes("What it means"), "opens on the frame reader");
  ok(await pg.$eval("#gdOut .gdframe svg", (s) => s.querySelectorAll("rect").length) === 5, "frame drawn: symbol, tolerance, 3 datums");
  ok(!(await out()).includes("Not a valid callout"), "default position Ø0.25 Ⓜ A B C is legal");

  /* switching to runout gives a legal runout frame; forcing Ⓜ is refused */
  await pg.selectOption("#gfCh", "crun"); await pg.waitForTimeout(80);
  ok(await pg.inputValue("#gfMod") === "" && await pg.inputValue("#gfDia") === "0" && await pg.inputValue("#gfD1") === "A" && await pg.inputValue("#gfD2") === "", "runout starts legal: no Ⓜ, no Ø, datum A");
  ok(!(await out()).includes("Not a valid callout"), "runout frame legal");
  await pg.selectOption("#gfMod", "M"); await pg.waitForTimeout(80);
  ok((await out()).includes("runout is always regardless of feature size"), "Ⓜ on runout refused", await out());
  await pg.selectOption("#gfCh", "flat"); await pg.waitForTimeout(80);
  ok(await pg.inputValue("#gfFeat") === "surf" && await pg.inputValue("#gfD1") === "" && !(await out()).includes("Not a valid callout"), "flatness starts as a surface with no datums");
  await pg.fill("#gfD1", "A"); await pg.waitForTimeout(80);
  ok((await out()).includes("takes no datum reference"), "datum on flatness refused");

  /* position -> pattern calculator with values carried across */
  await pg.selectOption("#gfCh", "pos"); await pg.waitForTimeout(80); await pg.fill("#gfTol", "0.10"); await pg.waitForTimeout(80);
  await pg.click('[data-gdgo="pat"]'); await pg.waitForTimeout(80);
  ok(await pg.inputValue("#gdMode") === "pat" && await pg.inputValue("#gpTol") === "0.10" && await pg.inputValue("#gpMod") === "M", "pattern opened with Ø0.10 Ⓜ carried");
  /* hole 3: Δ(0.09, 0.02), size 10.05 -> position Ø0.18439, allowed 0.10 + 0.05 = 0.15 -> out */
  let t = await out();
  ok(/3\s+0\.09\s+0\.02\s+10\.05\s+0\.05\s+0\.15\s+0\.18439\s+✗ reject/.test(t) && t.includes("2 of 4 holes out"), "holes 3 and 4 rejected without datum shift (0.184 > 0.15, 0.209 > 0.20)", t);
  await pg.selectOption("#gpDFeat", "hole"); await pg.fill("#gpMMB", "20.00"); await pg.fill("#gpDAct", "20.10"); await pg.waitForTimeout(80);
  t = await out();
  ok(t.includes("All 4 within position") && t.includes("Datum shift available Ø0.1") && t.includes("passes only with the shift"), "datum shift Ø0.10 moves the pattern so all pass", t);
  await pg.fill("#gpDAct", "19.95"); await pg.waitForTimeout(80);
  ok((await out()).includes("beyond its MMB"), "datum hole below its MMB: no shift, flagged");

  /* readings: circular runout 0.031 − 0.004 = 0.027 */
  await pg.selectOption("#gdMode", "rd"); await pg.waitForTimeout(80);
  ok(/Circular runout \(FIM\)\s+0\.027 ✓ accept/.test(await out()), "runout FIM 0.027 accepted at 0.05");
  await pg.fill("#grTol", "0.02"); await pg.waitForTimeout(80);
  ok(/0\.027 ✗ reject/.test(await out()), "rejected at 0.02");

  /* profile Ⓤ: 0.4 total, Ⓤ0.1 -> +0.1 to −0.3; point +0.18 out */
  await pg.selectOption("#gdMode", "prof"); await pg.fill("#gqU", "0.1"); await pg.waitForTimeout(80);
  t = await out(); ok(t.includes("+0.1 (outside) to -0.3 (inside)") && t.includes("2 point(s) outside"), "Ⓤ0.1 zone and the points outside it (0.18, 0.11)", t);

  /* wall: hole Ø10–10.15 Ⓜ Ø0.2, basic 12 -> 6.75 */
  await pg.selectOption("#gdMode", "wall"); await pg.waitForTimeout(80);
  ok(/Minimum wall\s+6\.75/.test(await out()) && await pg.isHidden("#gwH2"), "wall to edge 6.75");
  await pg.selectOption("#gwCase", "holes"); await pg.fill("#gwBasic", "20"); await pg.waitForTimeout(80);
  /* hole 2 Ø8–8.10 Ⓜ Ø0.15 -> RC 8.10 + 0.15 + 0.10 = 8.35 ; 20 − 5.25 − 4.175 = 10.575 */
  ok(/Minimum wall\s+10\.575/.test(await out()), "wall between holes 10.575", await out());

  /* orientation: pin 24.90–25.00 Ⓜ 0.05, actual 24.96 -> bonus 0.04, allowed 0.09; error 0.07 accept */
  await pg.selectOption("#gdMode", "ori"); await pg.waitForTimeout(80);
  t = await out(); ok(t.includes("25.05 (functional gauge size)") && t.includes("0.04 / 0.09") && /measured\s+0\.07 ✓ accept/.test(t), "orientation with bonus", t);

  ok(!errs.length, "no page errors", errs);
  await b.close();
  console.log(fail ? `gdt.e2e: ${fail} FAILED, ${pass} passed` : `OK gdt.e2e: ${pass} checks passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL", e.message); process.exit(1); });
