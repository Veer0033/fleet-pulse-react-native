const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores(['dist/*', 'ios/*', 'android/*', '.expo/*', 'coverage/*']),
  expoConfig,
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      // Keep the typed-API contract honest: no implicit any escapes.
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
]);
