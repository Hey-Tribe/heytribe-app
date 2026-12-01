// The sitter care sheet at /sitter: a read-only page anyone with a family's sitter link can open.
import "../../../sitter/sitter.css";

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };
export const metadata = { title: "Care sheet | HeyTribe", robots: { index: false, follow: false }, icons: { icon: { url: "/favicon.svg", type: "image/svg+xml" } } };

const GTAG = `(function(){var d=false;function go(){if(d)return;d=true;var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id=G-0P4DSFLPD4";document.head.appendChild(s);}["pointerdown","keydown","scroll","touchstart"].forEach(function(e){addEventListener(e,go,{once:true,passive:true});});addEventListener("load",function(){setTimeout(go,2500);});})();
window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}gtag('js', new Date());gtag('config', 'G-0P4DSFLPD4');`;

export default function SitterLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: GTAG }} />
        <link rel="preload" href="/assets/fonts/atkinson.woff2" as="font" type="font/woff2" crossOrigin="" />
        <script src="/app/config.js" defer />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
