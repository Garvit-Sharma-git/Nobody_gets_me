/**
 * The two backends, and the check that keeps them apart. A build is for development unless
 * `APP_ENV=production` says otherwise, and it stops when its values belong to the other one, so a
 * test never lands in people's data and people never land in a test. The AI Worker's own two
 * environments are in worker/wrangler.jsonc. See docs/environments.md.
 */

const ENVIRONMENTS = {
  development: {
    firebaseProject: 'nobody-gets-me-dev',
    androidGoogleFile: './google-services.dev.json',
    iosGoogleFile: './GoogleService-Info.dev.plist',
  },
  production: {
    firebaseProject: 'nobody-gets-me',
    androidGoogleFile: './google-services.json',
    iosGoogleFile: './GoogleService-Info.plist',
  },
};

/** The live AI Worker. Only production may call it. */
const PRODUCTION_AI_HOST = 'nobody-gets-me-ai.nobody-gets-me-ai.workers.dev';

/** Which environment this build is for. A name it doesn't know stops the build. */
function environmentName(env) {
  const name = env.APP_ENV || 'development';
  if (!Object.hasOwn(ENVIRONMENTS, name)) {
    throw new Error(`APP_ENV is "${name}". Use "development" or "production".`);
  }
  return name;
}

function hostOf(address) {
  try {
    return new URL(address).hostname;
  } catch {
    return null;
  }
}

/**
 * Everything wrong with the values for this environment, as plain sentences. Values that aren't set
 * are fine while developing (the app runs its demo sign-in), but `complete` asks for all of them.
 */
function problemsWith(name, env, { complete = false } = {}) {
  const { firebaseProject } = ENVIRONMENTS[name];
  const project = env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const authDomain = env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const ai = env.EXPO_PUBLIC_AI_URL?.trim();
  const problems = [];
  if (project && project !== firebaseProject) {
    problems.push(
      `EXPO_PUBLIC_FIREBASE_PROJECT_ID is "${project}", but ${name} uses "${firebaseProject}".`,
    );
  }
  const other = name === 'production' ? 'development' : 'production';
  if (authDomain?.startsWith(`${ENVIRONMENTS[other].firebaseProject}.`)) {
    problems.push(`EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN belongs to ${other}.`);
  }
  if (ai && (hostOf(ai) === PRODUCTION_AI_HOST) !== (name === 'production')) {
    problems.push(
      name === 'production'
        ? `EXPO_PUBLIC_AI_URL isn't the live AI Worker (${PRODUCTION_AI_HOST}).`
        : 'EXPO_PUBLIC_AI_URL is the live AI Worker. Use the development one, or a local one.',
    );
  }
  if (name === 'production' && env.EXPO_PUBLIC_DEMO_AI === '1') {
    problems.push('EXPO_PUBLIC_DEMO_AI is on. People never get the scripted demo.');
  }
  if (complete) {
    for (const key of [
      'EXPO_PUBLIC_FIREBASE_API_KEY',
      'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
      'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
      'EXPO_PUBLIC_FIREBASE_APP_ID',
      'EXPO_PUBLIC_AI_URL',
    ]) {
      if (!env[key]?.trim()) {
        problems.push(`${key} isn't set.`);
      }
    }
  }
  return problems;
}

/** Stops the build when its values are for the other environment. */
function checkEnvironment(name, env, options) {
  const problems = problemsWith(name, env, options);
  if (problems.length > 0) {
    throw new Error(
      `This is a ${name} build, but its settings don't match:\n` +
        problems.map((problem) => `- ${problem}\n`).join('') +
        'See docs/environments.md.',
    );
  }
}

module.exports = {
  ENVIRONMENTS,
  PRODUCTION_AI_HOST,
  checkEnvironment,
  environmentName,
  problemsWith,
};
