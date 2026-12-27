const { ENVIRONMENTS, checkEnvironment, environmentName } = require('./config/environments');

/**
 * app.json is the app people have, and production leaves it exactly as it is. A development build is
 * a separate app that sits beside it on a phone, with its own data and its own Firebase project.
 */
module.exports = ({ config }) => {
  const name = environmentName(process.env);
  // A cloud build has every value; other commands read this file without all of them.
  checkEnvironment(name, process.env, {
    complete: name === 'production' && process.env.EAS_BUILD === 'true',
  });
  if (name === 'production') {
    return config;
  }
  const { androidGoogleFile, iosGoogleFile } = ENVIRONMENTS[name];
  return {
    ...config,
    name: `${config.name} (Dev)`,
    scheme: `${config.scheme}-dev`,
    ios: {
      ...config.ios,
      bundleIdentifier: `${config.ios.bundleIdentifier}.dev`,
      googleServicesFile: iosGoogleFile,
    },
    android: {
      ...config.android,
      package: `${config.android.package}.dev`,
      googleServicesFile: androidGoogleFile,
    },
  };
};
