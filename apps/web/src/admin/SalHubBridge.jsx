"use client";

import { useEffect } from "react";

const HUB_ORIGIN = "https://admin.squaredawaylabs.com";
const PROTOCOL = "sal-hub-v1";

function isEmbedded() {
  try {
    return typeof window !== "undefined" && window.parent !== window;
  } catch {
    return false;
  }
}

function postToHub(payload) {
  if (!isEmbedded()) return;
  try {
    window.parent.postMessage({ protocol: PROTOCOL, ...payload }, HUB_ORIGIN);
  } catch {}
}

function isSafeRelativePath(path) {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.includes("://")) return false;
  try {
    return new URL(path, window.location.origin).origin === window.location.origin;
  } catch {
    return false;
  }
}

export default function SalHubBridge() {
  useEffect(() => {
    if (!isEmbedded()) return;

    const currentPath = () => window.location.pathname + window.location.search + window.location.hash;
    postToHub({ type: "ready", path: currentPath() });

    const emitRoute = (detail) => {
      postToHub({ type: "route", path: (detail && detail.path) || currentPath(), title: (detail && detail.title) || document.title });
    };
    const emitBadges = (detail) => {
      if (!detail) return;
      postToHub({ type: "badges", openSupport: detail.openSupport || 0, recentErrors: detail.recentErrors || 0 });
    };

    const emitExpired = () => {
      postToHub({ type: "session_expired" });
    };

    const onMessage = (event) => {
      if (event.origin !== HUB_ORIGIN) return;
      const data = event.data;
      if (!data || typeof data !== "object" || data.protocol !== PROTOCOL) return;

      if (data.type === "navigate" && isSafeRelativePath(data.path)) {
        const resolved = new URL(data.path, window.location.origin);
        window.location.assign(resolved.pathname + resolved.search + resolved.hash);
      } else if (data.type === "refresh") {
        window.location.reload();
      } else if (data.type === "theme" && (data.theme === "light" || data.theme === "dark")) {
        document.documentElement.dataset.theme = data.theme;
      }
    };

    const onRoute = (event) => emitRoute(event.detail);
    const onBadges = (event) => emitBadges(event.detail);

    window.addEventListener("message", onMessage);
    window.addEventListener("popstate", emitRoute);
    window.addEventListener("hashchange", emitRoute);
    window.addEventListener("sal-hub:session-expired", emitExpired);
    window.addEventListener("sal-hub:route", onRoute);
    window.addEventListener("sal-hub:badges", onBadges);

    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("popstate", emitRoute);
      window.removeEventListener("hashchange", emitRoute);
      window.removeEventListener("sal-hub:session-expired", emitExpired);
      window.removeEventListener("sal-hub:route", onRoute);
      window.removeEventListener("sal-hub:badges", onBadges);
    };
  }, []);

  return null;
}
