// The family app at /app: its own HTML document, with the head the app has always had.
import "../../../tribe/app.css";

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#FBFCFA" };
export const metadata = {
  title: "HeyTribe",
  description: "HeyTribe keeps the whole family in sync: plans, chores, lists, meals, meds and more.",
  robots: { index: false },
  manifest: "/app/manifest.webmanifest"
};

// Google tag loads on the first tap, key press or scroll (or after 6 seconds), so it never slows the first paint.
const GTAG = `(function(){var d=false;function go(){if(d)return;d=true;var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id=G-0P4DSFLPD4";document.head.appendChild(s);}["pointerdown","keydown","scroll","touchstart"].forEach(function(e){addEventListener(e,go,{once:true,passive:true});});addEventListener("load",function(){setTimeout(go,6000);});})();
window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}gtag('js', new Date());gtag('config', 'G-0P4DSFLPD4');`;
// Spanish: hide the page for a moment so English doesn't flash before the words are swapped.
const ES_WAIT = `try{if(localStorage.getItem("ht-lang")==="es"){document.documentElement.classList.add("es-wait");setTimeout(function(){document.documentElement.classList.remove("es-wait")},2500)}}catch(e){}`;
const FONTS = `@font-face{font-family:"Atkinson Hyperlegible Next";font-style:normal;font-weight:200 800;font-display:swap;src:url(/assets/fonts/atkinson.woff2) format("woff2")}@font-face{font-family:"Atkinson Hyperlegible Next";font-style:italic;font-weight:200 800;font-display:swap;src:url(/assets/fonts/atkinson-italic.woff2) format("woff2")}.es-wait body{opacity:0}`;
const RELEASE = `window.__HT_RELEASE=${JSON.stringify((process.env.VERCEL_GIT_COMMIT_SHA || "dev").slice(0, 10))};`;

export default function AppLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: GTAG }} />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/app/icons/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="HeyTribe" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta property="og:type" content="website" /><meta property="og:site_name" content="HeyTribe" /><meta property="og:title" content="HeyTribe" /><meta property="og:description" content="The whole family, finally in sync. Plans, chores, lists, meals and more, shared live." /><meta property="og:url" content="https://www.heytribe.app/app/" /><meta property="og:image" content="https://www.heytribe.app/og.jpg" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta name="twitter:card" content="summary_large_image" /><meta name="twitter:image" content="https://www.heytribe.app/og.jpg" />
        <script dangerouslySetInnerHTML={{ __html: ES_WAIT + RELEASE }} />
        <link rel="preconnect" href="https://ayafbypcbsfmqckuwqom.supabase.co" crossOrigin="" />
        <link rel="preload" href="/assets/fonts/atkinson.woff2" as="font" type="font/woff2" crossOrigin="" />
        <style dangerouslySetInnerHTML={{ __html: FONTS }} />
        <script src="/i18n/ht-i18n.js" defer />
        <script src="/t.js" defer />
        <script src="/app/vendor/supabase-2.118.0.js" defer />
        <script src="/app/config.js" defer />
        <script src="/app/telemetry.js" defer />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
