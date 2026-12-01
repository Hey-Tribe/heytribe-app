// Lint for the Next.js app (npm run lint). Uses Next's recommended rules; the hand-written browser
// scripts in public/ and the generated files are left out.
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });
const config = [
  { ignores: [".next/**", "node_modules/**", "public/**", "content/**", "mobile/**", "native/**", "supabase/**", "tools/**", "out/**"] },
  ...compat.extends("next/core-web-vitals"),
  {
    rules: {
      // The app keeps its markup from the HTML version: plain <img> and <a> are intentional.
      "@next/next/no-img-element": "off",
      "@next/next/no-html-link-for-pages": "off",
      "react/no-unescaped-entities": "off",
      "react-hooks/exhaustive-deps": "off"
    }
  }
];
export default config;
