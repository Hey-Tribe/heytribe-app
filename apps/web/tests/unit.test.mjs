// Unit and contract tests for the server code. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://db.test";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";

// a fake response object like Vercel's
const resMock = () => { const r = { code: 0, body: null, headers: {} }; r.status = c => { r.code = c; return r; }; r.json = b => { r.body = b; return r; }; r.send = b => { r.body = b; return r; }; r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; }; return r; };
const withFetch = async (impl, fn) => { const old = globalThis.fetch; globalThis.fetch = impl; try { return await fn(); } finally { globalThis.fetch = old; } };

/* ---------- reminders: what fires when ---------- */
const { dueFor } = await import("../src/pages/api/reminders.js");
const sub = { id: "s1", member: "m1", prefs: {} };
const members = [{ col: "members", id: "m1", data: { name: "Leo" } }];
test("a plan reminds 30 minutes before it starts", () => {
  const docs = [...members, { col: "events", id: "e1", data: { title: "Dentist", date: "2026-10-26", start: 600, member: "m1" } }];
  assert.equal(dueFor(sub, docs, { day: "2026-10-26", min: 570 }).length, 1);
  assert.equal(dueFor(sub, docs, { day: "2026-10-26", min: 560 }).length, 0, "too early");
  assert.equal(dueFor(sub, docs, { day: "2026-10-27", min: 570 }).length, 0, "other day");
});
test("weekly plans repeat on the same weekday only", () => {
  const docs = [...members, { col: "events", id: "e2", data: { title: "Soccer", date: "2026-10-05", start: 1020, member: "all", repeat: "weekly" } }];
  assert.equal(dueFor(sub, docs, { day: "2026-10-26", min: 990 }).length, 1, "Monday 3 weeks later");
  assert.equal(dueFor(sub, docs, { day: "2026-10-27", min: 990 }).length, 0, "Tuesday");
});
test("skipped dates and switched-off reminder types don't fire", () => {
  const docs = [...members, { col: "events", id: "e3", data: { title: "Swim", date: "2026-10-05", start: 600, member: "all", repeat: "weekly", skip: { "2026-10-26": true } } }];
  assert.equal(dueFor(sub, docs, { day: "2026-10-26", min: 570 }).length, 0);
  const docs2 = [...members, { col: "events", id: "e4", data: { title: "Swim", date: "2026-10-26", start: 600, member: "all" } }];
  assert.equal(dueFor({ ...sub, prefs: { plans: false } }, docs2, { day: "2026-10-26", min: 570 }).length, 0);
});
test("medicine fires at dose time unless already given", () => {
  const med = { col: "meds", id: "d1", data: { name: "Amoxicillin", member: "m1", times: ["08:00"] } };
  assert.equal(dueFor(sub, [...members, med], { day: "2026-10-26", min: 480 }).length, 1);
  const given = { ...med, data: { ...med.data, log: { "2026-10-26": { "08:00": "m2" } } } };
  assert.equal(dueFor(sub, [...members, given], { day: "2026-10-26", min: 480 }).length, 0);
});
test("bills remind 3 days before and on the due day, not when paid", () => {
  const bill = { col: "home", id: "b1", data: { kind: "bill", name: "Electric", dueDay: 29, amount: 142 } };
  assert.equal(dueFor(sub, [bill], { day: "2026-10-26", min: 540 }).length, 1, "3 days before");
  assert.equal(dueFor(sub, [bill], { day: "2026-10-29", min: 540 }).length, 1, "due day");
  const paid = { ...bill, data: { ...bill.data, paid: { "2026-10": true } } };
  assert.equal(dueFor(sub, [paid], { day: "2026-10-29", min: 540 }).length, 0);
});
test("each reminder has a stable key so it is sent once", () => {
  const docs = [...members, { col: "events", id: "e1", data: { title: "Dentist", date: "2026-10-26", start: 600, member: "m1" } }];
  const a = dueFor(sub, docs, { day: "2026-10-26", min: 570 })[0].key, b = dueFor(sub, docs, { day: "2026-10-26", min: 575 })[0].key;
  assert.equal(a, b);
});

/* ---------- Apple signed purchases ---------- */
const { verifyJws, txStatus } = await import("../src/lib/api/_apple.js");
function fakeChain() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "ht-jws-")), sh = (...a) => execFileSync("openssl", a, { cwd: d, stdio: "pipe" });
  sh("ecparam", "-name", "prime256v1", "-genkey", "-noout", "-out", "root.key");
  sh("req", "-x509", "-new", "-key", "root.key", "-subj", "/CN=Test Root", "-days", "2", "-out", "root.pem", "-addext", "basicConstraints=critical,CA:TRUE", "-addext", "keyUsage=critical,keyCertSign");
  for (const [n, issuer, ext] of [["mid", "root", "basicConstraints=critical,CA:TRUE\nkeyUsage=critical,keyCertSign\n1.2.840.113635.100.6.2.1=ASN1:NULL\n"], ["leaf", "mid", "1.2.840.113635.100.6.11.1=ASN1:NULL\n"]]) {
    sh("ecparam", "-name", "prime256v1", "-genkey", "-noout", "-out", n + ".key");
    sh("req", "-new", "-key", n + ".key", "-subj", "/CN=" + n, "-out", n + ".csr");
    fs.writeFileSync(path.join(d, n + ".ext"), ext);
    sh("x509", "-req", "-in", n + ".csr", "-CA", issuer + ".pem", "-CAkey", issuer + ".key", "-CAcreateserial", "-days", "2", "-extfile", n + ".ext", "-out", n + ".pem");
  }
  const der = f => fs.readFileSync(path.join(d, f), "utf8").replace(/-----[^-]+-----|\s/g, "");
  const u = b => Buffer.from(b).toString("base64url");
  const sign = (payload, key = "leaf.key", chain = [der("leaf.pem"), der("mid.pem"), der("root.pem")]) => {
    const h = u(JSON.stringify({ alg: "ES256", x5c: chain })), p = u(JSON.stringify(payload));
    return h + "." + p + "." + u(crypto.sign("sha256", Buffer.from(h + "." + p), { key: fs.readFileSync(path.join(d, key)), dsaEncoding: "ieee-p1363" }));
  };
  return { root: der("root.pem"), sign, der };
}
const C = fakeChain();
const tx = { bundleId: "app.heytribe.ios", productId: "app.heytribe.premium.monthly", originalTransactionId: "1000", expiresDate: Date.now() + 864e5 };
test("a correctly signed App Store transaction is accepted", () => { assert.equal(verifyJws(C.sign(tx), C.root).originalTransactionId, "1000"); });
test("anything not chained to the real Apple root is rejected", () => { assert.throws(() => verifyJws(C.sign(tx)), /untrusted root/); });
test("a changed payload is rejected", () => {
  const p = C.sign(tx).split("."); p[1] = Buffer.from(JSON.stringify({ ...tx, expiresDate: 9e15 })).toString("base64url");
  assert.throws(() => verifyJws(p.join("."), C.root), /bad signature/);
});
test("a chain without Apple's marker extensions is rejected", () => {
  assert.throws(() => verifyJws(C.sign(tx, "leaf.key", [C.der("leaf.pem"), C.der("leaf.pem"), C.der("root.pem")]), C.root));
});
test("refunded or expired purchases don't give Premium", () => {
  assert.equal(txStatus(tx), "active");
  assert.equal(txStatus({ ...tx, revocationDate: Date.now() }), "canceled");
  assert.equal(txStatus({ ...tx, expiresDate: Date.now() - 1 }), "canceled");
});

/* ---------- API contracts ---------- */
test("Hey Tribe AI needs a login and a family, and respects the free limit", async () => {
  process.env.ANTHROPIC_API_KEY = "x";
  const { default: h } = await import("../src/pages/api/heytribe.js");
  let r = resMock(); await h({ method: "POST", headers: {}, body: { text: "hi" } }, r); assert.equal(r.code, 401);
  await withFetch(async url => String(url).includes("/auth/v1/user") ? new Response(JSON.stringify({ id: "u" }), { status: 200 }) : new Response("false", { status: 200 }), async () => {
    r = resMock(); await h({ method: "POST", headers: { authorization: "Bearer t" }, body: { text: "hi", ctx: {} } }, r); assert.equal(r.code, 400, "no family");
    r = resMock(); await h({ method: "POST", headers: { authorization: "Bearer t" }, body: { text: "hi", ctx: { code: "ABC123" } } }, r); assert.equal(r.code, 402, "over the limit");
  });
  delete process.env.ANTHROPIC_API_KEY;
});
test("billing reports whether checkout and the yearly plan are on", async () => {
  const { default: h } = await import("../src/pages/api/billing.js");
  let r = resMock(); await h({ method: "GET", headers: {} }, r); assert.deepEqual(r.body, { enabled: false, yearly: false, mode: null });
  Object.assign(process.env, { STRIPE_SECRET_KEY: "sk", STRIPE_PRICE_ID: "p", STRIPE_PRICE_ID_YEARLY: "py" });
  r = resMock(); await h({ method: "GET", headers: {} }, r); assert.deepEqual(r.body, { enabled: true, yearly: true, mode: null });
  r = resMock(); await h({ method: "POST", headers: {}, body: { action: "checkout", code: "ABC123" } }, r); assert.equal(r.code, 400, "no login");
  for (const k of ["STRIPE_SECRET_KEY", "STRIPE_PRICE_ID", "STRIPE_PRICE_ID_YEARLY"]) delete process.env[k];
});
test("Apple purchase check rejects bad input before touching the database", async () => {
  process.env.BILLING_SYNC_SECRET = "s";
  const { default: h } = await import("../src/pages/api/apple-verify.js");
  let calls = 0;
  await withFetch(async () => { calls++; return new Response("{}", { status: 200 }); }, async () => {
    let r = resMock(); await h({ method: "POST", headers: {}, body: { jws: "a.b.c", code: "ABC123" } }, r); assert.equal(r.code, 400);
    r = resMock(); await h({ method: "POST", headers: { authorization: "Bearer t" }, body: { jws: "a.b.c", code: "ABC123" } }, r); assert.equal(r.code, 400);
  });
  assert.equal(calls, 0);
  delete process.env.BILLING_SYNC_SECRET;
});
test("Stripe webhook refuses unsigned events", async () => {
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_test"; process.env.BILLING_SYNC_SECRET = "s";
  const { POST } = await import("../src/lib/api/stripe-webhook.js");
  const body = JSON.stringify({ id: "evt_test", type: "checkout.session.completed", data: { object: { mode: "subscription", client_reference_id: "ABC123" } } });
  let r = await POST(new Request("https://x/api/stripe-webhook", { method: "POST", body, headers: { "stripe-signature": "t=1,v1=bad" } }));
  assert.equal(r.status, 400);
  const t = Math.floor(Date.now() / 1000), sig = crypto.createHmac("sha256", "whsec_test").update(`${t}.${body}`).digest("hex");
  let synced = null;
  await withFetch(async (url, o) => { synced = JSON.parse(o.body); return new Response("true", { status: 200 }); }, async () => {
    r = await POST(new Request("https://x/api/stripe-webhook", { method: "POST", body, headers: { "stripe-signature": `t=${t},v1=${sig}` } }));
  });
  assert.equal(r.status, 200); assert.equal(synced.p_code, "ABC123"); assert.equal(synced.p_status, "active");
  const old = t - 600, sig2 = crypto.createHmac("sha256", "whsec_test").update(`${old}.${body}`).digest("hex");
  r = await POST(new Request("https://x/api/stripe-webhook", { method: "POST", body, headers: { "stripe-signature": `t=${old},v1=${sig2}` } }));
  assert.equal(r.status, 400, "replayed old event");
});
test("calendar feed builds a valid iCalendar file", async () => {
  const { default: h } = await import("../src/pages/api/calendar.js");
  const feed = { tribe: "Rivera", members: [{ id: "m1", name: "Leo" }], events: [{ id: "e1", title: "Soccer, practice", date: "2026-10-26", start: 1020, end: 1080, member: "m1", repeat: "weekly" }], countdowns: [], trips: [] };
  const r = resMock();
  await withFetch(async () => new Response(JSON.stringify(feed), { status: 200 }), () => h({ query: { t: "abc" }, headers: {} }, r));
  const ics = String(r.body);
  assert.match(ics, /^BEGIN:VCALENDAR/); assert.match(ics, /RRULE:FREQ=WEEKLY/); assert.match(ics, /Soccer\\, practice/); assert.match(ics, /END:VCALENDAR\s*$/);
});
test("health check reports database status without leaking values", async () => {
  process.env.RESEND_API_KEY = "re_secret_value";
  const { default: h } = await import("../src/pages/api/health.js");
  const r = resMock();
  await withFetch(async () => new Response("[]", { status: 200 }), () => h({}, r));
  assert.equal(r.code, 200); assert.equal(r.body.configured.email, true);
  assert.ok(!JSON.stringify(r.body).includes("re_secret_value"));
  delete process.env.RESEND_API_KEY;
});

/* ---------- Android push ---------- */
test("Android reminders go to Firebase with the right token and mark dead tokens", async () => {
  const { privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  process.env.FCM_SERVICE_ACCOUNT = JSON.stringify({ project_id: "heytribe-test", client_email: "push@heytribe-test.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }), token_uri: "https://oauth2.googleapis.com/token" });
  const { fcmSend } = await import("../src/lib/api/_fcm.js");
  const sent = [];
  let r = await withFetch(async (url, o) => {
    if (String(url).includes("oauth2")) return new Response(JSON.stringify({ access_token: "at", expires_in: 3600 }), { status: 200 });
    sent.push({ url: String(url), body: JSON.parse(o.body), auth: o.headers.authorization });
    return new Response("{}", { status: 200 });
  }, () => fcmSend({ token: "tok123", title: "Dentist at 10am", body: "Leo", url: "/app/#calendar", tag: "k1" }));
  assert.equal(r.ok, true);
  assert.match(sent[0].url, /projects\/heytribe-test\/messages:send$/);
  assert.equal(sent[0].auth, "Bearer at");
  assert.equal(sent[0].body.message.token, "tok123");
  assert.equal(sent[0].body.message.android.notification.channel_id, "reminders");
  r = await withFetch(async (url) => String(url).includes("oauth2") ? new Response(JSON.stringify({ access_token: "at" }), { status: 200 }) : new Response(JSON.stringify({ error: { status: "NOT_FOUND", details: [{ errorCode: "UNREGISTERED" }] } }), { status: 404 }),
    () => fcmSend({ token: "old", title: "t", body: "b" }));
  assert.deepEqual(r, { ok: false, dead: true });
  delete process.env.FCM_SERVICE_ACCOUNT;
});

/* ---------- uptime alerts: only email for a real, fresh outage ---------- */
const { default: uptimeAlert } = await import("../src/pages/api/uptime-alert.js");
test("uptime alert ignores calls without a fresh outage issue", async () => {
  process.env.RESEND_API_KEY = "re_test";
  const sentMail = [];
  const old = new Date(Date.now() - 3600e3).toISOString();
  await withFetch(async (url, opt) => {
    url = String(url);
    if (url.includes("api.github.com")) return new Response(JSON.stringify([{ number: 1, state: "open", created_at: old, html_url: "x" }]), { status: 200 });
    if (url.includes("resend.com")) { sentMail.push(opt); return new Response("{}", { status: 200 }); }
    return new Response("down", { status: 500 });
  }, async () => {
    const r = resMock(); await uptimeAlert({ method: "POST", body: { state: "down" } }, r);
    assert.equal(r.body.emailed, false); assert.equal(sentMail.length, 0);
  });
  delete process.env.RESEND_API_KEY;
});
test("uptime alert emails when a fresh outage is confirmed from the server", async () => {
  process.env.RESEND_API_KEY = "re_test";
  const sentMail = [];
  await withFetch(async (url, opt) => {
    url = String(url);
    if (url.includes("api.github.com")) return new Response(JSON.stringify([{ number: 2, state: "open", created_at: new Date().toISOString(), html_url: "https://github.com/x" }]), { status: 200 });
    if (url.includes("resend.com")) { sentMail.push(JSON.parse(opt.body)); return new Response("{}", { status: 200 }); }
    return new Response("down", { status: 500 });
  }, async () => {
    const r = resMock(); await uptimeAlert({ method: "POST", body: { state: "down" } }, r);
    assert.equal(r.body.emailed, true); assert.equal(sentMail.length, 1);
    assert.match(sentMail[0].subject, /^HeyTribe is down/);
    const again = resMock(); await uptimeAlert({ method: "POST", body: { state: "down" } }, again);
    assert.equal(again.body.emailed, false, "one email per outage");
  });
  delete process.env.RESEND_API_KEY;
});

/* ---------- Sign in with Apple: revoke on deletion, server notifications ---------- */
const AS = await import("../src/lib/api/_applesignin.js");
test("the Apple client secret is a valid ES256 token for our Services ID", () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  Object.assign(process.env, { APPLE_TEAM_ID: "TEAM123", APPLE_SIGNIN_KEY_ID: "KEY123", APPLE_SIGNIN_KEY_P8: privateKey.export({ type: "pkcs8", format: "pem" }) });
  const [h, b, s] = AS.clientSecret("app.heytribe.web", 1000).split(".");
  const head = JSON.parse(Buffer.from(h, "base64url")), body = JSON.parse(Buffer.from(b, "base64url"));
  assert.equal(head.kid, "KEY123"); assert.equal(body.iss, "TEAM123"); assert.equal(body.sub, "app.heytribe.web"); assert.equal(body.aud, "https://appleid.apple.com");
  assert.ok(crypto.verify("sha256", Buffer.from(h + "." + b), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url")));
});
test("pending Apple tokens are revoked and the result is recorded", async () => {
  const calls = [];
  const rpc = async (name, body) => { calls.push([name, body]); return name === "apple_revoke_pending" ? [{ user_id: "u1", refresh_token: "good", client_id: "app.heytribe.ios" }, { user_id: "u2", refresh_token: "bad", client_id: "app.heytribe.web" }] : null; };
  const sentTo = [];
  const fake = async (url, opt) => { sentTo.push(new URLSearchParams(opt.body).get("client_id")); return new Response(String(opt.body).includes("token=good") ? "" : "invalid_grant", { status: String(opt.body).includes("token=good") ? 200 : 400 }); };
  const out = await AS.revokePending(rpc, "cron", fake);
  assert.deepEqual(out, { revoked: 1, failed: 1 });
  const done = calls.filter(c => c[0] === "apple_revoke_done");
  assert.equal(done[0][1].p_error, null); assert.match(done[1][1].p_error, /400/);
  assert.deepEqual(sentTo, ["app.heytribe.ios", "app.heytribe.web"], "each token is revoked with the ID that issued it");
});
test("Apple notifications are accepted only with Apple's signature and our audience", async () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256" };
  const sign = (body, key = privateKey) => { const h = Buffer.from(JSON.stringify({ alg: "RS256", kid: "k1" })).toString("base64url"), b = Buffer.from(JSON.stringify(body)).toString("base64url"); return h + "." + b + "." + crypto.sign("sha256", Buffer.from(h + "." + b), key).toString("base64url"); };
  const good = { iss: "https://appleid.apple.com", aud: "app.heytribe.web", exp: Math.floor(Date.now() / 1000) + 300, events: JSON.stringify({ type: "consent-revoked", sub: "001" }) };
  const p = await AS.verifyNotification(sign(good), { keys: [jwk] });
  assert.equal(JSON.parse(p.events).type, "consent-revoked");
  await assert.rejects(AS.verifyNotification(sign({ ...good, aud: "someone.else" }), { keys: [jwk] }), /audience/);
  const other = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
  await assert.rejects(AS.verifyNotification(sign(good, other), { keys: [jwk] }), /signature/);
  for (const k of ["APPLE_TEAM_ID", "APPLE_SIGNIN_KEY_ID", "APPLE_SIGNIN_KEY_P8"]) delete process.env[k];
});
test("app-version reads the minimum from the database and never locks people out on errors", async () => {
  const { default: appVersion } = await import("../src/pages/api/app-version.js");
  await withFetch(async url => new Response(JSON.stringify(String(url).includes("platform=eq.android") ? [{ min_version: "1.2.0" }] : []), { status: 200 }), async () => {
    const a = resMock(); await appVersion({ query: { platform: "android" } }, a); assert.equal(a.body.min, "1.2.0");
    const i = resMock(); await appVersion({ query: { platform: "ios" } }, i); assert.equal(i.body.min, "0.0.0");
  });
  await withFetch(async () => { throw new Error("offline"); }, async () => { const r = resMock(); await appVersion({ query: {} }, r); assert.equal(r.body.min, "0.0.0"); });
});

/* ---------- Search: sitemap and robots ---------- */
test("sitemap.xml lists every public page and nothing else (run node tools/sitemap.mjs after adding pages)", async () => {
  const { publicPages, urlFor } = await import("../tools/sitemap.mjs");
  const sm = fs.readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).sort();
  assert.deepEqual(locs, publicPages().map(urlFor).sort());
  assert.ok(!/<priority>|<changefreq>/.test(sm), "no priority or changefreq");
});
test("robots.txt keeps private areas out and points to the sitemap", () => {
  const r = fs.readFileSync(new URL("../public/robots.txt", import.meta.url), "utf8");
  for (const p of ["/admin/", "/api/", "/app/", "/sitter/"]) assert.match(r, new RegExp("Disallow: " + p));
  assert.match(r, /Sitemap: https:\/\/www\.heytribe\.app\/sitemap\.xml/);
  assert.doesNotMatch(r, /Disallow: \/\s*$/m, "the site itself is not blocked");
});

/* ---------- Search: Spanish pages ---------- */
test("every Spanish page has its own address, lang, canonical and two-way hreflang (run npm run build:es after edits)", async () => {
  const { ES_PAGES, enUrl, esUrl } = await import("../tools/build-es.mjs");
  const read = f => fs.readFileSync(new URL("../content/" + f, import.meta.url), "utf8");
  const head = h => ({ lang: (/<html lang="([^"]+)"/.exec(h) || [])[1], canon: (/<link rel="canonical" href="([^"]+)"/.exec(h) || [])[1],
    alt: Object.fromEntries([...h.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m => [m[1], m[2]])) });
  for (const f of ES_PAGES) {
    const en = head(read(f)), es = head(read("es/" + f));
    assert.equal(en.lang, "en", f); assert.equal(es.lang, "es", "es/" + f);
    assert.equal(en.canon, enUrl(f), f); assert.equal(es.canon, esUrl(f), "es/" + f);
    const want = { en: enUrl(f), es: esUrl(f), "x-default": enUrl(f) };
    assert.deepEqual(en.alt, want, f); assert.deepEqual(es.alt, want, "es/" + f);
  }
  // English-only pages must not point at a Spanish version
  for (const f of fs.readdirSync(new URL("../content", import.meta.url)).filter(x => x.endsWith(".html") && !ES_PAGES.includes(x)))
    assert.doesNotMatch(read(f), /hreflang="es"/, f);
});

test("page titles reach React as plain text, so & and ' are not escaped twice", async () => {
  const { loadPage, pageFiles } = await import("../src/lib/pages.js");
  for (const lang of ["en", "es"]) for (const f of ["index.html", ...pageFiles(lang)]) {
    const title = loadPage(lang, f).head.find(n => n.tag === "title");
    assert.ok(title && title.text, lang + "/" + f + " has a title");
    assert.doesNotMatch(title.text, /&(amp|#x?[0-9a-f]+|quot|apos|lt|gt);/i, lang + "/" + f);
  }
});

test("inbound email: Resend webhook signatures are checked, and only heytribe.app mail is forwarded", async () => {
  const { verify, forUs, buildForward } = await import("../src/pages/api/inbound-email.js");
  const secret = "whsec_" + Buffer.from("test-secret-key").toString("base64");
  const body = '{"type":"email.received"}', id = "msg_1", ts = String(Math.floor(Date.now() / 1000));
  const sig = crypto.createHmac("sha256", Buffer.from("test-secret-key")).update(`${id}.${ts}.${body}`).digest("base64");
  const h = { "svix-id": id, "svix-timestamp": ts, "svix-signature": "v1," + sig };
  assert.equal(verify(secret, h, body), true);
  assert.equal(verify(secret, h, body + " "), false, "a changed body fails");
  assert.equal(verify(secret, { ...h, "svix-timestamp": String(Number(ts) - 3600) }, body), false, "an old timestamp fails");
  assert.equal(verify("", h, body), false, "no secret, no entry");
  assert.equal(forUs(["Hello <hello@heytribe.app>"]), true);
  assert.equal(forUs(["hello@andamos.app"]), false);
  const f = buildForward({ from: "Pat <pat@example.com>", to: ["hello@heytribe.app"], subject: "Help <b>" }, { text: "hi", html: "<p>hi</p>", attachments: [] });
  assert.equal(f.subject, "Fwd: Help <b>");
  assert.equal(f.replyTo, "pat@example.com");
  assert.match(f.html, /Pat &lt;pat@example.com&gt;/);
  assert.equal(buildForward({ subject: "Fwd: x" }, { text: "" }).subject, "Fwd: x");
});

/* ---------- server settings (Zod, checked at start-up) ---------- */
test("server settings: Supabase address and publishable key are required, other values are checked when set", async () => {
  const { checkEnv } = await import("../src/lib/env.js");
  const base = { NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abc" };
  assert.equal(checkEnv(base).ok, true);
  assert.deepEqual(checkEnv({ ...base, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "eyJhbGciOi" }).required, false, "the old anon key is refused");
  const bad = checkEnv({ ...base, STRIPE_PRICE_ID: "oops", CRON_SECRET: "short" });
  assert.equal(bad.ok, false); assert.equal(bad.required, true);
  assert.match(bad.problems, /STRIPE_PRICE_ID/); assert.match(bad.problems, /CRON_SECRET/);
  assert.ok(!bad.problems.includes("oops"), "values are never printed");
});

/* ---------- scheduled jobs (Vercel Cron) ---------- */
test("cron routes refuse requests without the CRON_SECRET bearer", async () => {
  process.env.CRON_SECRET = "c".repeat(32);
  const { cronAllowed } = await import("../src/lib/api/_cron.js");
  assert.equal(cronAllowed({ headers: {} }), false);
  assert.equal(cronAllowed({ headers: { authorization: "Bearer wrong" } }), false);
  assert.equal(cronAllowed({ headers: { "x-cron-secret": "c".repeat(32) } }), false, "the old Supabase header is no longer accepted");
  assert.equal(cronAllowed({ headers: { authorization: "Bearer " + "c".repeat(32) } }), true);
  const { default: daily } = await import("../src/pages/api/cron/daily-metrics.js");
  let r = resMock(); await daily({ method: "GET", headers: {} }, r); assert.equal(r.code, 401);
  const called = [];
  await withFetch(async (url, o) => { called.push({ url: String(url), body: JSON.parse(o.body) }); return new Response("3", { status: 200 }); }, async () => {
    r = resMock(); await daily({ method: "GET", headers: { authorization: "Bearer " + "c".repeat(32) } }, r);
  });
  assert.equal(r.code, 200); assert.match(called[0].url, /rpc\/cron_daily_metrics$/); assert.equal(called[0].body.p_days, 3); assert.match(called[1].url, /rpc\/cron_purge_expired_deletions$/);
  delete process.env.CRON_SECRET;
});

/* ---------- analytics (shared PostHog project) ---------- */
test("analytics: shared event names, hey-tribe ids, and no personal details", async () => {
  const { EVENTS, distinctId, clean, APP } = await import("../src/lib/analytics.js");
  assert.equal(APP, "hey-tribe");
  for (const e of ["signed_up", "signed_in", "onboarding_completed", "activated", "key_action", "paywall_viewed", "trial_started", "subscribed", "subscription_canceled", "invite_sent", "feedback_sent"]) assert.ok(EVENTS.includes(e), e);
  assert.equal(distinctId("u1"), "hey-tribe:u1");
  assert.deepEqual(clean({ via: "created", email: "a@b.c", name: "Ana", first_name: "Ana", n: 2, obj: { x: 1 } }), { via: "created", n: 2 });
  const { capture } = await import("../src/lib/api/_posthog.js");
  let sent = null;
  await withFetch(async (url, o) => { sent = { url: String(url), body: JSON.parse(o.body) }; return new Response("{}", { status: 200 }); }, () => capture("subscribed", "u1", { store: "stripe" }));
  assert.equal(sent.body.distinct_id, "hey-tribe:u1"); assert.equal(sent.body.properties.app, "hey-tribe");
  assert.equal(await capture("subscribed", null), false, "no id, no event");
});

/* ---------- phone reminders through Expo push ---------- */
test("Expo push: sends to the token, and marks removed apps as dead", async () => {
  const { expoSend, isExpo } = await import("../src/lib/api/_expo.js");
  assert.equal(isExpo("expo:ExponentPushToken[abc]"), true);
  assert.equal(isExpo("apns:abc"), false);
  let sent = null;
  let r = await withFetch(async (url, o) => { sent = { url: String(url), body: JSON.parse(o.body) }; return new Response(JSON.stringify({ data: [{ status: "ok", id: "1" }] }), { status: 200 }); },
    () => expoSend({ token: "ExponentPushToken[abc]", title: "Dinner", body: "6pm", url: "/app/", tag: "k1" }));
  assert.deepEqual(r, { ok: true, dead: false });
  assert.match(sent.url, /exp\.host/); assert.equal(sent.body.to, "ExponentPushToken[abc]"); assert.equal(sent.body.data.tag, "k1");
  r = await withFetch(async () => new Response(JSON.stringify({ data: [{ status: "error", details: { error: "DeviceNotRegistered" } }] }), { status: 200 }),
    () => expoSend({ token: "ExponentPushToken[old]", title: "x", body: "y" }));
  assert.deepEqual(r, { ok: false, dead: true });
});

/* ---------- Google Play billing ---------- */
test("Google Play: subscription states map to our statuses, order ids are stable across renewals", async () => {
  const { playStatus, baseOrder } = await import("../src/lib/api/_google.js");
  const later = new Date(Date.now() + 864e5).toISOString(), past = new Date(Date.now() - 864e5).toISOString();
  assert.equal(playStatus({ subscriptionState: "SUBSCRIPTION_STATE_ACTIVE", lineItems: [{ expiryTime: later }] }), "active");
  assert.equal(playStatus({ subscriptionState: "SUBSCRIPTION_STATE_IN_GRACE_PERIOD" }), "active");
  assert.equal(playStatus({ subscriptionState: "SUBSCRIPTION_STATE_CANCELED", lineItems: [{ expiryTime: later }] }), "active", "paid until the period ends");
  assert.equal(playStatus({ subscriptionState: "SUBSCRIPTION_STATE_CANCELED", lineItems: [{ expiryTime: past }] }), "canceled");
  assert.equal(playStatus({ subscriptionState: "SUBSCRIPTION_STATE_ON_HOLD" }), "past_due");
  assert.equal(playStatus({ subscriptionState: "SUBSCRIPTION_STATE_EXPIRED" }), "canceled");
  assert.equal(baseOrder("GPA.1234-5678-9012-34567..3"), "GPA.1234-5678-9012-34567");
});
test("Google Play routes refuse requests until set up, and notifications need the key", async () => {
  delete process.env.GOOGLE_PLAY_SERVICE_ACCOUNT; process.env.GOOGLE_RTDN_SECRET = "r".repeat(24);
  const { default: verify } = await import("../src/pages/api/google-verify.js");
  let r = resMock(); await verify({ method: "POST", headers: { authorization: "Bearer x" }, body: { token: "t".repeat(30), code: "ABCD12" } }, r); assert.equal(r.code, 503);
  const { default: notes } = await import("../src/pages/api/google-notifications.js");
  r = resMock(); await notes({ method: "POST", query: { key: "wrong" }, headers: {}, body: {} }, r); assert.equal(r.code, 401);
  delete process.env.GOOGLE_RTDN_SECRET;
});


/* ---------- Subscription interval & daily purge ---------- */
test("Stripe, Apple, and Google helpers resolve monthly vs yearly subscription intervals", async () => {
  const { extractStripeInterval } = await import("../src/lib/api/stripe-webhook.js");
  const { productInterval: appleInterval } = await import("../src/lib/api/_apple.js");
  const { productInterval: googleInterval } = await import("../src/lib/api/_google.js");

  assert.equal(extractStripeInterval({ items: { data: [{ price: { recurring: { interval: "month" } } }] } }), "month");
  assert.equal(extractStripeInterval({ items: { data: [{ price: { recurring: { interval: "year" } } }] } }), "year");
  assert.equal(extractStripeInterval({ metadata: { plan_interval: "year" } }), "year");
  assert.equal(extractStripeInterval({ metadata: { plan_interval: "week" } }), null);
  assert.equal(extractStripeInterval({}), null);

  assert.equal(appleInterval("app.heytribe.premium.monthly"), "month");
  assert.equal(appleInterval("app.heytribe.premium.yearly"), "year");
  assert.equal(appleInterval(null), null);

  assert.equal(googleInterval("heytribe_premium_monthly"), "month");
  assert.equal(googleInterval("heytribe_premium_annual"), "year");
  assert.equal(googleInterval(""), null);
});

test("daily-metrics cron runs both metrics and expired deletion purge", async () => {
  process.env.CRON_SECRET = "test-cron-secret-1234567890";
  const { default: h } = await import("../src/pages/api/cron/daily-metrics.js");
  const called = [];
  const r = resMock();
  await withFetch(async (url) => {
    called.push(String(url));
    if (String(url).includes("cron_daily_metrics")) return new Response("3", { status: 200 });
    if (String(url).includes("cron_purge_expired_deletions")) return new Response("2", { status: 200 });
    return new Response("{}", { status: 200 });
  }, () => h({ method: "GET", headers: { authorization: "Bearer test-cron-secret-1234567890" }, query: {} }, r));
  assert.equal(r.code, 200);
  assert.equal(r.body.rows, 3);
  assert.equal(r.body.purged, 2);
  assert.ok(called.some(u => u.includes("cron_daily_metrics")));
  assert.ok(called.some(u => u.includes("cron_purge_expired_deletions")));
  delete process.env.CRON_SECRET;
});

test("daily-metrics cron reports a failed deletion purge instead of answering 200", async () => {
  process.env.CRON_SECRET = "test-cron-secret-1234567890";
  const { default: h } = await import("../src/pages/api/cron/daily-metrics.js");
  const errs = []; const oldErr = console.error; console.error = (...a) => errs.push(a.join(" "));
  try {
    for (const purgeReply of [() => new Response('{"code":"23502","message":"null value in column \"user_id\""}', { status: 400 }), () => { throw new Error("network down"); }]) {
      const r = resMock();
      await withFetch(async (url) => {
        if (String(url).includes("cron_daily_metrics")) return new Response("3", { status: 200 });
        if (String(url).includes("cron_purge_expired_deletions")) return purgeReply();
        return new Response("{}", { status: 200 });
      }, () => h({ method: "GET", headers: { authorization: "Bearer test-cron-secret-1234567890" }, query: {} }, r));
      assert.equal(r.code, 500, "a failed purge must not look like a healthy run");
    }
  } finally { console.error = oldErr; }
  assert.ok(errs.filter(e => e.startsWith("[daily-metrics] deletion purge failed")).length >= 2);
  delete process.env.CRON_SECRET;
});

test("CSP allows PostHog config and assets, and extensionless marketing pages redirect to .html", async () => {
  const { readFileSync, readdirSync } = await import("node:fs");
  const cfg = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const csp = cfg.headers.flatMap(h => h.headers).find(h => h.key === "Content-Security-Policy").value;
  const directive = name => csp.split(";").map(d => d.trim()).find(d => d.startsWith(name + " "));
  assert.match(directive("connect-src"), /https:\/\/us-assets\.i\.posthog\.com/);
  assert.match(directive("connect-src"), /https:\/\/us\.i\.posthog\.com/);
  assert.match(directive("script-src"), /https:\/\/us-assets\.i\.posthog\.com/);
  const nextCfg = readFileSync(new URL("../next.config.mjs", import.meta.url), "utf8");
  const pages = lang => readdirSync(new URL(lang === "es" ? "../content/es/" : "../content/", import.meta.url))
    .filter(f => f.endsWith(".html") && f !== "index.html" && f !== "404.html").map(f => f.slice(0, -5)).sort();
  for (const [prefix, lang] of [["/:page(", "en"], ["/es/:page(", "es"]]) {
    const want = pages(lang);
    const rule = cfg.redirects.find(r => r.source.startsWith(prefix) && r.destination === (lang === "es" ? "/es/:page.html" : "/:page.html"));
    assert.ok(rule && rule.permanent, prefix + " redirect exists");
    const listed = rule.source.slice(prefix.length, -1).split("|").sort();
    assert.deepEqual(listed, want, prefix + " lists every marketing page (add new pages here too)");
    for (const p of ["app", "admin", "sitter", "api"]) assert.ok(!listed.includes(p));
    assert.ok(nextCfg.includes(JSON.stringify(rule.source)), prefix + " redirect is also in next.config.mjs");
  }
  for (const p of ["privacy", "terms", "pricing"]) assert.ok(pages("en").includes(p));
});

/* ---------- email templates: Hey Tribe v2 Final (all 13 Resend + 6 Auth) ---------- */
test("email templates: all 13 Resend and 6 Supabase Auth v2 templates render with assets and zero em/en dashes", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { T, AUTH, renderUptimeAlert, renderInboundForward } = await import("../src/lib/api/_email.js");
  const assetDir = path.resolve(import.meta.dirname, "../public/email-assets");

  const samples = [
    ["welcome", T.welcome({ tribe: "The Shissions", code: "HT4291" })],
    ["joinRequest", T.joinRequest({ who: "Jordan", tribe: "The Shissions" })],
    ["approved", T.approved({ tribe: "The Shissions", role: "parent" })],
    ["trialEnding", T.trialEnding({ tribe: "The Shissions", ends: "2026-12-30T12:00:00Z" })],
    ["premiumStarted", T.premiumStarted({ tribe: "The Shissions", period_end: "2027-01-23T12:00:00Z" })],
    ["paymentProblem", T.paymentProblem({ tribe: "The Shissions" })],
    ["premiumCanceled", T.premiumCanceled({ tribe: "The Shissions" })],
    ["deletion", T.deletion({ kind: "family", tribe: "The Shissions" })],
    ["supportReceipt", T.supportReceipt({ number: 42, name: "Austin", subject: "Calendar sync" })],
    ["supportReply", T.supportReply({ number: 42, name: "Austin", subject: "Calendar sync", body: "Fixed it for you.", source: "app" })],
    ["teamAlert", T.teamAlert({ number: 42, name: "Austin", email: "austin@example.com", subject: "Calendar sync", body: "Need help", source: "website" })],
  ];

  for (const [name, mail] of samples) {
    assert.ok(mail.subject && mail.html && mail.text, `${name} has subject, html, and text`);
    assert.doesNotMatch(mail.html, /\{\{[^}]+\}\}/, `${name} has no unresolved placeholders`);
    assert.doesNotMatch(mail.html, /[\u2013\u2014]/, `${name} has no em/en dashes`);
    assert.doesNotMatch(mail.text, /[\u2013\u2014]/, `${name} text has no em/en dashes`);
    const assetMatches = [...mail.html.matchAll(/https:\/\/www\.heytribe\.app\/email-assets\/([a-z0-9._-]+\.png)/g)];
    assert.ok(assetMatches.length > 0, `${name} references hosted email-assets PNG`);
    for (const m of assetMatches) {
      assert.ok(fs.existsSync(path.join(assetDir, m[1])), `asset ${m[1]} exists in public/email-assets`);
    }
  }

  const uptimeHtml = renderUptimeAlert({
    state: "down",
    subject: "HeyTribe is down: Web",
    title: "Something is down",
    lines: ["Web: HTTP 503"],
    issueUrl: "https://github.com/Hey-Tribe/heytribe-app/issues/1",
  });
  assert.doesNotMatch(uptimeHtml, /\{\{[^}]+\}\}/);
  assert.doesNotMatch(uptimeHtml, /[\u2013\u2014]/);

  const forwardHtml = renderInboundForward({
    originalSubject: "Question",
    from: "Pat <pat@example.com>",
    to: "hello@heytribe.app",
    date: "2026-12-23T21:00:00Z",
    originalBodyHtml: "<p>Hello</p>",
  });
  assert.doesNotMatch(forwardHtml, /\{\{[^}]+\}\}/);
  assert.doesNotMatch(forwardHtml, /[\u2013\u2014]/);

  for (const [name, fn] of Object.entries(AUTH)) {
    const mail = fn();
    assert.ok(mail.subject && mail.html, `AUTH.${name} has subject and html`);
    assert.ok(Buffer.byteLength(mail.html, "utf8") < 25000, `AUTH.${name} is under 25 KB`);
    assert.doesNotMatch(mail.html, /[\u2013\u2014]/, `AUTH.${name} has no em/en dashes`);
    assert.match(mail.html, /\{\{\s*\.(ConfirmationURL|Token)\s*\}\}/, `AUTH.${name} preserves Go template variable`);
  }
});

/* ---------- RevenueCat webhook ---------- */
const { default: rcWebhook } = await import("../src/pages/api/revenuecat-webhook.js");
const { revenueCatInterval, mapRevenueCatStatus, extractTribeCode } = await import("../src/lib/api/revenuecat-webhook.js");

test("revenuecat helpers map status, interval, and tribe code", () => {
  assert.equal(mapRevenueCatStatus("INITIAL_PURCHASE"), "active");
  assert.equal(mapRevenueCatStatus("RENEWAL"), "active");
  assert.equal(mapRevenueCatStatus("BILLING_ISSUE"), "past_due");
  assert.equal(mapRevenueCatStatus("EXPIRATION"), "canceled");
  assert.equal(revenueCatInterval("app.heytribe.premium.yearly"), "year");
  assert.equal(revenueCatInterval("heytribe_premium_monthly"), "month");
  assert.equal(extractTribeCode({ subscriber_attributes: { tribe_code: { value: "abc123" } } }), "ABC123");
  assert.equal(extractTribeCode({ app_user_id: "tribe:fam99" }), "FAM99");
});

test("revenuecat webhook rejects missing or wrong auth token", async () => {
  process.env.REVENUECAT_WEBHOOK_SECRET = "rc-secret-test-value-123456";
  process.env.BILLING_SYNC_SECRET = "billing-sync-secret-123456";
  const r = resMock();
  await rcWebhook({ method: "POST", headers: { authorization: "Bearer wrong-token" }, body: { event: { type: "TEST" } } }, r);
  assert.equal(r.code, 401);
  delete process.env.REVENUECAT_WEBHOOK_SECRET;
  delete process.env.BILLING_SYNC_SECRET;
});

test("revenuecat webhook syncs INITIAL_PURCHASE and EXPIRATION to billing_sync", async () => {
  process.env.REVENUECAT_WEBHOOK_SECRET = "rc-secret-test-value-123456";
  process.env.BILLING_SYNC_SECRET = "billing-sync-secret-123456";
  const calls = [];
  await withFetch(async (url, init) => {
    calls.push({ url: String(url), body: init && init.body ? JSON.parse(init.body) : null });
    return new Response("{}", { status: 200 });
  }, async () => {
    const r1 = resMock();
    await rcWebhook({
      method: "POST",
      headers: { authorization: "Bearer rc-secret-test-value-123456" },
      body: {
        event: {
          type: "INITIAL_PURCHASE",
          app_user_id: "user_42",
          product_id: "app.heytribe.premium.yearly",
          store: "PLAY_STORE",
          original_transaction_id: "gpa_123",
          expiration_at_ms: 1800000000000,
          event_timestamp_ms: 1790000000000,
          subscriber_attributes: { tribe_code: { value: "FAM42" } },
        },
      },
    }, r1);
    assert.equal(r1.code, 200);
    assert.equal(r1.body.status, "active");

    const r2 = resMock();
    await rcWebhook({
      method: "POST",
      headers: { authorization: "Bearer rc-secret-test-value-123456" },
      body: {
        event: {
          type: "EXPIRATION",
          app_user_id: "tribe:FAM42",
          product_id: "app.heytribe.premium.monthly",
          store: "APP_STORE",
          original_transaction_id: "orig_999",
          event_timestamp_ms: 1800000005000,
        },
      },
    }, r2);
    assert.equal(r2.code, 200);
    assert.equal(r2.body.status, "canceled");
  });
  const syncs = calls.filter(c => c.url.includes("rpc/billing_sync"));
  assert.equal(syncs.length, 2);
  assert.equal(syncs[0].body.p_code, "FAM42");
  assert.equal(syncs[0].body.p_status, "active");
  assert.equal(syncs[0].body.p_interval, "year");
  assert.equal(syncs[1].body.p_code, "FAM42");
  assert.equal(syncs[1].body.p_status, "canceled");
  assert.equal(syncs[1].body.p_interval, "month");
  delete process.env.REVENUECAT_WEBHOOK_SECRET;
  delete process.env.BILLING_SYNC_SECRET;
});

test("admin user actions refuse a missing login and a missing reason", async () => {
  const { default: h } = await import("../src/pages/api/admin/users.js");
  let r = resMock(); await h({ method: "POST", headers: {}, body: { action: "block", user_id: "x", reason: "test" } }, r);
  assert.equal(r.code, 401);
  r = resMock(); await h({ method: "POST", headers: { authorization: "Bearer t" }, body: { action: "block", user_id: "x" } }, r);
  assert.equal(r.code, 400);
});
test("admin billing refunds stay behind admin authorization", async () => {
  const { default: h } = await import("../src/pages/api/admin/billing.js");
  const r = resMock(); await h({ method: "POST", headers: {}, body: { action: "refund", charge_id: "ch_1", confirm: "ch_1", reason: "test" } }, r);
  assert.equal(r.code, 401);
});
test("admin status never returns secret values", async () => {
  process.env.RESEND_API_KEY = "re_secret_value";
  const { default: h } = await import("../src/pages/api/admin/status.js");
  await withFetch(async url => {
    if (String(url).includes("admin_whoami")) return new Response(JSON.stringify({ admin: true, role: "owner", email: "owner@example.com" }), { status: 200 });
    return new Response("[]", { status: 200 });
  }, async () => {
    const r = resMock(); await h({ method: "GET", headers: { authorization: "Bearer t" } }, r);
    assert.equal(r.code, 200);
    assert.equal(r.body.configured.email, true);
    assert.ok(!JSON.stringify(r.body).includes("re_secret_value"));
  });
  delete process.env.RESEND_API_KEY;
});
test("admin email previews use the real templates", async () => {
  const { default: h } = await import("../src/pages/api/admin/templates.js");
  await withFetch(async () => new Response(JSON.stringify({ admin: true, role: "readonly", email: "reader@example.com" }), { status: 200 }), async () => {
    const r = resMock(); await h({ method: "GET", headers: { authorization: "Bearer t" }, query: { name: "welcome" } }, r);
    assert.equal(r.code, 200);
    assert.match(r.body.html, /Hey Tribe/);
    assert.equal(r.body.name, "Welcome a new family");
  });
});
