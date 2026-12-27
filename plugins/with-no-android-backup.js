// @ts-check
const fs = require('node:fs/promises');
const path = require('node:path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const NAME = 'no_backup_rules';

/** Every place Android can copy an app's files from. Leaving one out would include it. */
const DOMAINS = ['root', 'file', 'database', 'sharedpref', 'external'].concat([
  'device_root',
  'device_file',
  'device_database',
  'device_sharedpref',
]);

const excludeAll = DOMAINS.map((domain) => `    <exclude domain="${domain}" path="." />`).join(
  '\n',
);

const RULES = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
${excludeAll}
  </cloud-backup>
  <device-transfer>
${excludeAll}
  </device-transfer>
</data-extraction-rules>
`;

/**
 * Keeps the app's data out of Google's cloud backup and out of transfers to a new phone.
 *
 * `android.allowBackup: false` in app.json turns backups off, but from Android 12 some phones still
 * copy the app's data straight to a new one, so these rules leave everything out of that too.
 * https://developer.android.com/identity/data/autobackup
 *
 * expo-secure-store would set its own rules, so its `configureAndroidBackup` is off in app.json.
 *
 * @param {import('expo/config').ExpoConfig} config
 */
module.exports = function withNoAndroidBackup(config) {
  const withRules = withDangerousMod(config, [
    'android',
    async (mod) => {
      const folder = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      await fs.mkdir(folder, { recursive: true });
      await fs.writeFile(path.join(folder, `${NAME}.xml`), RULES);
      return mod;
    },
  ]);
  return withAndroidManifest(withRules, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    application.$['android:allowBackup'] = 'false';
    application.$['android:dataExtractionRules'] = `@xml/${NAME}`;
    delete application.$['android:fullBackupContent'];
    return mod;
  });
};
