import tseslint from "typescript-eslint";

export default [
  { ignores: ["node_modules/**", "dist/**", "android/**/build/**"] },
  {
    files: ["**/*.{js,mjs,ts,tsx}"],
    languageOptions: {
      parser: tseslint.parser,
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      curly: ["error", "all"],
      "arrow-body-style": ["error", "always"],
      eqeqeq: ["error", "always"],
      "no-var": "error",
      "prefer-const": "error",
      "no-unreachable": "error",
      "no-debugger": "error",
    },
  },
];
