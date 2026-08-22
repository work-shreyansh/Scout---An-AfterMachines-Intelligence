import js from "@eslint/js";

const eslintConfig = [
  {
    ignores: ["**/*.ts", "**/*.tsx", ".next/**", "node_modules/**"]
  },
  js.configs.recommended
];

export default eslintConfig;
