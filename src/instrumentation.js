// Runs once when the server starts. Checks every server setting with Zod (src/lib/env.js):
// a wrong optional value is logged; a missing Supabase address or publishable key stops the server.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { checkEnv } = await import("./lib/env.js");
  const c = checkEnv();
  if (c.ok) return;
  console.error("[env] Server settings are missing or wrong:\n" + c.problems);
  if (!c.required) throw new Error("Server settings are missing or wrong:\n" + c.problems);
}
