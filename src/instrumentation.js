// Runs once when the server starts.
// 1. Checks every server setting with Zod (src/lib/env.js): a wrong optional value is logged;
//    a missing Supabase address or publishable key stops the server.
// 2. Starts Sentry for server functions; onRequestError reports errors from pages and routes.
import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "./lib/sentry-options.js";

export async function register() {
  const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (dsn) Sentry.init(sentryOptions(dsn, { tags: { platform: "server", runtime: process.env.NEXT_RUNTIME || "nodejs" } }));
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { checkEnv } = await import("./lib/env.js");
  const c = checkEnv();
  if (c.ok) return;
  console.error("[env] Server settings are missing or wrong:\n" + c.problems);
  if (!c.required) throw new Error("Server settings are missing or wrong:\n" + c.problems);
}

export const onRequestError = Sentry.captureRequestError;
