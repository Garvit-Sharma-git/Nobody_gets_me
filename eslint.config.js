// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

/**
 * Clean architecture: dependencies only point inward, toward the domain. See docs/architecture.md.
 * Every import is matched, so each layer lists what it may use and nothing else gets in.
 */
const only = (files, regex, message) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns: [{ regex, message }] }] },
});

const layers = [
  only(
    ['src/domain/**'],
    '^(?!@/domain/)',
    'The domain is plain TypeScript: import only @/domain.',
  ),
  only(
    ['src/application/**'],
    '^(?!@/(domain|application)/)',
    'Use cases import only @/domain and @/application. Reach the phone, storage or AI through a port.',
  ),
  only(
    ['src/infrastructure/**'],
    '^(\\.|@/(?!domain/|application/ports/|infrastructure/))',
    'Infrastructure implements ports: import only @/domain, @/application/ports and packages.',
  ),
  only(
    ['src/composition/**'],
    '^(\\.|@/(app|presentation)/)',
    'The composition root wires the layers together and knows nothing about screens.',
  ),
  only(
    ['src/app/**', 'src/presentation/**'],
    '^(\\.|@/infrastructure/|zustand|zod|firebase|@react-native-google-signin/|@react-native-async-storage/|expo-(crypto|secure-store|notifications|local-authentication|localization|speech|image-picker|file-system|text-extractor))',
    'Screens reach stores, use cases and the phone through @/composition.',
  ),
];

module.exports = defineConfig([
  expoConfig,
  eslintPluginPrettierRecommended,
  ...layers,
  {
    // The AI Worker is its own package, checked with its own `tsc` (npm --prefix worker run typecheck).
    ignores: ['dist/*', 'worker/**'],
  },
]);
