import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'src/api/schema.d.ts']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // Underscore-prefixed identifiers are intentionally unused (type anchors,
      // reserved callback params) — matches the convention used across the app.
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      // Hook+component and component+variant-constant files are an intentional
      // workspace pattern (shadcn-style ui/*, feature hook modules, auth
      // guards/session). Splitting a dozen files purely for lint is not worth
      // the churn; fast-refresh granularity loss is accepted.
      'react-refresh/only-export-components': 'off',
      // Sync setState inside effects is used deliberately in several params
      // hooks (URL → state sync) and timers. Keep it visible as a warning
      // rather than an error so lint gates real defects, not this idiom.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
])
