import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { ConfigContext, ExpoConfig } from 'expo/config';
import ts from 'typescript';

import appConfig from '../app.config';
import appJson from '../app.json';
import {
  ENVIRONMENTS,
  PRODUCTION_AI_HOST,
  environmentName,
  problemsWith,
} from '../config/environments';
import eas from '../eas.json';

/** Development and production stay apart: nothing shared, and a mixed-up build stops. */

const root = join(__dirname, '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

type Worker = {
  name: string;
  vars: Record<string, string>;
  secrets: { required: string[] };
  d1_databases: { binding: string; database_name: string; database_id?: string }[];
};
const wrangler = ts.parseConfigFileTextToJson('wrangler.jsonc', read('worker/wrangler.jsonc'))
  .config as Worker & {
  env: { production: Worker };
  observability: Record<string, unknown>;
  logpush: boolean;
  preview_urls: boolean;
};
const development: Worker = wrangler;
const production = wrangler.env.production;

describe('the AI Worker', () => {
  test('is live only when production is asked for by name', () => {
    expect(development.name).toBe('nobody-gets-me-ai-dev');
    expect(production.name).toBe('nobody-gets-me-ai');
    expect(PRODUCTION_AI_HOST.startsWith(`${production.name}.`)).toBe(true);
    const { scripts } = JSON.parse(read('worker/package.json'));
    expect(scripts.deploy).not.toContain('production');
    expect(scripts['deploy:production']).toContain('--env production');
  });

  test('keeps the live database, and shares none', () => {
    expect(production.d1_databases).toHaveLength(1);
    expect(production.d1_databases[0]).toMatchObject({
      binding: 'DB',
      database_name: 'nobody-gets-me',
      database_id: '7c71cfbc-b09f-4ee5-a309-986964eb0940',
    });
    const [dev] = development.d1_databases;
    expect(dev.binding).toBe('DB');
    expect(dev.database_name).toBe('nobody-gets-me-dev');
    expect(dev.database_id).not.toBe(production.d1_databases[0].database_id);
  });

  test('accepts only its own Firebase project’s people, as the app does', () => {
    expect(development.vars.FIREBASE_PROJECT_ID).toBe(ENVIRONMENTS.development.firebaseProject);
    expect(production.vars.FIREBASE_PROJECT_ID).toBe(ENVIRONMENTS.production.firebaseProject);
    expect(development.vars.FIREBASE_PROJECT_ID).not.toBe(production.vars.FIREBASE_PROJECT_ID);
  });

  test('takes no web page from the other side', () => {
    const pages = (worker: Worker) => worker.vars.ALLOWED_ORIGINS.split(',');
    expect(pages(production).every((page) => page.startsWith('https://'))).toBe(true);
    expect(pages(production).join()).not.toMatch(/localhost|127\.0\.0\.1|-dev/);
    expect(pages(development).filter((page) => pages(production).includes(page))).toEqual([]);
  });

  test('has every setting in both places, since environments don’t inherit them', () => {
    expect(Object.keys(production.vars).sort()).toEqual(Object.keys(development.vars).sort());
    expect(production.secrets).toEqual(development.secrets);
  });

  test('keeps no secret in its settings file', () => {
    expect(read('worker/wrangler.jsonc')).not.toMatch(/sk-ant-|sk_car_/);
    for (const { vars } of [development, production]) {
      expect(Object.keys(vars).filter((name) => /KEY|SECRET|TOKEN|PASSWORD/.test(name))).toEqual(
        [],
      );
    }
  });
});

describe('the AI Worker’s logs', () => {
  test('leave out Cloudflare’s own line for each request, traces and copies elsewhere', () => {
    expect(wrangler.observability).toEqual({
      enabled: true,
      redact_query_string: true,
      logs: { enabled: true, invocation_logs: false },
      traces: { enabled: false },
      issues: { enabled: false },
    });
    expect(wrangler.logpush).toBe(false);
    expect(wrangler.preview_urls).toBe(false);
    // An environment's own copy would replace these.
    expect(production).not.toHaveProperty('observability');
    expect(production).not.toHaveProperty('logpush');
  });

  test('are written only by log.ts', () => {
    const files = readdirSync(join(root, 'worker/src'), { recursive: true, encoding: 'utf8' });
    const others = files.filter((file) => file.endsWith('.ts') && file !== 'log.ts');
    expect(others.length).toBeGreaterThan(5);
    expect(others.filter((file) => /\bconsole\b/.test(read(`worker/src/${file}`)))).toEqual([]);
  });
});

describe('an app build', () => {
  const configFor = (env: Record<string, string>) => {
    const before = process.env;
    process.env = { NODE_ENV: 'test', ...env };
    try {
      return appConfig({ config: appJson.expo } as unknown as ConfigContext) as ExpoConfig;
    } finally {
      process.env = before;
    }
  };
  const live = {
    EXPO_PUBLIC_FIREBASE_API_KEY: 'key',
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'nobody-gets-me.firebaseapp.com',
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'nobody-gets-me',
    EXPO_PUBLIC_FIREBASE_APP_ID: 'app',
    EXPO_PUBLIC_AI_URL: `https://${PRODUCTION_AI_HOST}`,
  };
  const dev = {
    ...live,
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'nobody-gets-me-dev.firebaseapp.com',
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'nobody-gets-me-dev',
    EXPO_PUBLIC_AI_URL: 'http://localhost:8787',
  };

  test('for people is exactly the app they already have, so their saved data stays', () => {
    expect(configFor({ APP_ENV: 'production', ...live })).toEqual(appJson.expo);
  });

  test('for development is a separate app, with its own Firebase files', () => {
    const config = configFor(dev);
    expect(config.name).toBe('Nobody Gets Me (Dev)');
    expect(config.scheme).toBe('nobodygetsme-dev');
    expect(config.ios?.bundleIdentifier).toBe('com.nobodygetsme.app.dev');
    expect(config.android?.package).toBe('com.nobodygetsme.app.dev');
    expect(config.ios?.googleServicesFile).toBe('./GoogleService-Info.dev.plist');
    expect(config.android?.googleServicesFile).toBe('./google-services.dev.json');
  });

  test('stops when it’s pointed at the other side', () => {
    expect(() => configFor(live)).toThrow(/development build/);
    expect(() => configFor({ ...dev, EXPO_PUBLIC_AI_URL: live.EXPO_PUBLIC_AI_URL })).toThrow(
      /live AI Worker/,
    );
    expect(() => configFor({ APP_ENV: 'production', ...dev })).toThrow(/production build/);
    expect(() => configFor({ APP_ENV: 'staging' })).toThrow(/APP_ENV/);
    expect(problemsWith('production', { ...live, EXPO_PUBLIC_DEMO_AI: '1' })).toHaveLength(1);
    expect(
      problemsWith('production', {
        ...live,
        EXPO_PUBLIC_AI_URL: `https://${PRODUCTION_AI_HOST}.x`,
      }),
    ).toHaveLength(1);
  });

  test('can miss values while developing, but not in a cloud build for people', () => {
    expect(environmentName({})).toBe('development');
    expect(() => configFor({})).not.toThrow();
    expect(() => configFor({ APP_ENV: 'production' })).not.toThrow();
    expect(() => configFor({ APP_ENV: 'production', EAS_BUILD: 'true' })).toThrow(/isn't set/);
  });

  test('knows which side it’s on in every EAS profile', () => {
    const { development: device, preview, production: store } = eas.build;
    expect([device.env.APP_ENV, device.environment]).toEqual(['development', 'development']);
    expect([preview.env.APP_ENV, preview.environment]).toEqual(['development', 'development']);
    expect([store.env.APP_ENV, store.environment]).toEqual(['production', 'production']);
  });
});

describe('Firebase', () => {
  test('goes to development unless production is named', () => {
    const { projects, targets } = JSON.parse(read('.firebaserc'));
    expect(projects).toEqual({
      default: 'nobody-gets-me-dev',
      development: 'nobody-gets-me-dev',
      production: 'nobody-gets-me',
    });
    const sites = (project: string) => Object.values(targets[project].hosting).flat();
    expect(sites('nobody-gets-me')).toEqual(['nobody-gets-me', 'nobody-gets-me-app']);
    expect(
      sites('nobody-gets-me-dev').filter((site) => sites('nobody-gets-me').includes(site)),
    ).toEqual([]);
  });

  test('won’t publish a web app built with the other side’s values, or with gaps', () => {
    const folder = mkdtempSync(join(tmpdir(), 'ngm-env-'));
    // Development values where Expo would let them fill the gaps in a production build.
    writeFileSync(
      join(folder, '.env.local'),
      'EXPO_PUBLIC_FIREBASE_PROJECT_ID=nobody-gets-me-dev\nEXPO_PUBLIC_FIREBASE_API_KEY=dev\n',
    );
    const deployTo = (project: string) =>
      spawnSync(process.execPath, [join(root, 'scripts/build-web-for-deploy.mjs')], {
        cwd: folder,
        env: { NODE_ENV: 'production', PATH: process.env.PATH, GCLOUD_PROJECT: project },
        encoding: 'utf8',
      });
    try {
      const unknown = deployTo('someone-else');
      expect(unknown.status).toBe(1);
      expect(unknown.stderr).toContain('No environment uses');
      const people = deployTo('nobody-gets-me');
      expect(people.status).toBe(1);
      expect(people.stderr).toContain("EXPO_PUBLIC_FIREBASE_API_KEY isn't set.");
      writeFileSync(
        join(folder, '.env.production.local'),
        'EXPO_PUBLIC_FIREBASE_PROJECT_ID=nobody-gets-me-dev\n',
      );
      expect(deployTo('nobody-gets-me').stderr).toContain('but production uses "nobody-gets-me"');
    } finally {
      rmSync(folder, { recursive: true });
    }
  });
});
