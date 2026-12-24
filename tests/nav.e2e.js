/* Getting around: home, the dial, the side list, Back, links, and nothing loaded from other sites. ENGINE=webkit runs it in Safari's engine. */
"use strict";
const pw = require("playwright"), path = require("path"), ENG = process.env.ENGINE === "webkit" ? "webkit" : "chromium";
let n = 0, fail = 0; const ok = (c, m, x) => { n++; if (!c) { fail++; console.log("FAIL", m, x === undefined ? "" : JSON.stringify(x)); } };
(async () => {
  const b = await pw[ENG].launch(ENG === "webkit" ? {} : { executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const U = process.env.URL || "file://" + path.join(__dirname, "..", "index.html"), out = [], errs = [];
  const page = async (w, h) => { const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); p.on("pageerror", (e) => errs.push(String(e))); p.on("request", (r) => { if (/^https?:/.test(r.url()) && !/localhost|127\.0\.0\.1/.test(r.url())) out.push(r.url()); }); await p.goto(U); await p.waitForTimeout(400); return p; };
  const cur = (p) => p.evaluate(() => [...document.querySelectorAll("section.tool")].filter((s) => s.offsetParent).map((s) => s.id.slice(5)).join());
  let p = await page(390, 844);
  ok(await p.isVisible("#home h1") && (await cur(p)) === "", "opens on the home page");
  const ids = await p.$$eval("#homeAll [data-open]", (a) => a.map((x) => x.dataset.open)), secs = await p.$$eval("section.tool", (a) => a.map((s) => s.id.slice(5)));
  ok(ids.length === secs.length && secs.every((s) => ids.includes(s)), "home lists every tool", [ids.length, secs.length]);
  ok((await p.$$eval("#homeAll [data-open]", (a) => Math.min(...a.map((x) => x.getBoundingClientRect().height)))) >= 44, "home buttons are big enough to tap");
  for (const i of ids) { await p.click(".dial [data-go=home]"); await p.click(`#homeAll [data-open="${i}"]`); await p.waitForTimeout(200); const r = await p.evaluate(() => [scrollY, document.documentElement.scrollWidth, location.hash, document.getElementById("dialName").textContent]); if ((await cur(p)) !== i || r[0] !== 0 || r[1] > 391 || r[2] !== "#tool=" + i) ok(false, "home opens " + i, [await cur(p), r]); } ok(true, "all opened from home");
  /* the dial: finger down, slide, let go */
  const slide = (k) => p.evaluate(async (k) => { const s = document.getElementById("dialS"), T = (t) => s.dispatchEvent(new Event(t, { bubbles: true })); T("touchstart"); s.scrollLeft = k * 24; await new Promise((r) => setTimeout(r, 120)); const on = document.getElementById("dial").classList.contains("on"), read = document.querySelector("#dialRead b").textContent, before = location.hash; T("touchend"); await new Promise((r) => setTimeout(r, 480)); return [on, read, before]; }, k);
  await p.click(".dial [data-go=home]"); await p.click('#homeAll [data-open="spc"]');
  for (let k = 0; k < ids.length; k++) { const was = await cur(p), r = await slide(k); if ((await cur(p)) !== ids[k] || (was !== ids[k] && !r[0]) || !/#tool=/.test(r[2])) ok(false, "dial opens " + ids[k], [await cur(p), was, r]); } ok(true, "all opened from the dial");
  await p.focus("#dialS"); await p.keyboard.press("ArrowLeft"); await p.keyboard.press("Enter"); await p.waitForTimeout(200); ok((await cur(p)) === ids[ids.length - 2], "dial works from the keyboard", await cur(p));
  /* what was typed stays, and Back works */
  await slide(ids.indexOf("cyl")); await p.fill("#tool-cyl input[type=number]:visible, #tool-cyl input[type=text]:visible", "3.25"); await slide(ids.indexOf("fits")); await p.goBack(); await p.waitForTimeout(400);
  ok((await cur(p)) === "cyl" && (await p.inputValue("#tool-cyl input[type=number]:visible, #tool-cyl input[type=text]:visible")) === "3.25", "Back returns to the last tool with its numbers", await cur(p));
  await p.click(".dial [data-go=find]"); ok((await p.evaluate(() => document.activeElement.id)) === "toolQ", "Find puts you in the search box"); ok(/Used last/.test(await p.textContent("#homeRecent")), "tools used last are on top");
  await p.fill("#toolQ", "M10"); await p.waitForTimeout(150); await p.click("#toolHits button"); await p.waitForTimeout(250); ok((await cur(p)) !== "", "a search result opens its tool");
  { const q = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); q.on("pageerror", (e) => errs.push(String(e))); q.on("crash", () => console.log("CRASH in the link check"));
    await q.goto(U + "#tool=torque"); await q.waitForTimeout(400); ok((await cur(q)) === "torque", "a link straight to a tool");
    for (let k = 0; k < 4; k++) { for (const i of ids.slice(k * 7, k * 7 + 7)) { await q.evaluate((i) => openTool(i), i); await q.waitForTimeout(120); } await q.reload(); await q.waitForTimeout(300); ok((await cur(q)) === ids[k * 7 + 6], "reload stays on the tool, round " + (k + 1), await cur(q)); } }
  /* slanted chart names stay inside the picture */
  const cut = await p.evaluate(() => { const bad = []; [2, 4, 7, 11, 16, 30].forEach((k) => { const rows = Array.from({ length: k }, (_, i) => ({ label: (i ? "Reason number " : "Out of tolerance ") + i, vals: [100 - i], total: 100 - i, segs: [100 - i] })), d = document.createElement("div"); d.className = "chartbox qcchart"; d.style.width = "340px"; document.querySelector("section.tool.active").appendChild(d);
    [wbComboSVG(rows, [{ name: "x", show: "bar", axis: "L" }], null), wbStackSVG({ rows: rows, segs: ["a"] })].forEach((h, j) => { d.innerHTML = h; const s = d.firstChild, L = s.getBoundingClientRect().left; s.querySelectorAll(".qc-plab").forEach((t) => { const b = t.getBBox(), m = t.getScreenCTM(), x = m.a * b.x + m.c * (b.y + b.height * 0.7) + m.e; if (x < L) bad.push([k, j, t.textContent, x - L]); }); }); d.remove(); }); return bad; });
  ok(!cut.length, "chart names are not cut off", cut);
  /* wide screen */
  p = await page(1280, 900); await p.click('#homeAll [data-open="threads"]'); await p.waitForTimeout(200); ok(await p.isVisible("#side") && !(await p.isVisible("#dial")), "side list on a wide screen");
  for (const i of ids) { await p.click(`#side [data-open="${i}"]`); await p.waitForTimeout(190); if ((await cur(p)) !== i || (await p.getAttribute(`#side [data-open="${i}"]`, "aria-current")) !== "page") ok(false, "side list opens " + i, await cur(p)); } ok(true, "all opened from the side list");
  await p.keyboard.press("Control+k"); ok((await p.evaluate(() => document.activeElement.id)) === "toolQ", "Ctrl K");
  ok(!out.length, "nothing is loaded from another site", out.slice(0, 4)); ok(await p.evaluate(async () => { await document.fonts.ready; return ["600 20px Saira", "400 16px 'IBM Plex Sans'", "400 16px 'IBM Plex Mono'"].every((f) => document.fonts.check(f)); }), "the fonts are there");
  ok(!errs.length, "page errors", errs); console.log(ENG + ": " + (fail ? fail + " of " + n + " FAILED" : "OK " + n + " navigation checks passed")); await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAILED", e); process.exit(1); });
