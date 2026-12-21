import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { AccessibilityInfo, Linking } from 'react-native';
import { createGestureController } from 'react-native-gesture-handler/jest-utils';

import TabsLayout from '@/app/(app)/(tabs)/_layout';
import ChatTab from '@/app/(app)/(tabs)/chat';
import HistoryScreen from '@/app/(app)/(tabs)/history';
import HomeScreen from '@/app/(app)/(tabs)/index';
import AppLayout from '@/app/(app)/_layout';
import PlansScreen from '@/app/(app)/plans';
import SettingsScreen from '@/app/(app)/(tabs)/settings';
import RootLayout from '@/app/_layout';
import HelpScreen from '@/app/help';
import NotForYouScreen from '@/app/not-for-you';
import OnboardingLayout from '@/app/onboarding/_layout';
import EveningScreen from '@/app/onboarding/evening';
import HabitScreen from '@/app/onboarding/habit';
import WelcomeScreen from '@/app/onboarding/index';
import PreferencesScreen from '@/app/onboarding/preferences';
import PromiseScreen from '@/app/onboarding/promise';
import ReadyScreen from '@/app/onboarding/ready';
import TryScreen from '@/app/onboarding/try';
import PrivacyNoticeScreen from '@/app/privacy-notice';
import { OPENER } from '@/application/guide/guide-lines';
import { auth } from '@/composition/auth';
import {
  useCallsStore,
  useFeedbackStore,
  useLockStore,
  useOnboardingStore,
  usePlansStore,
  usePreferencesStore,
  useReflectionsStore,
  useSessionStore,
} from '@/composition/stores';
import { sampleReflections } from '@/domain/cards/samples';
import { initialOnboardingData } from '@/domain/onboarding/steps';
import { FREE_SESSIONS_PER_MONTH } from '@/domain/plans/plans';
import { PRIVACY_NOTICE_VERSION } from '@/domain/privacy/notice';
import { SORT_LINES } from '@/presentation/features/onboarding/content';
import { DOUBLE_TAP_MS } from '@/presentation/lib/double-tap';

const routes = {
  _layout: RootLayout,
  help: HelpScreen,
  'not-for-you': NotForYouScreen,
  'privacy-notice': PrivacyNoticeScreen,
  'onboarding/_layout': OnboardingLayout,
  'onboarding/index': WelcomeScreen,
  'onboarding/try': TryScreen,
  'onboarding/promise': PromiseScreen,
  'onboarding/preferences': PreferencesScreen,
  'onboarding/habit': HabitScreen,
  'onboarding/evening': EveningScreen,
  'onboarding/ready': ReadyScreen,
  '(app)/_layout': AppLayout,
  '(app)/(tabs)/_layout': TabsLayout,
  '(app)/(tabs)/index': HomeScreen,
  '(app)/(tabs)/history': HistoryScreen,
  '(app)/(tabs)/chat': ChatTab,
  '(app)/(tabs)/settings': SettingsScreen,
  '(app)/plans': PlansScreen,
};

const at = '2026-01-01T00:00:00.000Z';
/** Everything the promise step records, for the current notice. */
const promised = {
  adultConfirmedAt: at,
  privacyConsent: { version: PRIVACY_NOTICE_VERSION, acceptedAt: at },
  safetyAcknowledgedAt: at,
};

beforeEach(async () => {
  await AsyncStorage.clear();
  // Everyone here has an account; signing up and logging in are tested in auth-flow-test.
  await auth.load();
  await auth.logIn('sam@example.com', 'a-good-password');
  useOnboardingStore.getState().reset();
  usePlansStore.getState().reset();
  useSessionStore.getState().reset();
  usePreferencesStore.getState().reset();
  jest.clearAllMocks();
});

describe('onboarding', () => {
  test('a first-time visitor starts with the hook, and untangles it', async () => {
    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('One text. A hundred theories.')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding');
    await fireEvent.press(screen.getByTestId('welcome-untangle'));
    // It opens the game by itself, once the knot has pulled straight.
    expect(await screen.findByText('Know it, or guessing?')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding/try');
  });

  test('every step, then straight into the first session, with no sign-up', async () => {
    await renderRouter(routes, { initialUrl: '/' });

    await fireEvent.press(await screen.findByTestId('welcome-untangle'));

    expect(await screen.findByText('Know it, or guessing?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('try-known'));
    // The second half of a double tap doesn't sort the next thought unread.
    await fireEvent.press(screen.getByTestId('try-known'));
    expect(screen.getByText(SORT_LINES[0].takeaway)).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(DOUBLE_TAP_MS));
    await fireEvent.press(screen.getByTestId('try-assumed'));
    expect(
      screen.getByText('“On purpose” might be true. The silence is the part you can see.'),
    ).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(DOUBLE_TAP_MS));
    await fireEvent.press(screen.getByTestId('try-assumed'));
    // The first two stay where they were put, and the last one, which was both, is split.
    expect(await screen.findByTestId('try-sorted')).toBeTruthy();
    expect(screen.getByText(/^That last one was both/)).toBeTruthy();
    for (const chip of ['No reply since noon', 'It’s on purpose', 'Left on read']) {
      expect(screen.getByText(chip)).toBeTruthy();
    }
    expect(screen.getByText('They don’t care')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('try-continue'));

    expect(await screen.findByText('Here’s the deal')).toBeTruthy();
    expect(screen.getByLabelText('Not a therapist. No diagnoses, no treatment')).toBeTruthy();
    expect(
      screen.getByLabelText(
        'Not a friend or companion. It helps you think, then you get back to your people',
      ),
    ).toBeTruthy();
    expect(screen.getByLabelText('Not a judge. No verdicts on you or anyone else')).toBeTruthy();
    // Help lines live in Settings and appear by themselves when crisis words come up.
    expect(screen.queryByText(/This isn’t emergency help/)).toBeNull();
    await fireEvent.press(screen.getByTestId('promise-accept'));

    expect(await screen.findByText('What would you like help with?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('interest-friendship'));
    await fireEvent.press(screen.getByTestId('preferences-done'));

    await fireEvent.press(await screen.findByTestId('habit-replay'));
    await fireEvent.press(screen.getByTestId('habit-done'));

    // The evening call is offered, at a time they pick, and set only on a yes.
    expect(await screen.findByText('A call in the evening?')).toBeTruthy();
    expect(usePreferencesStore.getState().eveningCall).toBeNull();
    await fireEvent.press(screen.getByTestId('evening-21-0'));
    expect(screen.getByTestId('evening-yes')).toHaveTextContent(/Call me at 9:00 pm/);
    await fireEvent.press(screen.getByTestId('evening-yes'));

    // The last screen fits what they picked.
    expect(await screen.findByText('Put the 2 a.m. loop on one card.')).toBeTruthy();
    expect(screen.getByLabelText(/^Example card: Left out of plans/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ready-start'));

    await waitFor(() => expect(screen).toHavePathname('/chat'));
    expect(await screen.findByText(OPENER.text)).toBeTruthy();
    const state = useOnboardingStore.getState();
    expect(state.adultConfirmedAt).not.toBeNull();
    expect(state.safetyAcknowledgedAt).not.toBeNull();
    expect(state.privacyConsent?.version).toBe(PRIVACY_NOTICE_VERSION);
    expect(state.interests).toEqual(['friendship']);
    expect(state.openFirstSession).toBe(false);
    expect(usePreferencesStore.getState().eveningCall).toEqual({ hour: 21, minute: 0 });
    // What they usually do is never saved.
    expect(await AsyncStorage.getItem('ngm.onboarding')).not.toContain('replay');
  });

  test('everything but the promise can be skipped, and Home is there too', async () => {
    await renderRouter(routes, { initialUrl: '/onboarding/try' });

    await fireEvent.press(await screen.findByTestId('try-skip'));
    await fireEvent.press(await screen.findByTestId('promise-accept'));
    expect(await screen.findByTestId('preferences-done')).toHaveTextContent('Skip');
    await fireEvent.press(screen.getByTestId('preferences-done'));
    expect(await screen.findByTestId('habit-done')).toHaveTextContent('Skip');
    await fireEvent.press(screen.getByTestId('habit-done'));
    await fireEvent.press(await screen.findByTestId('evening-skip'));
    expect(await screen.findByText('Your turn.')).toBeTruthy();
    expect(usePreferencesStore.getState().eveningCall).toBeNull();
    await fireEvent.press(screen.getByTestId('ready-home'));

    expect(await screen.findByTestId('start-session')).toBeTruthy();
    expect(screen).toHavePathname('/');
    expect(useOnboardingStore.getState().interests).toEqual([]);
  });

  test('someone under 18 is kindly turned away, with helplines', async () => {
    await renderRouter(routes, { initialUrl: '/onboarding/promise' });
    await fireEvent.press(await screen.findByTestId('promise-under-18'));
    // One stray tap can't lock an adult out, and neither can a double tap: it asks again first.
    expect(screen.getByText('Tap again if you’re under 18')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('promise-under-18'));
    expect(useOnboardingStore.getState().ageBlockedAt).toBeNull();
    await act(async () => jest.advanceTimersByTime(DOUBLE_TAP_MS));
    await fireEvent.press(screen.getByTestId('promise-under-18'));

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

    expect(await screen.findByTestId('welcome-untangle')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding');
    // And it works again, every time.
    for (let round = 0; round < 2; round += 1) {
      await fireEvent.press(screen.getByTestId('welcome-untangle'));
      await waitFor(() => expect(screen).toHavePathname('/onboarding/try'));
      await act(async () => router.back());
      expect(screen).toHavePathname('/onboarding');
    }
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
    useOnboardingStore.setState({ ...promised, completedAt: at });
    await renderRouter(routes, { initialUrl: '/' });

    await fireEvent.press(await screen.findByTestId('tab-settings'));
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

    await fireEvent.press(
      await screen.findByLabelText('Private by default. Read the privacy notice'),
    );

    expect(await screen.findByText('Privacy notice')).toBeTruthy();
    expect(screen.getByText('Which AI reads your words')).toBeTruthy();
    expect(screen.getByText(/sent through our server to Anthropic/)).toBeTruthy();
  });

  test('a swipe sorts a thought, and a small or undecided one springs back', async () => {
    await renderRouter(routes, { initialUrl: '/onboarding/try' });
    expect(await screen.findByText('Know it, or guessing?')).toBeTruthy();
    const swipe = (id: string, translationX: number, velocityX = 0) =>
      act(async () => {
        const card = createGestureController(`sort-${id}`);
        card.begin();
        card.activate({ translationX: 0, velocityX: 0 });
        card.update({ translationX, velocityX });
        card.end({ translationX, velocityX });
      });

    await swipe('noon', 40);
    // A long drag, but flicked back toward the middle at the end.
    await swipe('noon', 120, -900);
    expect(screen.queryByText(SORT_LINES[0].takeaway)).toBeNull();

    await swipe('noon', 120);
    expect(await screen.findByText(SORT_LINES[0].takeaway)).toBeTruthy();
    // Short but quick counts too.
    await swipe('purpose', -40, -900);
    expect(await screen.findByText(SORT_LINES[1].takeaway)).toBeTruthy();
    await swipe('seen', 120);
    expect(await screen.findByTestId('try-sorted')).toBeTruthy();
  });

  test('what a tap changed is read out to a screen reader', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    const announced = AccessibilityInfo.announceForAccessibilityWithOptions;

    await fireEvent.press(await screen.findByTestId('welcome-untangle'));
    await fireEvent.press(await screen.findByTestId('try-known'));
    expect(announced).toHaveBeenLastCalledWith(`${SORT_LINES[0].takeaway} ${SORT_LINES[1].text}`, {
      queue: true,
    });
  });

  test('a double tap can’t skip what it came to show, or open a step twice', async () => {
    await renderRouter(routes, { initialUrl: '/' });

    await fireEvent.press(await screen.findByTestId('welcome-untangle'));
    await fireEvent.press(screen.getByTestId('welcome-untangle'));
    expect(await screen.findByText('Know it, or guessing?')).toBeTruthy();
    await act(async () => router.back());
    // One step back is the start, with the knot and its button ready again.
    expect(await screen.findByTestId('welcome-untangle')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding');
  });

  test('a new step ignores taps at first, so a double tap can’t answer it too', async () => {
    await renderRouter(routes, { initialUrl: '/onboarding/promise' });
    const footer = screen.getByTestId('onboarding-footer');
    expect(footer.props.onStartShouldSetResponderCapture()).toBe(true);
    await act(async () => jest.advanceTimersByTime(DOUBLE_TAP_MS));
    expect(footer.props.onStartShouldSetResponderCapture()).toBe(false);
  });

  test('someone who stopped after the promise picks up at the questions, with their picks', async () => {
    useOnboardingStore.setState({ ...promised, interests: ['friendship'] });
    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('What would you like help with?')).toBeTruthy();
    expect(screen.getByTestId('interest-friendship')).toBeChecked();
    expect(screen.getByTestId('interest-dating')).not.toBeChecked();
    expect(screen.getByTestId('preferences-done')).toHaveTextContent('Continue');
  });

  test('where the evening call can’t ring, the step says so and lets them carry on', async () => {
    const Notifications = jest.requireMock('expo-notifications');
    Notifications.getPermissionsAsync.mockResolvedValueOnce({ granted: false });
    Notifications.requestPermissionsAsync.mockResolvedValueOnce({ granted: false });
    useOnboardingStore.setState(promised);
    await renderRouter(routes, { initialUrl: '/onboarding/evening' });

    await fireEvent.press(await screen.findByTestId('evening-yes'));
    expect(await screen.findByTestId('evening-blocked')).toHaveTextContent(
      'Notifications are off for this app.',
    );
    expect(usePreferencesStore.getState().eveningCall).toBeNull();
    await fireEvent.press(screen.getByTestId('evening-continue'));
    expect(await screen.findByTestId('ready-start')).toBeTruthy();
  });

  test('a link straight to a later step goes to the start until the promise is made', async () => {
    await renderRouter(routes, { initialUrl: '/onboarding/ready' });

    expect(await screen.findByTestId('welcome-untangle')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding');
    expect(useOnboardingStore.getState().completedAt).toBeNull();
  });

  test('going back to change an answer changes the last screen', async () => {
    useOnboardingStore.setState(promised);
    await renderRouter(routes, { initialUrl: '/onboarding/habit' });

    const next = async () => {
      await fireEvent.press(screen.getByTestId('habit-done'));
      await fireEvent.press(await screen.findByTestId('evening-skip'));
    };
    const back = async () => {
      await act(async () => router.back());
      await act(async () => router.back());
    };
    await fireEvent.press(await screen.findByTestId('habit-replay'));
    await next();
    expect(await screen.findByText('Put the 2 a.m. loop on one card.')).toBeTruthy();

    await back();
    expect(await screen.findByTestId('habit-replay')).toBeChecked();
    await fireEvent.press(screen.getByTestId('habit-go-quiet'));
    await next();
    expect(await screen.findByText('Find the words. Then decide.')).toBeTruthy();

    // Clearing it counts as well: nothing lingers from before.
    await back();
    await fireEvent.press(await screen.findByTestId('habit-go-quiet'));
    await next();
    expect(await screen.findByText('Your turn.')).toBeTruthy();
  });

  test('with no free sessions left, the first session explains the plans instead', async () => {
    useOnboardingStore.setState(promised);
    for (let used = 0; used < FREE_SESSIONS_PER_MONTH; used += 1) {
      usePlansStore.getState().recordSession();
    }
    await renderRouter(routes, { initialUrl: '/onboarding/ready' });

    await fireEvent.press(await screen.findByTestId('ready-start'));
    await waitFor(() => expect(screen).toHavePathname('/plans'));
    expect(useOnboardingStore.getState().openFirstSession).toBe(false);
  });

  test('a returning person can delete everything instead, and starts again at welcome', async () => {
    useOnboardingStore.setState({
      ...promised,
      privacyConsent: { version: 'an-older-version', acceptedAt: at },
      completedAt: at,
      interests: ['dating'],
    });
    const [card] = sampleReflections();
    useReflectionsStore.setState({
      reflections: [{ ...card, reminder: { at, notificationId: 'n1' } }],
    });
    useFeedbackStore.getState().add({ place: 'card', reason: 'inaccurate', note: 'My words' });
    usePreferencesStore.getState().setRevisitReminders(false);
    useSessionStore.getState().start('Something I never saved');
    await useLockStore.getState().enable('2580', false);
    await renderRouter(routes, { initialUrl: '/' });

    await fireEvent.press(await screen.findByTestId('promise-delete'));
    expect(useReflectionsStore.getState().reflections).toHaveLength(1);
    await act(async () => jest.advanceTimersByTime(DOUBLE_TAP_MS));
    await fireEvent.press(screen.getByTestId('promise-delete'));

    expect(await screen.findByTestId('welcome-untangle')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding');
    expect(useOnboardingStore.getState()).toMatchObject(initialOnboardingData);
    expect(useReflectionsStore.getState().reflections).toEqual([]);
    expect(useCallsStore.getState().calls).toEqual([]);
    expect(useFeedbackStore.getState().items).toEqual([]);
    expect(usePreferencesStore.getState().revisitReminders).toBe(true);
    expect(useSessionStore.getState().text).toBe('');
    await waitFor(() => expect(useLockStore.getState().enabled).toBe(false));
    expect(await SecureStore.getItemAsync('ngm.lock')).toBeNull();
    const Notifications = jest.requireMock('expo-notifications');
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('n1');
  });
});
