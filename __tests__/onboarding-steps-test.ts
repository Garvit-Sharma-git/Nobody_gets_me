import AsyncStorage from '@react-native-async-storage/async-storage';

import { useOnboardingStore } from '@/composition/stores';
import { cleanEmail, isAdult, isPlausibleBirthYear, isValidEmail } from '@/domain/account/account';
import { getAppStatus, initialOnboardingData, resumeStep } from '@/domain/onboarding/steps';
import type { OnboardingData } from '@/domain/onboarding/types';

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

  test('a new privacy notice sends a returning person back to the promise step', () => {
    expect(getAppStatus(done, 'v3', true)).toBe('onboarding');
    expect(resumeStep(done, 'v3')).toBe('promise');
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

  test('18 or older, counting by birth month', () => {
    expect(isAdult(2008, 12, now)).toBe(true);
    expect(isAdult(2008, 11, now)).toBe(true);
    expect(isAdult(2009, 1, now)).toBe(false);
    expect(isAdult(2009, 12, now)).toBe(false);
    expect(isAdult(1990, 6, now)).toBe(true);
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
