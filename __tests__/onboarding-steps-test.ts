import AsyncStorage from '@react-native-async-storage/async-storage';

import { useOnboardingStore } from '@/composition/stores';
import {
  cleanEmail,
  isAdult,
  isPlausibleBirthYear,
  isRealDay,
  isValidEmail,
  needsBirthDay,
} from '@/domain/account/account';
import { getAppStatus, initialOnboardingData, resumeStep } from '@/domain/onboarding/steps';
import type { OnboardingData } from '@/domain/onboarding/types';
import {
  CONSENT_STILL_VALID_FROM,
  noticeAtLeast,
  PRIVACY_NOTICE_VERSION,
} from '@/domain/privacy/notice';

const at = '2026-12-13T10:00:00.000Z';
const promised: OnboardingData = {
  ...initialOnboardingData,
  adultConfirmedAt: at,
  privacyConsent: { version: 'v2', acceptedAt: at },
  safetyAcknowledgedAt: at,
};
const done: OnboardingData = { ...promised, completedAt: at };

describe('onboarding status', () => {
  test('a new person starts at the promise step, once signed in', () => {
    expect(getAppStatus(initialOnboardingData, 'v2', true)).toBe('onboarding');
    expect(resumeStep(initialOnboardingData, 'v2')).toBe('promise');
  });

  test('after the promise, the optional preferences come next', () => {
    expect(getAppStatus(promised, 'v2', true)).toBe('onboarding');
    expect(resumeStep(promised, 'v2')).toBe('preferences');
  });

  test('the last step finishes onboarding', () => {
    expect(getAppStatus(done, 'v2', true)).toBe('ready');
  });

  test('only a notice that no longer counts sends a returning person back to the promise step', () => {
    expect(getAppStatus(done, 'v3', true)).toBe('onboarding');
    expect(resumeStep(done, 'v3')).toBe('promise');
  });

  test('a returning person who agreed to a notice that still counts goes straight in', () => {
    const agreed = (version: string): OnboardingData => ({
      ...done,
      privacyConsent: { version, acceptedAt: at },
    });
    // The current notice, and the published one before it: no asking again for every change.
    for (const version of [PRIVACY_NOTICE_VERSION, CONSENT_STILL_VALID_FROM]) {
      expect(getAppStatus(agreed(version), CONSENT_STILL_VALID_FROM, true)).toBe('ready');
    }
    // A draft from before the policy was published asks once more.
    for (const version of ['2026-12-24.1-draft', '2026-12-25.1-draft']) {
      expect(getAppStatus(agreed(version), CONSENT_STILL_VALID_FROM, true)).toBe('onboarding');
      expect(resumeStep(agreed(version), CONSENT_STILL_VALID_FROM)).toBe('promise');
    }
  });

  test('notice versions go by date, then number, and a draft comes before its published one', () => {
    expect(noticeAtLeast('2026-12-29.1', '2026-12-28.1')).toBe(true);
    expect(noticeAtLeast('2026-12-28.1', '2026-12-28.1')).toBe(true);
    expect(noticeAtLeast('2026-12-28.10', '2026-12-28.2')).toBe(true);
    expect(noticeAtLeast('2026-12-28.1-draft', '2026-12-28.1')).toBe(false);
    expect(noticeAtLeast('2026-12-28.1', '2026-12-28.1-draft')).toBe(true);
    expect(noticeAtLeast('2026-12-25.1-draft', '2026-12-28.1')).toBe(false);
    expect(noticeAtLeast('2027-01-02.1', '2026-12-28.1')).toBe(true);
  });

  test('the notice people agree to now still counts', () => {
    expect(noticeAtLeast(PRIVACY_NOTICE_VERSION, CONSENT_STILL_VALID_FROM)).toBe(true);
  });

  test('nobody gets past the start without signing in, except to the under-18 screen', () => {
    expect(getAppStatus(done, 'v2', false)).toBe('signed-out');
    expect(getAppStatus({ ...initialOnboardingData, ageBlockedAt: at }, 'v2', false)).toBe(
      'blocked',
    );
  });

  test('someone under 18 is blocked', () => {
    expect(getAppStatus({ ...initialOnboardingData, ageBlockedAt: at }, 'v2', true)).toBe(
      'blocked',
    );
  });
});

describe('accounts', () => {
  const now = new Date(2026, 11, 20);

  test('the month and year settle it for everyone but one month', () => {
    expect(isAdult(2008, 11, null, now)).toBe(true);
    expect(isAdult(1990, 6, null, now)).toBe(true);
    expect(isAdult(2009, 1, null, now)).toBe(false);
    expect(isAdult(2009, 12, null, now)).toBe(false);
    expect(needsBirthDay(2008, 12, now)).toBe(true);
    expect(needsBirthDay(2008, 11, now)).toBe(false);
    expect(needsBirthDay(2009, 1, now)).toBe(false);
  });

  test('in the month they turn 18, only from the birthday itself', () => {
    expect(isAdult(2008, 12, 19, now)).toBe(true);
    expect(isAdult(2008, 12, 20, now)).toBe(true);
    // Still 17 until tomorrow. This used to count as 18.
    expect(isAdult(2008, 12, 21, now)).toBe(false);
    expect(isAdult(2008, 12, 31, now)).toBe(false);
    // Without the day, the answer is no.
    expect(isAdult(2008, 12, null, now)).toBe(false);
  });

  test('born on 29 February, 18 from 1 March', () => {
    expect(isAdult(2008, 2, 29, new Date(2026, 1, 28))).toBe(false);
    expect(isAdult(2008, 2, 29, new Date(2026, 2, 1))).toBe(true);
  });

  test('a day has to be one that month had', () => {
    expect(isRealDay(2008, 2, 29)).toBe(true);
    expect(isRealDay(2009, 2, 29)).toBe(false);
    expect(isRealDay(2008, 6, 31)).toBe(false);
    expect(isRealDay(2008, 12, 31)).toBe(true);
    expect(isRealDay(2008, 12, 0)).toBe(false);
  });

  test('a birth year has to be a real one', () => {
    expect(isPlausibleBirthYear(2001, now)).toBe(true);
    expect(isPlausibleBirthYear(1890, now)).toBe(false);
    expect(isPlausibleBirthYear(2030, now)).toBe(false);
  });

  test('emails are checked for typos and tidied', () => {
    expect(isValidEmail('sam@example.com')).toBe(true);
    expect(isValidEmail('sam@example')).toBe(false);
    expect(isValidEmail('sam example.com')).toBe(false);
    expect(cleanEmail('  Sam@Example.COM ')).toBe('sam@example.com');
  });
});

describe('saved onboarding', () => {
  test('what someone picked before becomes what they’d like help with', async () => {
    await AsyncStorage.setItem(
      'ngm.onboarding',
      JSON.stringify({ state: { ...done, startContext: 'dating' }, version: 1 }),
    );
    await useOnboardingStore.persist.rehydrate();
    expect(useOnboardingStore.getState()).toMatchObject({ completedAt: at, interests: ['dating'] });
    expect(useOnboardingStore.getState()).not.toHaveProperty('startContext');
  });

  test('onboarding saved before support modes starts with none picked', async () => {
    const { supportMode, ...before } = { ...done, interests: ['work'] };
    expect(supportMode).toBeNull();
    await AsyncStorage.setItem('ngm.onboarding', JSON.stringify({ state: before, version: 2 }));
    await useOnboardingStore.persist.rehydrate();
    expect(useOnboardingStore.getState()).toMatchObject({
      completedAt: at,
      interests: ['work'],
      supportMode: null,
    });
  });
});
