import { compileModsAsync } from 'expo/config-plugins';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import app from '../app.json';

const withNoAndroidBackup = require('../plugins/with-no-android-backup');

const DOMAINS = [
  'root',
  'file',
  'database',
  'sharedpref',
  'external',
  'device_root',
  'device_file',
  'device_database',
  'device_sharedpref',
];

test('app.json turns Android backups off, and leaves the rules to our plugin', () => {
  expect(app.expo.android.allowBackup).toBe(false);
  expect(app.expo.plugins).toContain('./plugins/with-no-android-backup');
  expect(app.expo.plugins).toContainEqual(['expo-secure-store', { configureAndroidBackup: false }]);
});

test('the rules leave every kind of file out of cloud backups and moves to a new phone', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'ngm-backup-'));
  try {
    const config = withNoAndroidBackup({ name: 'test', slug: 'test', android: {} });
    delete config.mods.android.manifest;
    await compileModsAsync(config, { projectRoot: root, platforms: ['android'] });
    const rules = await readFile(
      path.join(root, 'android/app/src/main/res/xml/no_backup_rules.xml'),
      'utf8',
    );
    for (const section of ['cloud-backup', 'device-transfer']) {
      const inside = rules.split(`<${section}>`)[1].split(`</${section}>`)[0];
      const excluded = [...inside.matchAll(/<exclude domain="(\w+)" path="\." \/>/g)];
      expect(excluded.map((match) => match[1])).toEqual(DOMAINS);
    }
    expect(rules).not.toContain('<include');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
