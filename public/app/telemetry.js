/* PostHog (shared project, public key). */
window.__PH = {key:"phc_n8UZg3Q74nLoh4pjBwyuPyBnYh5peYuVQbZHn8MsrQF4", app:"heytribe"};
/* Product analytics. Sends page views to the shared PostHog project with a few lines of code instead of
   the full SDK. Off until a key is set. Tags every event with app and platform. Anonymous random id kept
   on this device only; no cookies, no emails, no names. Call window.__track(name, props) for named events. */
(function(){
  var cfg = window.__PH || {};
  if (!cfg.key) return;
  var id; try { id = localStorage.getItem("ph_id"); if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); localStorage.setItem("ph_id", id); } } catch (e) { id = String(Math.random()).slice(2); }
  var platform = (window.Capacitor && Capacitor.getPlatform && Capacitor.getPlatform() !== "web") ? Capacitor.getPlatform() : "web";
  function send(event, props){
    try {
      var p = { token: cfg.key, distinct_id: window.__phUser || id, app: cfg.app, platform: platform,
        $current_url: location.origin + location.pathname, $host: location.host, $pathname: location.pathname,
        $process_person_profile: false };
      for (var k in props) p[k] = props[k];
      fetch("https://us.i.posthog.com/capture/", { method: "POST", keepalive: true, credentials: "omit", mode: "cors",
        headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ api_key: cfg.key, event: event, properties: p, timestamp: new Date().toISOString() }) }).catch(function(){});
    } catch (e) {}
  }
  window.__track = function(n, p){ send(n, p || {}); };
  window.__identify = function(uid){ window.__phUser = cfg.app + ":" + uid; };
  window.__trackAuth = function(client){
    try {
      client.auth.onAuthStateChange(function(ev, s){
        if (ev !== "SIGNED_IN" || !s || !s.user) return;
        var k = "ph_in_" + s.user.id;
        try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch (e) {}
        window.__identify(s.user.id);
        var m = (s.user.app_metadata && s.user.app_metadata.provider) || "email";
        var fresh = function(t){ return t && Date.now() - new Date(t).getTime() < 600000; };
        // new account: made just now (Apple/Google) or its email was confirmed just now (email sign-up)
        if (fresh(s.user.created_at) || (m === "email" && fresh(s.user.email_confirmed_at || s.user.confirmed_at))) window.__track("signed_up", { method: m });
        window.__track("signed_in", { method: m });
      });
    } catch (e) {}
  };
  send("$pageview", {});
})();
/* Error reporting. Sends uncaught errors to Sentry with a few lines of code instead of the 30 kB SDK.
   Off until a DSN is set in the config. Sends the message, a stack and the page path only: no cookies,
   no user ids, no query strings. At most 5 reports per page load, each message once. */
(function(){
  var cfg = window.HEYTRIBE || {};
  var m = /^https:\/\/([^@]+)@([^/]+)\/(\d+)$/.exec(cfg.sentryDsn || "");
  if (!m) return;
  var url = "https://" + m[2] + "/api/" + m[3] + "/envelope/?sentry_key=" + m[1] + "&sentry_version=7";
  var sent = 0, seen = {};
  // release = the hash in the built app file name (app.<hash>.js), so each deploy shows up separately in Sentry
  var rel = cfg.release; if (!rel) { rel = window.__HT_RELEASE ? "heytribe-app@" + window.__HT_RELEASE : undefined; }
  function hex(n){ var a = new Uint8Array(n/2); (window.crypto||{}).getRandomValues && crypto.getRandomValues(a); var s = ""; for (var i=0;i<a.length;i++) s += ("0"+a[i].toString(16)).slice(-2); return s; }
  function send(type, value, stack){
    try {
      var msg = String(value || type).slice(0, 500), key = type + msg;
      if (seen[key] || sent >= 5) return;
      seen[key] = 1; sent++;
      var id = hex(32);
      var ev = { event_id: id, timestamp: Date.now()/1000, platform: "javascript", level: "error",
        environment: location.hostname, release: rel,
        tags: { app: "heytribe", platform: (window.Capacitor && Capacitor.getPlatform && Capacitor.getPlatform()) || "web" },
        exception: { values: [{ type: type, value: msg }] },
        request: { url: location.origin + location.pathname },
        extra: { stack: String(stack || "").slice(0, 4000) } };
      var body = JSON.stringify({ event_id: id, sent_at: new Date().toISOString() }) + "\n" +
        JSON.stringify({ type: "event" }) + "\n" + JSON.stringify(ev);
      fetch(url, { method: "POST", body: body, keepalive: true, mode: "cors", credentials: "omit",
        headers: { "Content-Type": "text/plain;charset=UTF-8" } }).catch(function(){});
    } catch (e) {}
  }
  window.addEventListener("error", function(e){
    if (!e || (!e.error && !e.message)) return;
    send((e.error && e.error.name) || "Error", (e.error && e.error.message) || e.message, e.error && e.error.stack);
  });
  window.addEventListener("unhandledrejection", function(e){
    var r = e && e.reason;
    send((r && r.name) || "UnhandledRejection", (r && r.message) || r, r && r.stack);
  });
  // Test hook: open the app with ?sentry-test=1 to send one deliberate error and check reporting end to end.
  if (/[?&]sentry-test=1\b/.test(location.search)) setTimeout(function(){ throw new Error("HeyTribe Sentry test error (deliberate)"); }, 0);
})();
