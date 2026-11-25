import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

const config = [
  {
    ignores: [".next/**", "out/**", "build/**", "coverage/**", "next-env.d.ts", ".vercel/**", ".claude/**", ".claire/**"],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    files: ["**/*.cjs"],
    rules: {
      // CommonJS is intentional for Node's --require preload script.
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  {
    files: ["public/sw.js"],
    rules: {
      // Keep the deployed worker's version marker and bytes unchanged.
      "@typescript-eslint/no-unused-vars": ["warn", { varsIgnorePattern: "^SW_VERSION$" }],
    },
  },
];

export default config;
