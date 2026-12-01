// The Zod schemas live in @heytribe/shared (packages/shared/src/schemas.ts), shared with the phone app.
// This file re-exports them for the API routes and adds the Next.js helper.
export * from "@heytribe/shared/schemas";

// Parse input for a Pages API route. Returns the data, or answers 400 and returns null.
export function parseOr400(schema, input, res) {
  const r = schema.safeParse(input ?? {});
  if (r.success) return r.data;
  const i = r.error.issues[0];
  res.status(400).json({ error: i.message === "Required" ? `Missing ${i.path.join(".")}` : i.message });
  return null;
}
