import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

// Next.js 16 ships native ESLint flat configs, so no FlatCompat bridge is
// needed (the eslintrc shim crashes on them with a circular-structure error).
export default defineConfig(
  globalIgnores([
    "node_modules/**",
    ".next/**",
    "out/**",
    "public/vendor/**",
    "*.config.mjs",
    "*.config.ts",
    "vitest.config.ts",
  ]),
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "react/no-unescaped-entities": "off",
    },
  },
  {
    // Scripts are plain Node ESM run outside the Next.js toolchain.
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      globals: {
        console: "readonly",
        process: "readonly",
        fetch: "readonly",
        URL: "readonly",
        URLSearchParams: "readonly",
        Response: "readonly",
        Headers: "readonly",
        setTimeout: "readonly",
        clearTimeout: "readonly",
      },
    },
  },
);
