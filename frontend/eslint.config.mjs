import { FlatCompat } from "@eslint/eslintrc";
const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
export default [{ ignores: [".next/**", "next-env.d.ts", "public/**"] }, ...compat.extends("next/core-web-vitals", "next/typescript"), { rules: { "@typescript-eslint/no-explicit-any": "off" } }];
