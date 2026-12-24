// The team dashboard at /admin (and at the root of admin.heytribe.app, see src/middleware.js).
import "../../../admin/admin.css";
import SalHubBridge from "../../../admin/SalHubBridge";

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#F6F8F6" };
export const metadata = { title: "HeyTribe Admin", robots: { index: false, follow: false }, manifest: "/admin/manifest.webmanifest", icons: { icon: { url: "/favicon.svg", type: "image/svg+xml" }, apple: "/admin/icons/apple-touch-icon.png" } };

export default function AdminLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="HT Admin" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <script src="/app/vendor/supabase-2.118.0.js" defer />
        <script src="/app/config.js" defer />
        <script src="/t.js" defer />
      </head>
      <body suppressHydrationWarning><SalHubBridge />{children}</body>
    </html>
  );
}
