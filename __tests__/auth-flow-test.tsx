import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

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
import ExerciseScreen from '@/app/auth/try';
import VerifyEmailScreen from '@/app/auth/verify';
import HelpScreen from '@/app/help';
import NotForYouScreen from '@/app/not-for-you';
import OnboardingLayout from '@/app/onboarding/_layout';
import OnboardingStart from '@/app/onboarding/index';
import PromiseScreen from '@/app/onboarding/promise';
import PrivacyNoticeScreen from '@/app/privacy-notice';
import { auth, logOut } from '@/composition/auth';
import { useOnboardingStore } from '@/composition/stores';
import { onboarding } from '@/composition/use-cases';
import { initialOnboardingData } from '@/domain/onboarding/steps';
import { PRIVACY_NOTICE_VERSION } from '@/domain/privacy/notice';
import { CLEAR_MS, THOUGHTS } from '@/presentation/features/account/components/welcome-scene';
import { EXERCISE } from '@/presentation/features/onboarding/content';

const routes = {
  _layout: RootLayout,
  help: HelpScreen,
  'not-for-you': NotForYouScreen,
  'privacy-notice': PrivacyNoticeScreen,
  'auth/_layout': AuthLayout,
  'auth/index': AuthWelcomeScreen,
  'auth/age': AgeScreen,
  'auth/try': ExerciseScreen,
  'auth/sign-up': SignUpScreen,
  'auth/verify': VerifyEmailScreen,
  'auth/log-in': LogInScreen,
  'auth/reset': ResetPasswordScreen,
  'onboarding/_layout': OnboardingLayout,
  'onboarding/index': OnboardingStart,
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

/** Lets the account writes, which run in the background, land. */
async function settle() {
  for (let tick = 0; tick < 10; tick += 1) {
    await act(async () => {});
  }
}

/** From the first screen through the age step, born in the given month and year. */
async function passAge(month: number, year: string) {
  await fireEvent.press(await screen.findByTestId('auth-create'));
  await act(async () => jest.advanceTimersByTime(CLEAR_MS));
  expect(await screen.findByText('When were you born?')).toBeTruthy();
  expect(screen.getByTestId('age-continue').props.accessibilityState).toMatchObject({
    disabled: true,
  });
  await fireEvent.press(screen.getByTestId(`age-month-${month}`));
  await fireEvent.changeText(screen.getByTestId('age-year'), year);
  await fireEvent.press(screen.getByTestId('age-continue'));
}

/** Past the age step and the exercise, to making the account. */
async function reachSignUp() {
  await passAge(6, '2001');
  await fireEvent.press(await screen.findByTestId('exercise-skip'));
  expect(await screen.findByText('Let’s make this yours.')).toBeTruthy();
}

/** Makes an email account from the sign-up screen. */
async function signUpWithEmail(email = 'sam@example.com') {
  await fireEvent.press(screen.getByTestId('sign-up-with-email'));
  await fireEvent.changeText(await screen.findByTestId('sign-up-email'), email);
  await fireEvent.changeText(screen.getByTestId('sign-up-password'), 'a-good-password');
  await fireEvent.press(screen.getByTestId('sign-up-submit'));
}

/** Logs in from the first screen with an email and password. */
async function logInFromStart(email = 'sam@example.com') {
  await fireEvent.press(await screen.findByTestId('auth-log-in'));
  expect(await screen.findByText('Welcome back')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('log-in-email'), email);
  await fireEvent.changeText(screen.getByTestId('log-in-password'), 'a-good-password');
  await fireEvent.press(screen.getByTestId('log-in-submit'));
}

/** An account that went all the way through onboarding, then logged out of this phone. */
async function finishedThenLoggedOut() {
  await auth.signUp('sam@example.com', 'a-good-password', '2026-01-01T00:00:00.000Z');
  expect(await onboarding.accept(PRIVACY_NOTICE_VERSION)).toBe(true);
  expect(await onboarding.chooseInterests(['work'])).toBe(true);
  expect(await onboarding.chooseSupportMode('listen')).toBe(true);
  expect(await onboarding.finish()).toBe(true);
  await settle();
  await logOut();
  expect(useOnboardingStore.getState()).toMatchObject(initialOnboardingData);
}

describe('accounts', () => {
  test('nobody signed in starts at the hook: three worries, and a way to untangle them', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    expect(await screen.findByText('One text.\nA hundred theories.')).toBeTruthy();
    expect(screen.getByText('Let’s figure out what actually happened.')).toBeTruthy();
    expect(screen.getByTestId('auth-create')).toHaveTextContent('Let’s untangle it');
    expect(screen.getByTestId('auth-log-in')).toHaveTextContent('Already have an account? Log in');
    expect(THOUGHTS).toHaveLength(3);
    expect(screen.getByLabelText(new RegExp(THOUGHTS[0].text))).toBeTruthy();
    expect(screen).toHavePathname('/auth');
  });

  test('untangling pops the thoughts into clarity first, and a second tap changes nothing', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('auth-create'));
    expect(screen).toHavePathname('/auth');
    expect(screen.getByTestId('auth-log-in').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.press(screen.getByTestId('auth-log-in'));

    await act(async () => jest.advanceTimersByTime(CLEAR_MS));
    expect(await screen.findByText('When were you born?')).toBeTruthy();
    // Under a second from the tap, so it never feels like a wait.
    expect(CLEAR_MS).toBeLessThan(1000);
  });

  test('logging in goes straight there, without waiting for the thoughts', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('auth-log-in'));
    expect(await screen.findByText('Welcome back')).toBeTruthy();
  });

  test('the exercise shows a fact and a guess for what they are, and keeps nothing', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await passAge(6, '2001');

    expect(await screen.findByText('What do you actually know?')).toBeTruthy();
    expect(screen.getByText(EXERCISE.situation)).toBeTruthy();
    expect(screen.getByTestId('exercise-continue')).toBeDisabled();

    await fireEvent.press(screen.getByTestId('exercise-ignoring'));
    expect(screen.getByTestId('exercise-feedback')).toHaveTextContent('That’s an assumption.');
    expect(screen.getByText(EXERCISE.feedback.assumed.line)).toBeTruthy();
    expect(screen.getByTestId('exercise-closing')).toHaveTextContent(EXERCISE.closing);

    // Changing the answer is fine, and only the chosen one is explained.
    await fireEvent.press(screen.getByTestId('exercise-no-reply'));
    expect(screen.getAllByTestId('exercise-feedback')).toHaveLength(1);
    expect(screen.getByTestId('exercise-feedback')).toHaveTextContent('That’s a fact.');
    expect(screen.getByTestId('exercise-no-reply')).toBeChecked();
    expect(screen.getByTestId('exercise-ignoring')).not.toBeChecked();

    await fireEvent.press(screen.getByTestId('exercise-continue'));
    expect(await screen.findByText('Let’s make this yours.')).toBeTruthy();
    // Nothing about the exercise is saved anywhere.
    const saved = await AsyncStorage.multiGet(await AsyncStorage.getAllKeys());
    expect(JSON.stringify(saved)).not.toMatch(/ignoring|no-reply|deliberately/);
  });

  test('signing up asks the age first, then an email and password, then onboarding', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await reachSignUp();
    // Email opens only when it's chosen.
    expect(screen.queryByTestId('sign-up-email')).toBeNull();
    expect(screen.getByTestId('continue-google')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sign-up-with-email'));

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
    expect(await screen.findByText('A space to figure things out.')).toBeTruthy();
    expect(auth.user()).toMatchObject({ email: 'sam@example.com' });
    expect(auth.user()?.adultConfirmedAt).not.toBeNull();
  });

  test('a new account always starts onboarding from the beginning', async () => {
    // This phone finished onboarding before, with another account.
    useOnboardingStore.setState({
      adultConfirmedAt: '2026-01-01T00:00:00.000Z',
      privacyConsent: { version: 'old', acceptedAt: '2026-01-01T00:00:00.000Z' },
      safetyAcknowledgedAt: '2026-01-01T00:00:00.000Z',
      completedAt: '2026-01-01T00:00:00.000Z',
    });
    await renderRouter(routes, { initialUrl: '/' });
    await reachSignUp();
    await signUpWithEmail();

    expect(await screen.findByText('A space to figure things out.')).toBeTruthy();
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

  test('someone under 18 can’t get past by logging in another way', async () => {
    useOnboardingStore.setState({
      ...initialOnboardingData,
      ageBlockedAt: '2026-12-19T10:00:00.000Z',
    });
    await auth.continueWithGoogle(null);
    await renderRouter(routes, { initialUrl: '/auth/log-in' });

    expect(await screen.findByText('Come back at 18')).toBeTruthy();
    expect(screen).toHavePathname('/not-for-you');
  });

  test.each(['/auth/try', '/auth/sign-up'])(
    '%s can’t be reached without the age step',
    async (url) => {
      await renderRouter(routes, { initialUrl: url });
      expect(await screen.findByText('When were you born?')).toBeTruthy();
    },
  );

  test('age given at sign-up isn’t asked again, with Google either', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await reachSignUp();
    await fireEvent.press(screen.getByTestId('continue-google'));

    expect(await screen.findByText('A space to figure things out.')).toBeTruthy();
    expect(screen.getByTestId('promise-accept')).toHaveTextContent('I agree');
    expect(screen.queryByText('When were you born?')).toBeNull();
  });

  test('a forgotten password is reset from a link, then the person logs in', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('auth-log-in'));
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
    // This account never gave its age, so onboarding asks before anything else.
    expect(await screen.findByText('When were you born?')).toBeTruthy();
    expect(auth.user()).toMatchObject({ email: 'sam@example.com' });
  });

  test('a finished onboarding stays finished after logging out and back in', async () => {
    await finishedThenLoggedOut();
    await renderRouter(routes, { initialUrl: '/' });
    await logInFromStart();

    expect(await screen.findByTestId('start-session')).toBeTruthy();
    expect(screen).toHavePathname('/');
    expect(useOnboardingStore.getState()).toMatchObject({
      interests: ['work'],
      supportMode: 'listen',
      privacyConsent: { version: PRIVACY_NOTICE_VERSION },
    });
  });

  test('and on a new phone, with nothing kept on it at all', async () => {
    await finishedThenLoggedOut();
    // Everything on the phone is gone; only the account's record is left, as on a server.
    const records = await AsyncStorage.getItem('ngm.demo-records');
    await AsyncStorage.clear();
    await AsyncStorage.setItem('ngm.demo-records', records ?? '{}');
    await renderRouter(routes, { initialUrl: '/' });
    await logInFromStart();

    expect(await screen.findByTestId('start-session')).toBeTruthy();
  });

  test('consent withdrawn on one phone is still withdrawn on the next', async () => {
    await auth.signUp('sam@example.com', 'a-good-password', '2026-01-01T00:00:00.000Z');
    expect(await onboarding.accept(PRIVACY_NOTICE_VERSION)).toBe(true);
    expect(await onboarding.finish()).toBe(true);
    expect(await onboarding.withdraw()).toBe(true);
    await settle();
    await logOut();
    await renderRouter(routes, { initialUrl: '/' });
    await logInFromStart();

    expect(await screen.findByText('Before you continue')).toBeTruthy();
  });

  test('when this phone and the account disagree, logging in takes the account’s', async () => {
    await auth.signUp('sam@example.com', 'a-good-password', '2026-01-01T00:00:00.000Z');
    expect(await onboarding.accept(PRIVACY_NOTICE_VERSION)).toBe(true);
    expect(await onboarding.savePreferences({ interests: ['work'], supportMode: 'decide' })).toBe(
      true,
    );
    expect(await onboarding.finish()).toBe(true);
    await settle();
    // Signed out without clearing the phone, which then says something else.
    await auth.logOut();
    useOnboardingStore.setState({ interests: ['dating'], supportMode: 'listen' });
    await renderRouter(routes, { initialUrl: '/' });
    await logInFromStart();

    expect(await screen.findByTestId('start-session')).toBeTruthy();
    expect(useOnboardingStore.getState()).toMatchObject({
      interests: ['work'],
      supportMode: 'decide',
    });
  });

  test('an account that finished onboarding signs in with Google and goes straight in', async () => {
    await AsyncStorage.setItem(
      'ngm.demo-records',
      JSON.stringify({
        'google@demo.example': {
          adultConfirmedAt: '2026-01-01T00:00:00.000Z',
          privacyConsent: {
            version: PRIVACY_NOTICE_VERSION,
            acceptedAt: '2026-01-01T00:00:00.000Z',
          },
          safetyAcknowledgedAt: '2026-01-01T00:00:00.000Z',
          onboardingCompletedAt: '2026-01-01T00:00:00.000Z',
          interests: ['decisions'],
          supportMode: 'wording',
        },
      }),
    );
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('auth-log-in'));
    await fireEvent.press(await screen.findByTestId('continue-google'));

    expect(await screen.findByTestId('start-session')).toBeTruthy();
    expect(screen.queryByText('When were you born?')).toBeNull();
    expect(auth.user()?.newAccount).toBe(false);
    expect(useOnboardingStore.getState()).toMatchObject({
      interests: ['decisions'],
      supportMode: 'wording',
    });
  });

  test.each(['email', 'google'])(
    'someone under 18 on this phone stays out after logging in with %s',
    async (how) => {
      useOnboardingStore.setState({
        ...initialOnboardingData,
        ageBlockedAt: '2026-12-19T10:00:00.000Z',
      });
      if (how === 'email') {
        await auth.logIn('sam@example.com', 'a-good-password');
      } else {
        await auth.continueWithGoogle('2026-01-01T00:00:00.000Z');
      }
      await renderRouter(routes, { initialUrl: '/' });
      expect(await screen.findByText('Come back at 18')).toBeTruthy();
      expect(screen).toHavePathname('/not-for-you');
    },
  );
});
