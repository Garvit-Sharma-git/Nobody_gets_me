import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import TabsLayout from '@/app/(app)/(tabs)/_layout';
import HomeScreen from '@/app/(app)/(tabs)/index';
import AppLayout from '@/app/(app)/_layout';
import RootLayout from '@/app/_layout';
import AuthLayout from '@/app/auth/_layout';
import AgeScreen from '@/app/auth/age';
import AuthWelcomeScreen from '@/app/auth/index';
import LogInScreen from '@/app/auth/log-in';
import ResetPasswordScreen from '@/app/auth/reset';
import SignUpScreen from '@/app/auth/sign-up';
import VerifyEmailScreen from '@/app/auth/verify';
import HelpScreen from '@/app/help';
import NotForYouScreen from '@/app/not-for-you';
import OnboardingLayout from '@/app/onboarding/_layout';
import WelcomeScreen from '@/app/onboarding/index';
import PromiseScreen from '@/app/onboarding/promise';
import TryScreen from '@/app/onboarding/try';
import PrivacyNoticeScreen from '@/app/privacy-notice';
import { auth } from '@/composition/auth';
import { useOnboardingStore } from '@/composition/stores';
import { CLEAR_MS } from '@/presentation/features/account/components/welcome-scene';

const routes = {
  _layout: RootLayout,
  help: HelpScreen,
  'not-for-you': NotForYouScreen,
  'privacy-notice': PrivacyNoticeScreen,
  'auth/_layout': AuthLayout,
  'auth/index': AuthWelcomeScreen,
  'auth/age': AgeScreen,
  'auth/sign-up': SignUpScreen,
  'auth/verify': VerifyEmailScreen,
  'auth/log-in': LogInScreen,
  'auth/reset': ResetPasswordScreen,
  'onboarding/_layout': OnboardingLayout,
  'onboarding/index': WelcomeScreen,
  'onboarding/try': TryScreen,
  'onboarding/promise': PromiseScreen,
  '(app)/_layout': AppLayout,
  '(app)/(tabs)/_layout': TabsLayout,
  '(app)/(tabs)/index': HomeScreen,
};

beforeEach(async () => {
  await AsyncStorage.clear();
  useOnboardingStore.getState().reset();
  await auth.load();
  await auth.logOut();
  jest.clearAllMocks();
});

/** Taps a first-screen button, and waits while the thoughts pop into clarity. */
async function leaveWelcome(testID: 'auth-create' | 'auth-log-in') {
  await fireEvent.press(await screen.findByTestId(testID));
  await act(async () => jest.advanceTimersByTime(CLEAR_MS));
}

/** From the first screen through the age step, born in the given month and year. */
async function passAge(month: number, year: string) {
  await leaveWelcome('auth-create');
  expect(await screen.findByText('When were you born?')).toBeTruthy();
  expect(screen.getByTestId('age-continue').props.accessibilityState).toMatchObject({
    disabled: true,
  });
  await fireEvent.press(screen.getByTestId(`age-month-${month}`));
  await fireEvent.changeText(screen.getByTestId('age-year'), year);
  await fireEvent.press(screen.getByTestId('age-continue'));
}

describe('accounts', () => {
  test('nobody signed in starts at the account screen', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    expect(await screen.findByTestId('auth-create')).toBeTruthy();
    expect(screen.getByTestId('auth-log-in')).toBeTruthy();
    expect(screen).toHavePathname('/auth');
  });

  test('a tap pops the thoughts into clarity first, and a second tap changes nothing', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('auth-create'));
    expect(screen).toHavePathname('/auth');
    expect(screen.getByTestId('auth-log-in').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.press(screen.getByTestId('auth-log-in'));

    await act(async () => jest.advanceTimersByTime(CLEAR_MS));
    expect(await screen.findByText('When were you born?')).toBeTruthy();
  });

  test('signing up asks the age first, then an email and password, then onboarding', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await passAge(6, '2001');
    expect(await screen.findByText('Create your account')).toBeTruthy();

    // Mistakes are caught before anything is sent.
    await fireEvent.changeText(screen.getByTestId('sign-up-email'), 'sam@example');
    await fireEvent.changeText(screen.getByTestId('sign-up-password'), 'a-good-password');
    await fireEvent.press(screen.getByTestId('sign-up-submit'));
    expect(await screen.findByText(/doesn’t look quite right/)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('sign-up-email'), ' Sam@Example.com ');
    await fireEvent.changeText(screen.getByTestId('sign-up-password'), 'short');
    await fireEvent.press(screen.getByTestId('sign-up-submit'));
    expect(await screen.findByText(/at least 8 characters/)).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('sign-up-password'), 'a-good-password');
    await fireEvent.press(screen.getByTestId('sign-up-submit'));
    expect(await screen.findByTestId('welcome-untangle')).toBeTruthy();
    expect(auth.user()).toMatchObject({ email: 'sam@example.com' });
    expect(auth.user()?.adultConfirmedAt).not.toBeNull();
  });

  test('a new account always starts onboarding from the beginning', async () => {
    // This phone finished onboarding before, without an account.
    useOnboardingStore.setState({
      adultConfirmedAt: '2026-01-01T00:00:00.000Z',
      privacyConsent: { version: 'old', acceptedAt: '2026-01-01T00:00:00.000Z' },
      safetyAcknowledgedAt: '2026-01-01T00:00:00.000Z',
      completedAt: '2026-01-01T00:00:00.000Z',
    });
    await renderRouter(routes, { initialUrl: '/' });
    await passAge(6, '2001');
    await fireEvent.changeText(await screen.findByTestId('sign-up-email'), 'sam@example.com');
    await fireEvent.changeText(screen.getByTestId('sign-up-password'), 'a-good-password');
    await fireEvent.press(screen.getByTestId('sign-up-submit'));

    expect(await screen.findByTestId('welcome-untangle')).toBeTruthy();
    expect(screen.queryByText('Before you continue')).toBeNull();
    expect(useOnboardingStore.getState().completedAt).toBeNull();
  });

  test('someone under 18 is turned away before giving an email', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await passAge(1, String(new Date().getFullYear() - 15));

    expect(await screen.findByText('Come back at 18')).toBeTruthy();
    expect(auth.user()).toBeNull();
    expect(useOnboardingStore.getState().ageBlockedAt).not.toBeNull();
  });

  test('the sign-up form can’t be reached without the age step', async () => {
    await renderRouter(routes, { initialUrl: '/auth/sign-up' });
    expect(await screen.findByText('When were you born?')).toBeTruthy();
  });

  test('age given at sign-up isn’t asked again on the promise step', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await passAge(3, '1999');
    await fireEvent.press(await screen.findByTestId('continue-google'));
    expect(await screen.findByTestId('welcome-untangle')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('welcome-untangle'));
    await fireEvent.press(await screen.findByText('Skip'));
    expect(await screen.findByText('Here’s the deal')).toBeTruthy();
    expect(screen.getByTestId('promise-accept')).toHaveTextContent('I agree');
    expect(screen.queryByTestId('promise-under-18')).toBeNull();
  });

  test('a forgotten password is reset from a link, then the person logs in', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await leaveWelcome('auth-log-in');
    expect(await screen.findByText('Welcome back')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('log-in-email'), 'sam@example.com');
    await fireEvent.press(screen.getByTestId('log-in-forgot'));

    expect(await screen.findByText('Reset your password')).toBeTruthy();
    expect(screen.getByTestId('reset-email').props.value).toBe('sam@example.com');
    await fireEvent.press(screen.getByTestId('reset-send'));
    expect(await screen.findByText(/a link to set a new password is on its way/)).toBeTruthy();
    expect(auth.user()).toBeNull();

    await fireEvent.press(screen.getByTestId('reset-back'));
    expect(await screen.findByText('Welcome back')).toBeTruthy();
    expect(screen.getByTestId('log-in-email').props.value).toBe('sam@example.com');
    await fireEvent.changeText(screen.getByTestId('log-in-password'), 'a-new-password');
    await fireEvent.press(screen.getByTestId('log-in-submit'));
    expect(await screen.findByTestId('welcome-untangle')).toBeTruthy();
    expect(auth.user()).toMatchObject({ email: 'sam@example.com' });
  });

  test('logging in with an account that didn’t give an age asks on the promise step', async () => {
    await auth.logIn('sam@example.com', 'a-good-password');
    await renderRouter(routes, { initialUrl: '/onboarding/promise' });
    await waitFor(() =>
      expect(screen.getByTestId('promise-accept')).toHaveTextContent('I’m 18 or older'),
    );
    expect(screen.getByTestId('promise-under-18')).toBeTruthy();
  });
});
