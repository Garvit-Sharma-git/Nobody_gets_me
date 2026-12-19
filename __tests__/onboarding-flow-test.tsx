import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import TabsLayout from '@/app/(app)/(tabs)/_layout';
import HistoryScreen from '@/app/(app)/(tabs)/history';
import HomeScreen from '@/app/(app)/(tabs)/index';
import ChatTab from '@/app/(app)/(tabs)/chat';
import SettingsScreen from '@/app/(app)/settings';
import AppLayout from '@/app/(app)/_layout';
import RootLayout from '@/app/_layout';
import HelpScreen from '@/app/help';
import NotForYouScreen from '@/app/not-for-you';
import OnboardingLayout from '@/app/onboarding/_layout';
import WelcomeScreen from '@/app/onboarding/index';
import PreferencesScreen from '@/app/onboarding/preferences';
import PromiseScreen from '@/app/onboarding/promise';
import PrivacyNoticeScreen from '@/app/privacy-notice';
import { initialOnboardingData, useOnboardingStore } from '@/features/onboarding/store';
import { PRIVACY_NOTICE_VERSION } from '@/features/privacy/notice';

const routes = {
  _layout: RootLayout,
  help: HelpScreen,
  'not-for-you': NotForYouScreen,
  'privacy-notice': PrivacyNoticeScreen,
  'onboarding/_layout': OnboardingLayout,
  'onboarding/index': WelcomeScreen,
  'onboarding/promise': PromiseScreen,
  'onboarding/preferences': PreferencesScreen,
  '(app)/_layout': AppLayout,
  '(app)/(tabs)/_layout': TabsLayout,
  '(app)/(tabs)/index': HomeScreen,
  '(app)/(tabs)/history': HistoryScreen,
  '(app)/(tabs)/chat': ChatTab,
  '(app)/settings': SettingsScreen,
};

beforeEach(async () => {
  await AsyncStorage.clear();
  useOnboardingStore.setState(initialOnboardingData);
});

describe('onboarding', () => {
  test('a first-time visitor starts on the welcome screen, which explains the app', async () => {
    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('Clarity before you react.')).toBeTruthy();
    expect(
      screen.getByLabelText('Step 2: Sort it out. Feelings, facts and assumptions'),
    ).toBeTruthy();
    expect(screen).toHavePathname('/onboarding');
  });

  test('three short screens, then Home, with no sign-up', async () => {
    await renderRouter(routes, { initialUrl: '/' });

    await fireEvent.press(await screen.findByTestId('welcome-continue'));
    expect(await screen.findByText('What to expect')).toBeTruthy();
    expect(screen.getByLabelText('Not a therapist. No diagnoses, no treatment')).toBeTruthy();
    expect(
      screen.getByLabelText(
        'Not a friend or companion. It helps you think, then you get back to your people',
      ),
    ).toBeTruthy();
    expect(screen.getByLabelText('Not a judge. No verdicts on you or anyone else')).toBeTruthy();
    expect(screen.getByText('This isn’t emergency help. In an emergency, call 911.')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('promise-accept'));
    expect(await screen.findByText('What would you like help with?')).toBeTruthy();
    expect(screen.getByText('Skip for now')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('interest-friendship'));
    await fireEvent.press(screen.getByTestId('preferences-done'));

    expect(await screen.findByText('Clarity before you react.')).toBeTruthy();
    expect(screen).toHavePathname('/');
    const state = useOnboardingStore.getState();
    expect(state.adultConfirmedAt).not.toBeNull();
    expect(state.safetyAcknowledgedAt).not.toBeNull();
    expect(state.privacyConsent?.version).toBe(PRIVACY_NOTICE_VERSION);
    expect(state.interests).toEqual(['friendship']);
    // The prompts closest to what they asked for come first.
    expect(screen.getByLabelText('Something feel different in a friendship?')).toBeTruthy();
  });

  test('someone under 18 is kindly turned away, with helplines', async () => {
    await renderRouter(routes, { initialUrl: '/onboarding/promise' });
    await fireEvent.press(await screen.findByTestId('promise-under-18'));

    expect(await screen.findByText('Come back at 18')).toBeTruthy();
    expect(screen).toHavePathname('/not-for-you');
    expect(screen.getByLabelText('Call 988 Lifeline on 9 8 8')).toBeTruthy();
  });

  test('a development build can restart onboarding from the under-18 screen', async () => {
    useOnboardingStore.setState({
      ...initialOnboardingData,
      ageBlockedAt: '2026-12-19T10:00:00.000Z',
    });
    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('Come back at 18')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('dev-restart-onboarding'));

    expect(await screen.findByTestId('welcome-continue')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding');
    expect(useOnboardingStore.getState().ageBlockedAt).toBeNull();
  });

  test('a store build has no way past the under-18 screen', async () => {
    const globals = globalThis as { __DEV__?: boolean };
    const wasDev = globals.__DEV__;
    globals.__DEV__ = false;
    try {
      useOnboardingStore.setState({
        ...initialOnboardingData,
        ageBlockedAt: '2026-12-19T10:00:00.000Z',
      });
      await renderRouter(routes, { initialUrl: '/' });

      expect(await screen.findByText('Come back at 18')).toBeTruthy();
      expect(screen.queryByTestId('dev-restart-onboarding')).toBeNull();
    } finally {
      globals.__DEV__ = wasDev;
    }
  });

  test('a returning person is asked to agree to an updated privacy notice', async () => {
    const at = '2026-01-01T00:00:00.000Z';
    useOnboardingStore.setState({
      ...initialOnboardingData,
      adultConfirmedAt: at,
      privacyConsent: { version: 'an-older-version', acceptedAt: at },
      safetyAcknowledgedAt: at,
      completedAt: at,
    });
    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('Before you continue')).toBeTruthy();
    expect(screen.queryByTestId('promise-under-18')).toBeNull();
    await fireEvent.press(screen.getByTestId('promise-accept'));

    expect(await screen.findByText('Clarity before you react.')).toBeTruthy();
    expect(screen).toHavePathname('/');
  });

  test('help is in Settings, with the lines for this phone’s region', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const at = '2026-12-13T10:00:00.000Z';
    useOnboardingStore.setState({
      ...initialOnboardingData,
      adultConfirmedAt: at,
      privacyConsent: { version: PRIVACY_NOTICE_VERSION, acceptedAt: at },
      safetyAcknowledgedAt: at,
      completedAt: at,
    });
    await renderRouter(routes, { initialUrl: '/' });

    await fireEvent.press(await screen.findByTestId('open-settings'));
    await fireEvent.press(await screen.findByTestId('open-help'));
    expect(await screen.findByLabelText('Text HOME to 7 4 1 7 4 1, Crisis Text Line')).toBeTruthy();
    expect(
      screen.getByLabelText('Call National Domestic Violence Hotline on 1 8 0 0 7 9 9 7 2 3 3'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Call 988 Lifeline on 9 8 8'));

    await waitFor(() => expect(openURL).toHaveBeenCalledWith('tel:988'));
    openURL.mockRestore();
  });

  test('the full privacy notice, naming the AI provider, opens from the promise step', async () => {
    await renderRouter(routes, { initialUrl: '/onboarding/promise' });

    await fireEvent.press(await screen.findByLabelText('Read the privacy notice'));

    expect(await screen.findByText('Privacy notice')).toBeTruthy();
    expect(screen.getByText('Which AI reads your words')).toBeTruthy();
    expect(screen.getByText(/sent through our server to Anthropic/)).toBeTruthy();
  });
});
