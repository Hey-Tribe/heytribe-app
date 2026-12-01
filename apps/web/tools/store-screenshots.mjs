// Store screenshots from the sample family, no frame: apps/mobile/store/screenshots/{ios,android}/{en,es}/NN-name.png
// iPhone 6.9" = 1320 x 2868 (440 x 956 at 3x). Google Play phone = 1080 x 2160 (360 x 720 at 3x, 2:1).
// Run: npm run build && npm start, then node tools/store-screenshots.mjs
// Spanish shots swap the sample family's own words (events, chores, lists...) using tools/sample-es.json.
import { siteFile } from "./site-file.mjs";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const repo = path.resolve(root, "../..");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const server = http.createServer((req, res) => {
  // the app is a Next.js page now: pass requests to the running server (SITE_URL, default npm start on port 3000)
  const SITE = process.env.SITE_URL || "http://localhost:3000";
  return fetch(SITE + req.url).then(async r => { res.writeHead(r.status, { "content-type": r.headers.get("content-type") || "application/octet-stream" }); res.end(Buffer.from(await r.arrayBuffer())); }).catch(() => { res.writeHead(502); res.end(); });
}).listen(0);
const base = `http://localhost:${server.address().port}`;
const SHOTS = [["01-today", "today"], ["02-calendar", "calendar"], ["03-chores", "chores"], ["04-lists", "lists"], ["05-dinner", "menu"], ["06-kid-view", "family", async p => { const b = await p.$('[data-act="kid-go"]'); if (b) { await b.click(); await p.waitForTimeout(800); } }]];
const ES = JSON.parse(fs.readFileSync(path.join(root, "tools/sample-es.json"), "utf8"));
const toEs = v => typeof v === "string" ? (ES[v] ?? v) : Array.isArray(v) ? v.map(toEs) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toEs(x)])) : v;
const SIZES = { ios: { width: 440, height: 956 }, android: { width: 360, height: 720 } };
const browser = await chromium.launch();
for (const [store, vp] of Object.entries(SIZES)) for (const lang of ["en", "es"]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await ctx.route(/googletagmanager|google-analytics/, r => r.abort());
  if (lang === "es") await ctx.route(/\/rest\/v1\/(docs|tribes)/, async r => {
    const res = await r.fetch(); let body = await res.text();
    try { body = JSON.stringify(toEs(JSON.parse(body))); } catch (e) {}
    await r.fulfill({ response: res, body });
  });
  const page = await ctx.newPage();
  await page.goto(`${base}/app/?lang=${lang}`); await page.waitForTimeout(1200);
  await page.click('[data-act="try-sample"]'); await page.waitForTimeout(3000);
  await page.addStyleTag({ content: ".samplebar{display:none!important}" });
  const out = path.join(repo, "apps/mobile/store/screenshots", store, lang); fs.mkdirSync(out, { recursive: true });
  for (const [name, view, step] of SHOTS) {
    await page.evaluate(v => { location.hash = "#" + v; }, view); await page.waitForTimeout(1300);
    if (step) await step(page);
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, name + ".png") });
    if (name === "06-kid-view") { const x = await page.$('[data-act="kid-exit"]'); if (x) await x.click(); }
    console.log(store, lang, name);
  }
  await ctx.close();
}
await browser.close(); server.close();
