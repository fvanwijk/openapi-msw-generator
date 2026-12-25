// @ts-check

import jsPlugin from "@eslint/js";
import tanstackQuery from "@tanstack/eslint-plugin-query";
import importPlugin from "eslint-plugin-import";
import reactPlugin from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import unusedImportsPlugin from "eslint-plugin-unused-imports";
import sortKeysFixPlugin from "eslint-plugin-sort-keys-fix";
import globals from "globals";
import tseslint from "typescript-eslint";

/** @type {import('@typescript-eslint/utils').TSESLint.FlatConfig.ConfigFile} */
// @ts-expect-error sortKeysFixPlugin has a type issue
export default [
  {
    ignores: ["**/dist", "examples/*/src/generated", "examples/*/public/mockServiceWorker.js"],
  },
  jsPlugin.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: {
      import: importPlugin,
      "sort-keys-fix": sortKeysFixPlugin,
      "unused-imports": unusedImportsPlugin,
    },
    rules: {
      eqeqeq: "warn",
      "import/no-unresolved": "off",
      "sort-keys-fix/sort-keys-fix": "warn",
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      query: tanstackQuery,
      react: reactPlugin,
      "react-hooks": reactHooks,
    },
    rules: {
      "unused-imports/no-unused-imports": "warn",
      ...reactPlugin.configs.recommended.rules,
      ...reactPlugin.configs["jsx-runtime"].rules,
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],
      "import/order": [
        "error",
        {
          alphabetize: { caseInsensitive: true, order: "asc" },
          groups: [
            "builtin",
            "external",
            ["index", "sibling", "parent", "object"],
          ],
          "newlines-between": "always",
        },
      ],
      "react-hooks/exhaustive-deps": "off",
      "sort-imports": ["error", { ignoreDeclarationSort: true }],
    },
    settings: {
      react: {
        version: "detect",
      },
    },
  },
];
