import AsyncStorage from '@react-native-async-storage/async-storage';

import { getAppStatus, resumeStep } from '@/features/onboarding/steps';
import { initialOnboardingData, useOnboardingStore } from '@/features/onboarding/store';
import type { OnboardingData } from '@/features/onboarding/types';

const at = '2026-12-13T10:00:00.000Z';
const promised: OnboardingData = {
  ...initialOnboardingData,
  adultConfirmedAt: at,
  privacyConsent: { version: 'v2', acceptedAt: at },
  safetyAcknowledgedAt: at,
};
const done: OnboardingData = { ...promised, completedAt: at };

describe('onboarding status', () => {
  test('a new person starts at the welcome screen', () => {
    expect(getAppStatus(initialOnboardingData, 'v2')).toBe('onboarding');
    expect(resumeStep(initialOnboardingData, 'v2')).toBe('welcome');
  });

  test('after the promise, the optional preferences come next', () => {
    expect(getAppStatus(promised, 'v2')).toBe('onboarding');
    expect(resumeStep(promised, 'v2')).toBe('preferences');
  });

  test('the preferences step finishes onboarding', () => {
    expect(getAppStatus(done, 'v2')).toBe('ready');
  });

  test('a new privacy notice sends a returning person back to the promise step', () => {
    expect(getAppStatus(done, 'v3')).toBe('onboarding');
    expect(resumeStep(done, 'v3')).toBe('promise');
  });

  test('someone under 18 is blocked', () => {
    expect(getAppStatus({ ...initialOnboardingData, ageBlockedAt: at }, 'v2')).toBe('blocked');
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
});
