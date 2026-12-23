// Compare local-CLI generated database.types.ts against Management API generated types.
// Normalizes formatter-only differences (whitespace, quotes, ComputedFields, (T)[]) so real schema drift fails CI.
import fs from "node:fs";

const [fileA, fileB] = process.argv.slice(2);
if (!fileA || !fileB) {
  console.error("Usage: node supabase/check-types-drift.mjs <committed.ts> <live.ts>");
  process.exit(2);
}

function normalize(src) {
  const start = src.indexOf("Tables:");
  const end = src.indexOf("export type Tables<");
  return (start >= 0 && end > start ? src.slice(start, end) : src)
    .replace(/\bComputedFields:\s*never\b,?/g, "")
    .replace(/["']([A-Za-z0-9_]+)["'](\??\s*:)/g, "$1$2")
    .replace(/["']([A-Za-z0-9_]+)["']/g, '"$1"')
    .replace(/\(([A-Za-z0-9_]+)\)\[\]/g, "$1[]")
    .replace(/[,;]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\[\s+\]/g, "[]")
    .replace(/\{\s+\}/g, "{}")
    .replace(/\|\s*undefined/g, "")
    .trim();
}

const a = normalize(fs.readFileSync(fileA, "utf8"));
const b = normalize(fs.readFileSync(fileB, "utf8"));

if (a === b) {
  console.log(`Schema types match production (${a.length} normalized chars).`);
  process.exit(0);
}

let i = 0;
while (i < a.length && i < b.length && a[i] === b[i]) i++;
console.error(`Schema drift detected at offset ${i}:`);
console.error("COMMITTED:", a.slice(Math.max(0, i - 80), i + 200));
console.error("LIVE:     ", b.slice(Math.max(0, i - 80), i + 200));
process.exit(1);
