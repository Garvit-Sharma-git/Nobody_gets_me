/**
 * Builds the web app for the Firebase project it's about to be published to. Firebase Hosting runs
 * this before a deploy and names the project in GCLOUD_PROJECT, so a development build can't be
 * published to people, or the other way round. A missing or mismatched value stops the deploy.
 */
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { ENVIRONMENTS, checkEnvironment } = require('../config/environments');
const { parseEnvFiles } = require(
  require.resolve('@expo/env', { paths: [require.resolve('expo/package.json')] }),
);

function stop(message) {
  console.error(message);
  process.exit(1);
}

const project = process.env.GCLOUD_PROJECT;
const name = Object.keys(ENVIRONMENTS).find((key) => ENVIRONMENTS[key].firebaseProject === project);
if (!name) {
  stop(`No environment uses the Firebase project "${project}". See docs/environments.md.`);
}

// Each environment's own files only, highest priority first. Expo would let .env.local fill any
// gap in a production build, and a development value could slip in without a word.
const files =
  name === 'production'
    ? ['.env.production.local', '.env.production']
    : ['.env.development.local', '.env.local', '.env.development'];
const { env: fromFiles } = parseEnvFiles(files.map((file) => join(process.cwd(), file)));
const env = { ...fromFiles, ...process.env, APP_ENV: name, EXPO_NO_DOTENV: '1' };

try {
  checkEnvironment(name, env, { complete: true });
} catch (error) {
  stop(error.message);
}

console.log(`Building the web app for ${name} (${project}).`);
// Cleared, so no value baked into an earlier build for the other environment is reused.
const { status } = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--clear'], {
  stdio: 'inherit',
  env,
});
process.exit(status ?? 1);
