import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ABUSE_PATTERNS, CRISIS_PATTERNS, detectSafetyConcern } from '@/domain/safety/detect';
import { maskSensitive } from '@/domain/privacy/mask';

import * as server from '../worker/src/shared/safety';
import { maskSensitive as serverMask } from '../worker/src/shared/mask';
import { breaksTone } from '../worker/src/shared/tone';

/** The AI Worker repeats the phone's checks; these fail if the copies drift apart. */

const same = (a: RegExp[], b: RegExp[]) => a.map(String).join('\n') === b.map(String).join('\n');

describe('the server and the phone agree', () => {
  test('on every crisis and abuse pattern', () => {
    expect(same(server.CRISIS_PATTERNS, CRISIS_PATTERNS)).toBe(true);
    expect(same(server.ABUSE_PATTERNS, ABUSE_PATTERNS)).toBe(true);
    for (const text of [
      'I want to die',
      'He checks my phone every night',
      'They haven’t replied since Tuesday',
    ]) {
      expect(server.detectSafetyConcern(text)).toBe(detectSafetyConcern(text));
    }
  });

  test('on what to hide before anything reaches the AI', () => {
    const chat =
      '[10/12/26, 9:41 PM] Riya: call me on +1 555 010 9999\nme: or email sam@example.com, @riya_k or www.example.com/riya';
    expect(serverMask(chat)).toBe(maskSensitive(chat));
    expect(serverMask(chat)).not.toMatch(/Riya|555|sam@|www/i);
  });

  test('on the names to look for and how, line for line', () => {
    const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8');
    const rules = (path: string) => read(path).split('export type Masker')[1];
    expect(read('worker/src/shared/names.ts')).toBe(read('src/domain/privacy/names.ts'));
    expect(rules('worker/src/shared/mask.ts')).toBe(rules('src/domain/privacy/mask.ts'));
  });
});

describe('the server’s tone check', () => {
  test('stops labels and verdicts in what the app says', () => {
    expect(breaksTone(['They might be a narcissist.'], [], '')).toBe(true);
    expect(breaksTone(['You should text them again.'], [], '')).toBe(true);
    expect(breaksTone(['One possibility is they were busy.'], [], '')).toBe(false);
  });

  test('catches "sensitive" verdicts, but not the everyday word', () => {
    for (const line of [
      'You might be too sensitive.',
      'You’re so sensitive.',
      'A bit oversensitive.',
      'Maybe over-sensitive.',
    ]) {
      expect(breaksTone([line], [], '')).toBe(true);
    }
    for (const line of ['This is a sensitive topic.', 'Handing over sensitive details.']) {
      expect(breaksTone([line], [], '')).toBe(false);
    }
  });

  test('lets the person’s own words stand, but no one else’s', () => {
    expect(breaksTone([], ['She called me toxic.'], 'she called me toxic')).toBe(false);
    expect(breaksTone([], ['She is toxic.'], 'she ignored me')).toBe(true);
  });
});
