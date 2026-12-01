// Shared lint rules for the TypeScript packages (packages/*). apps/web keeps Next's rules on top.
import tseslint from "typescript-eslint";
export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "**/database.types.ts"] },
  ...tseslint.configs.recommended,
  { rules: { "@typescript-eslint/no-explicit-any": "off" } }
);
