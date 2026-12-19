// @ts-check
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/**
 * Asks Google Play to download the on-device text recognition model when the app is installed,
 * so the first screenshot is read straight away instead of after a download.
 * https://developers.google.com/ml-kit/vision/text-recognition/v2/android
 *
 * @param {import('expo/config').ExpoConfig} config
 */
module.exports = function withTextRecognitionModel(config) {
  return withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      application,
      'com.google.mlkit.vision.DEPENDENCIES',
      'ocr',
    );
    return mod;
  });
};
