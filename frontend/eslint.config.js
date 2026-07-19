import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // The "no setState in useEffect" rule is helpful in theory but fires too
      // aggressively on legitimate initial-mount patterns that this codebase
      // relies on (loading remote data, hydrating from localStorage, etc.).
      'react-hooks/set-state-in-effect': 'off',
      // Fast Refresh works fine in this codebase even when helper hooks /
      // constants are co-located with components. Splitting them out purely
      // for HMR is not justified here.
      'react-refresh/only-export-components': 'off',
    },
  },
])
