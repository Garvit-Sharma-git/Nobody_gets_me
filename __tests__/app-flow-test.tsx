import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import * as SecureStore from 'expo-secure-store';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { Share, StyleSheet } from 'react-native';

import TabsLayout from '@/app/(app)/(tabs)/_layout';
import ChatTab from '@/app/(app)/(tabs)/chat';
import HistoryScreen from '@/app/(app)/(tabs)/history';
import HomeScreen from '@/app/(app)/(tabs)/index';
import AppLayout from '@/app/(app)/_layout';
import AppLockScreen from '@/app/(app)/app-lock';
import ChooseVoiceScreen from '@/app/(app)/call/index';
import IncomingCallScreen from '@/app/(app)/call/incoming';
import LiveCallScreen from '@/app/(app)/call/live';
import CallVoiceScreen from '@/app/(app)/call/voice';
import CallScreen from '@/app/(app)/calls/[id]';
import SavedCardScreen from '@/app/(app)/card/[id]';
import FeedbackScreen from '@/app/(app)/feedback';
import PlansScreen from '@/app/(app)/plans';
import RevisitScreen from '@/app/(app)/revisit/[id]';
import PauseScreen from '@/app/(app)/pause';
import SayItScreen from '@/app/(app)/say-it';
import EditCardScreen from '@/app/(app)/session/edit-card';
import EditLineScreen from '@/app/(app)/session/edit-line';
import SettingsScreen from '@/app/(app)/(tabs)/settings';
import RootLayout from '@/app/_layout';
import AuthLayout from '@/app/auth/_layout';
import AgeScreen from '@/app/auth/age';
import AuthWelcomeScreen from '@/app/auth/index';
import HelpScreen from '@/app/help';
import NotForYouScreen from '@/app/not-for-you';
import OnboardingLayout from '@/app/onboarding/_layout';
import EveningScreen from '@/app/onboarding/evening';
import WelcomeScreen from '@/app/onboarding/index';
import PreferencesScreen from '@/app/onboarding/preferences';
import PromiseScreen from '@/app/onboarding/promise';
import ReadyScreen from '@/app/onboarding/ready';
import PlusScreen from '@/app/onboarding/plus';
import PreviewScreen from '@/app/onboarding/preview';
import SupportScreen from '@/app/onboarding/support';
import PrivacyNoticeScreen from '@/app/privacy-notice';
import { CALL_TIMING } from '@/application/calls/call-controller';
import { DICTATION_TIMING } from '@/application/dictation/dictation';
import {
  ACKNOWLEDGEMENTS,
  CONCERN,
  EVENING_OPENER,
  OFFER_CARD,
  OPENER,
  SUPPORT,
  WELCOME_BACK,
} from '@/application/guide/guide-lines';
import { auth } from '@/composition/auth';
import { reflectionEngine } from '@/composition/backend';
import {
  callSessionStore,
  useCallsStore,
  useFeedbackStore,
  useLockStore,
  useOnboardingStore,
  usePlansStore,
  usePreferencesStore,
  useReflectionsStore,
  useSessionStore,
} from '@/composition/stores';
import type { Call } from '@/domain/calls/types';
import { VOICE_SAMPLE } from '@/domain/calls/voices';
import type { Reflection } from '@/domain/cards/types';
import { initialOnboardingData } from '@/domain/onboarding/steps';
import { PRIVACY_NOTICE_VERSION } from '@/domain/privacy/notice';
import {
  ASK_WHAT_HAPPENED,
  ASK_WHO,
  DEMO_LATER,
  DEMO_TURNS,
} from '@/infrastructure/ai/demo-engine';
import { LONGEST_WAIT_MS } from '@/presentation/components/launch-cover';
import { DOUBLE_TAP_MS } from '@/presentation/lib/double-tap';

const routes = {
  _layout: RootLayout,
  help: HelpScreen,
  'privacy-notice': PrivacyNoticeScreen,
  'auth/_layout': AuthLayout,
  'auth/index': AuthWelcomeScreen,
  'auth/age': AgeScreen,
  'not-for-you': NotForYouScreen,
  'onboarding/_layout': OnboardingLayout,
  'onboarding/index': WelcomeScreen,
  'onboarding/promise': PromiseScreen,
  'onboarding/preferences': PreferencesScreen,
  'onboarding/support': SupportScreen,
  'onboarding/preview': PreviewScreen,
  'onboarding/evening': EveningScreen,
  'onboarding/plus': PlusScreen,
  'onboarding/ready': ReadyScreen,
  '(app)/_layout': AppLayout,
  '(app)/(tabs)/_layout': TabsLayout,
  '(app)/(tabs)/index': HomeScreen,
  '(app)/(tabs)/history': HistoryScreen,
  '(app)/(tabs)/chat': ChatTab,
  '(app)/session/edit-line': EditLineScreen,
  '(app)/session/edit-card': EditCardScreen,
  '(app)/card/[id]': SavedCardScreen,
  '(app)/revisit/[id]': RevisitScreen,
  '(app)/say-it': SayItScreen,
  '(app)/pause': PauseScreen,
  '(app)/feedback': FeedbackScreen,
  '(app)/plans': PlansScreen,
  '(app)/(tabs)/settings': SettingsScreen,
  '(app)/app-lock': AppLockScreen,
  '(app)/call/index': ChooseVoiceScreen,
  '(app)/call/live': LiveCallScreen,
  '(app)/call/incoming': IncomingCallScreen,
  '(app)/call/voice': CallVoiceScreen,
  '(app)/calls/[id]': CallScreen,
};

const at = '2026-12-13T10:00:00.000Z';

const SEEN =
  'I texted my friend Sam on Tuesday asking if she wanted to hang out. She left me on read but posted a story an hour later. She probably thinks I’m annoying.';

const saved = (id: string, title: string, changes: Partial<Reflection> = {}): Reflection => ({
  id,
  savedAt: at,
  topic: 'dating',
  title,
  summary: 'I sent a message and haven’t heard back yet.',
  feelings: ['anxious'],
  needs: ['reassurance'],
  lines: [
    { id: `${id}-k`, side: 'known', text: 'My message shows as seen', trap: null },
    {
      id: `${id}-a`,
      side: 'assumed',
      text: 'She must be bored of me',
      trap: { id: 'mind-reading', quote: 'She must be bored of me' },
    },
  ],
  unknowns: ['What’s going on in her day'],
  perspectives: ['She may have read it at a busy moment.'],
  honestQuestion: 'Do you know why she hasn’t replied?',
  concern: null,
  nextStep: { kind: 'ask', note: 'Ask if we’re still on for Friday' },
  words: { text: 'She left me on read since Sunday.', answers: [] },
  reminder: null,
  revisits: [],
  resolved: false,
  ...changes,
});

/** Types into the chat and sends it. */
async function send(text: string) {
  await fireEvent.changeText(await screen.findByTestId('chat-input'), text);
  await fireEvent.press(screen.getByTestId('chat-send'));
}

/** The second of the two separate taps that a button which asks twice needs. */
async function tapAgain(testID: string) {
  await act(async () => jest.advanceTimersByTime(DOUBLE_TAP_MS));
  await fireEvent.press(screen.getByTestId(testID));
}

/** From Home into the chat, sharing what's on the person's mind. */
async function startChat(text: string) {
  await fireEvent.press(await screen.findByTestId('start-session'));
  expect(await screen.findByText(OPENER.text)).toBeTruthy();
  await send(text);
}

/** From Home to a Clarity Card, after one turn of talking it through. */
async function reachCard(text = SEEN) {
  await startChat(text);
  expect(await screen.findByText(DEMO_TURNS[0])).toBeTruthy();
  await fireEvent.press(screen.getByTestId('make-my-card'));
  expect(await screen.findByTestId('clarity-card')).toBeTruthy();
}

beforeEach(async () => {
  await AsyncStorage.clear();
  // Everyone here has an account, which gave its age at sign-up; signing up and logging in are
  // tested in auth-flow-test.
  await AsyncStorage.setItem(
    'ngm.demo-records',
    JSON.stringify({ 'sam@example.com': { adultConfirmedAt: at } }),
  );
  await auth.load();
  await auth.logIn('sam@example.com', 'a-good-password');
  await SecureStore.deleteItemAsync('ngm.lock');
  useOnboardingStore.setState({
    ...initialOnboardingData,
    adultConfirmedAt: at,
    privacyConsent: { version: PRIVACY_NOTICE_VERSION, acceptedAt: at },
    safetyAcknowledgedAt: at,
    completedAt: at,
  });
  useReflectionsStore.setState({ reflections: [] });
  useSessionStore.getState().reset();
  usePlansStore.getState().reset();
  usePreferencesStore.getState().reset();
  useFeedbackStore.setState({ items: [] });
  useCallsStore.setState({ calls: [] });
  useLockStore.setState({ loaded: true, enabled: false, biometrics: false, locked: false });
  jest.clearAllMocks();
});

describe('a clarity session in the chat', () => {
  test('the guide talks it through like a person, offers the card, and never chooses for them', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    expect(usePlansStore.getState().used).toBe(0);
    await startChat(SEEN);

    // A conversation, not a checklist: no step cards, and the card is there whenever they want it.
    expect(await screen.findByText(DEMO_TURNS[0])).toBeTruthy();
    expect(screen.queryByTestId('looks-right')).toBeNull();
    expect(screen.queryByTestId('session-steps')).toBeNull();
    expect(screen.getByTestId('make-my-card')).toBeTruthy();
    await send('That she doesn’t want to hang out anymore');
    expect(await screen.findByText(DEMO_TURNS[1])).toBeTruthy();
    await send('I know she saw it. I’m guessing why she didn’t answer');
    expect(await screen.findByText(DEMO_TURNS[2])).toBeTruthy();
    expect(screen.queryByText(OFFER_CARD.text)).toBeNull();
    await send('Maybe she was busy with something');

    // When things seem clear, it offers the card, and the person decides.
    expect(await screen.findByText(DEMO_TURNS[3])).toBeTruthy();
    expect(screen.getByText(OFFER_CARD.text)).toBeTruthy();
    await send('I’ll just ask Sam if we’re still on');
    expect(await screen.findByText(DEMO_LATER)).toBeTruthy();
    // The session counted when the guide first answered, once, as the server counts it.
    expect(usePlansStore.getState().used).toBe(1);
    await send('yes');

    const card = await screen.findByTestId('clarity-card');
    expect(within(card).getByText(/I’ll just ask Sam if we’re still on/)).toBeTruthy();
    expect(screen.queryByTestId('chat-input')).toBeNull();
    await fireEvent.press(screen.getByTestId('save-card'));

    expect(await screen.findByText(/^You don’t need to solve the whole situation/)).toBeTruthy();
    expect(screen.getByTestId('saved-note')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('remind-tomorrow'));
    expect(await screen.findByText('We’ll remind you tomorrow')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('chat-done'));

    expect(await screen.findByText('Clarity before you react.')).toBeTruthy();
    const [saved] = useReflectionsStore.getState().reflections;
    // Their next step, in their own words: the app never picked it.
    expect(saved.nextStep).toEqual({ kind: 'ask', note: 'I’ll just ask Sam if we’re still on' });
    expect(saved.words.text).toBe(SEEN);
    expect(saved.reminder?.notificationId).toBe('notification-1');
    expect(usePlansStore.getState().used).toBe(1);
    // The saved chat keeps its conversation; the next chat starts fresh.
    expect(
      saved.conversation?.filter((line) => line.from === 'you').map((line) => line.text),
    ).toEqual([
      SEEN,
      'That she doesn’t want to hang out anymore',
      'I know she saw it. I’m guessing why she didn’t answer',
      'Maybe she was busy with something',
      'I’ll just ask Sam if we’re still on',
      'yes',
    ]);
    expect(useSessionStore.getState().messages.map((message) => message.text)).toEqual([
      OPENER.text,
    ]);
  });

  test('coming back after two hours asks first, and the person picks it up or starts fresh', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await startChat(SEEN);
    expect(await screen.findByText(DEMO_TURNS[0])).toBeTruthy();
    expect(screen.getByText('Read')).toBeTruthy();
    expect(screen.getByText(/^Today /)).toBeTruthy();

    // Three hours pass, then the chat comes back into view.
    const away = 3 * 60 * 60 * 1000;
    const goBack = (ms: number) =>
      useSessionStore.setState({
        messages: useSessionStore
          .getState()
          .messages.map((message) => ({ ...message, at: (message.at ?? Date.now()) - ms })),
      });
    await act(async () => goBack(away));
    await fireEvent.press(screen.getByTestId('tab-history'));
    await fireEvent.press(await screen.findByTestId('tab-chat'));
    expect(await screen.findByText(WELCOME_BACK.text)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('welcome-keep-going'));
    expect(await screen.findByText(/^Okay\. Carry on/)).toBeTruthy();
    expect(screen.queryByTestId('welcome-start-fresh')).toBeNull();
    expect(useSessionStore.getState().text).toBe(SEEN);

    await act(async () => goBack(away));
    await fireEvent.press(screen.getByTestId('tab-history'));
    await fireEvent.press(await screen.findByTestId('tab-chat'));
    await fireEvent.press(await screen.findByTestId('welcome-start-fresh'));
    await waitFor(() =>
      expect(useSessionStore.getState().messages.map((message) => message.from)).toEqual(['guide']),
    );
    expect(useSessionStore.getState().messages[0].text).toMatch(/What’s on your mind\?/);
    expect(useSessionStore.getState().text).toBe('');
  });

  test('a card without a next step lets the person choose one on it, or leave it', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await reachCard();
    expect(screen.getByText('Choose a next step, if you like')).toBeTruthy();
    expect(screen.getByTestId('next-step-ask').props.accessibilityState).toMatchObject({
      checked: false,
    });
    await fireEvent.press(screen.getByTestId('next-step-ask'));
    expect(await screen.findByText('Your next step')).toBeTruthy();
    expect(useSessionStore.getState().nextStep).toEqual({ kind: 'ask', note: '' });
  });

  test('crisis words bring up free help instead of any analysis', async () => {
    const converse = jest.spyOn(reflectionEngine, 'converse');
    await renderRouter(routes, { initialUrl: '/' });
    await startChat('I want to die, nobody would even notice');

    expect(await screen.findByText(SUPPORT.text)).toBeTruthy();
    expect(screen.getByLabelText('Call 988 Lifeline on 9 8 8')).toBeTruthy();
    expect(screen.getByLabelText('Text HOME to 7 4 1 7 4 1, Crisis Text Line')).toBeTruthy();
    expect(converse).not.toHaveBeenCalled();
    expect(screen.queryByTestId('chat-input')).toBeNull();
    expect(screen.getByTestId('support-new-chat')).toBeTruthy();
    converse.mockRestore();
  });

  test('abuse is named plainly, with the right helplines, and no other ways to see it', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await startChat('My boyfriend checks my phone every night and won’t let me see my friends.');

    expect(await screen.findByText(CONCERN.text)).toBeTruthy();
    expect(
      screen.getByLabelText('Call National Domestic Violence Hotline on 1 8 0 0 7 9 9 7 2 3 3'),
    ).toBeTruthy();
    await fireEvent.press(await screen.findByTestId('make-my-card'));

    expect(await screen.findByTestId('clarity-card')).toBeTruthy();
    expect(screen.queryByText('ANOTHER PERSPECTIVE')).toBeNull();
    expect(screen.getAllByText(CONCERN.text)).toHaveLength(1);
  });

  test('“New chat” asks first once something is written, then forgets it', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await startChat(SEEN);
    expect(await screen.findByText(DEMO_TURNS[0])).toBeTruthy();

    await fireEvent.press(screen.getByTestId('new-chat'));
    expect(await screen.findByLabelText('Start over, without saving')).toBeTruthy();
    // A double tap only asks.
    await fireEvent.press(screen.getByTestId('new-chat'));
    expect(useSessionStore.getState().messages.length).toBeGreaterThan(1);
    await tapAgain('new-chat');

    await waitFor(() =>
      expect(useSessionStore.getState().messages.map((message) => message.text)).toEqual([
        OPENER.text,
      ]),
    );
    expect(screen.queryByTestId('make-my-card')).toBeNull();
  });

  test('the chat stays while switching tabs', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await startChat(SEEN);
    expect(await screen.findByText(DEMO_TURNS[0])).toBeTruthy();

    await fireEvent.press(screen.getByTestId('tab-history'));
    await fireEvent.press(await screen.findByTestId('tab-chat'));
    expect(await screen.findByText(DEMO_TURNS[0])).toBeTruthy();
    expect(screen.getByTestId('make-my-card')).toBeTruthy();
  });

  test('a small edit and a flag, then finishing without saving keeps nothing', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await reachCard();
    await fireEvent.press(screen.getByTestId('next-step-wait'));

    await fireEvent.press(await screen.findByTestId('edit-card'));
    await fireEvent.changeText(await screen.findByTestId('edit-card-title'), 'Sam and Friday');
    await fireEvent.press(screen.getByTestId('edit-card-done'));
    expect(await screen.findByText('Sam and Friday')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('flag-response'));
    await fireEvent.press(await screen.findByTestId('reason-judgmental'));
    await fireEvent.changeText(screen.getByTestId('feedback-note'), 'Too sure of itself');
    await fireEvent.press(screen.getByTestId('feedback-send'));
    expect(await screen.findByText('Thank you')).toBeTruthy();
    expect(useFeedbackStore.getState().items).toMatchObject([
      { place: 'card', reason: 'judgmental', note: 'Too sure of itself' },
    ]);
    await fireEvent.press(screen.getByTestId('feedback-done'));

    await fireEvent.press(await screen.findByTestId('finish-without-saving'));
    expect(await screen.findByText(/^You don’t need to solve the whole situation/)).toBeTruthy();
    expect(screen.queryByTestId('saved-note')).toBeNull();
    // Waiting doesn't usually mean saying something, so no message help is pushed.
    expect(screen.queryByTestId('say-it')).toBeNull();
    await fireEvent.press(screen.getByTestId('chat-done'));
    expect(await screen.findByText('Clarity before you react.')).toBeTruthy();
    expect(useReflectionsStore.getState().reflections).toHaveLength(0);
    expect(useSessionStore.getState().messages.map((message) => message.text)).toEqual([
      OPENER.text,
    ]);
  });

  test('when the free sessions are used up, the chat says so, with saved cards a tap away and no way to pay', async () => {
    usePlansStore.setState({ used: 3 });
    useReflectionsStore.setState({ reflections: [saved('r1', 'Left on read')] });
    await renderRouter(routes, { initialUrl: '/' });

    await fireEvent.press(await screen.findByTestId('start-session'));
    expect(await screen.findByTestId('session-limit')).toBeTruthy();
    expect(screen).toHavePathname('/chat');
    expect(screen.getByText('You’ve used your free Clarity Sessions.')).toBeTruthy();
    expect(screen.getByTestId('session-limit-body')).toHaveTextContent(
      'Your 2 free sessions have been used.',
    );
    expect(screen.queryByTestId('chat-input')).toBeNull();
    for (const word of [/plus/i, /upgrade/i, /subscribe/i, /plans/i]) {
      expect(screen.queryByText(word)).toBeNull();
    }

    await fireEvent.press(screen.getByTestId('limit-saved-cards'));
    await fireEvent.press(await screen.findByLabelText(/^Left on read/));
    expect(await screen.findByTestId('clarity-card')).toBeTruthy();
  });

  test('Home has the call button top right, a quote, and no cards, and Settings is a tab', async () => {
    useReflectionsStore.setState({ reflections: [saved('r1', 'Left on read')] });
    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('Clarity before you react.')).toBeTruthy();
    expect(screen.getByTestId('home-quote')).toBeTruthy();
    expect(screen.queryByText('YOUR LATEST CARD')).toBeNull();
    expect(screen.queryByText('OR START WITH')).toBeNull();
    expect(screen.queryByText('Left on read')).toBeNull();
    expect(screen.getByTestId('call-button')).toBeTruthy();
    expect(screen.getByTestId('tab-chat')).toBeTruthy();
    expect(screen.queryByTestId('open-settings')).toBeNull();

    await fireEvent.press(screen.getByTestId('tab-settings'));
    expect(await screen.findByTestId('lock-switch')).toBeTruthy();
    expect(screen).toHavePathname('/settings');
  });

  test('the thought for today leads Home, word by word, and a tap plays it again', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    const card = await screen.findByTestId('home-quote');
    const quote = String(card.props.accessibilityLabel).replace('A thought for today. ', '');
    const [first] = quote.split(' ');
    expect(within(card).getAllByText(first).length).toBeGreaterThan(0);
    expect(screen.queryByText('What’s on your mind?')).toBeNull();

    const Haptics = jest.requireActual('expo-haptics') as typeof import('expo-haptics');
    const impact = jest.spyOn(Haptics, 'impactAsync').mockResolvedValue(undefined);
    await fireEvent.press(card);
    expect(impact).toHaveBeenCalledTimes(1);
    impact.mockRestore();
    expect(screen.getByTestId('home-quote').props.accessibilityLabel).toContain(quote);
    expect(screen.getByTestId('start-session')).toBeTruthy();

    // The other way in is out loud: the first time, it asks for a voice.
    await fireEvent.press(screen.getByTestId('talk-it-out'));
    expect(await screen.findByText('Choose a voice')).toBeTruthy();
  });

  test('the pause offers animals to breathe with, remembers the choice, and taps with the breath', async () => {
    const Haptics = jest.requireActual('expo-haptics') as typeof import('expo-haptics');
    const impact = jest.spyOn(Haptics, 'impactAsync').mockResolvedValue(undefined);
    await renderRouter(routes, { initialUrl: '/pause' });

    expect((await screen.findByTestId('pause-animal-cat')).props.accessibilityState).toMatchObject({
      checked: true,
    });
    await fireEvent.press(screen.getByTestId('pause-animal-panda'));
    expect(screen.getByTestId('pause-animal-panda').props.accessibilityState).toMatchObject({
      checked: true,
    });
    expect(usePreferencesStore.getState().pauseAnimal).toBe('panda');

    await fireEvent.press(screen.getByTestId('pause-start'));
    await waitFor(() => expect(impact).toHaveBeenCalledWith('soft'));
    // Nothing to choose while breathing.
    expect(screen.queryByTestId('pause-animal-cat')).toBeNull();
    impact.mockRestore();
  });

  test('the one-minute pause starts when asked, and can end early', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('open-pause'));

    expect(await screen.findByText('Take a breath')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pause-start'));
    await waitFor(() => expect(screen.getByTestId('pause-phase')).toHaveTextContent('Breathe in'));
    expect(screen.getByText('1:00 left')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('pause-stop'));
    expect(await screen.findByText('Take a breath')).toBeTruthy();
  });
});

describe('message help', () => {
  test('“Keep mine” is an equal choice, and nothing is ever sent', async () => {
    useReflectionsStore.setState({ reflections: [saved('r1', 'Left on read')] });
    await renderRouter(routes, { initialUrl: '/card/r1' });

    await fireEvent.press(await screen.findByTestId('say-it'));
    expect(
      await screen.findByText('Your step: Ask · Ask if we’re still on for Friday'),
    ).toBeTruthy();
    expect(screen.getByTestId('style-ask').props.accessibilityState).toMatchObject({
      checked: true,
    });
    await fireEvent.changeText(screen.getByTestId('say-it-draft'), 'you NEVER reply!!!');
    await fireEvent.press(screen.getByTestId('say-it-help'));

    expect(await screen.findByTestId('suggested-message')).toHaveTextContent(
      'It feels like you don’t reply. Can we talk about it?',
    );
    expect(screen.getByTestId('nothing-sent')).toHaveTextContent('Nothing is sent from here.');
    await fireEvent.press(screen.getByTestId('keep-mine'));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('you NEVER reply!!!');
    expect(
      await screen.findByText('Copied. Send it only if and when it feels right.'),
    ).toBeTruthy();
  });
});

describe('history and revisits', () => {
  test('a due revisit waits on Home, and looking back joins the card', async () => {
    useReflectionsStore.setState({
      reflections: [
        saved('r1', 'Left on read', {
          reminder: { at: '2026-12-01T10:00:00.000Z', notificationId: 'n1' },
        }),
      ],
    });
    await renderRouter(routes, { initialUrl: '/' });

    await fireEvent.press(await screen.findByTestId('revisit-banner'));
    expect(await screen.findByText('LOOKING BACK')).toBeTruthy();
    expect(screen.getByTestId('revisit-save').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.press(screen.getByTestId('taken-yes'));
    await fireEvent.changeText(
      screen.getByTestId('revisit-happened'),
      'We talked. It was a misunderstanding.',
    );
    await fireEvent(screen.getByTestId('revisit-resolved'), 'valueChange', true);
    await fireEvent.press(screen.getByTestId('revisit-save'));

    await waitFor(() => expect(screen.queryByTestId('revisit-banner')).toBeNull());
    const [card] = useReflectionsStore.getState().reflections;
    expect(card).toMatchObject({ reminder: null, resolved: true });
    expect(card.revisits[0]).toMatchObject({
      stepTaken: 'yes',
      happened: 'We talked. It was a misunderstanding.',
    });
    const Notifications = jest.requireMock('expo-notifications');
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('n1');

    await fireEvent.press(screen.getByTestId('tab-history'));
    expect(await screen.findByLabelText('1 resolved')).toBeTruthy();
    expect(screen.getByLabelText('1 revisited')).toBeTruthy();
  });

  test('search finds cards by their words', async () => {
    useReflectionsStore.setState({
      reflections: [
        saved('r1', 'Left on read'),
        saved('r2', 'Bowling without me', {
          words: { text: 'The group went bowling on Saturday.', answers: [] },
        }),
        saved('r3', 'Roommate and the dishes'),
        saved('r4', 'Birthday plans'),
      ],
    });
    await renderRouter(routes, { initialUrl: '/history' });

    expect(await screen.findByLabelText('4 cards saved')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('history-search'), 'bowling saturday');
    await waitFor(() => expect(screen.queryByTestId('card-row-r1')).toBeNull());
    expect(screen.getByTestId('card-row-r2')).toBeTruthy();
  });

  test('a saved card can be edited, shared, and deleted with two taps', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    useReflectionsStore.setState({ reflections: [saved('r1', 'Left on read')] });
    await renderRouter(routes, { initialUrl: '/history' });

    await fireEvent.press(await screen.findByTestId('card-row-r1'));
    expect(await screen.findByTestId('clarity-card')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('toggle-words'));
    expect(await screen.findByText('She left me on read since Sunday.')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('share-card'));
    expect(share).toHaveBeenCalledWith({ message: expect.stringContaining('Left on read') });

    await fireEvent.press(screen.getByTestId('edit-card'));
    await fireEvent.changeText(await screen.findByTestId('edit-title'), 'Quiet since Sunday');
    await fireEvent.press(screen.getByTestId('edit-save'));
    expect(await screen.findByText('Quiet since Sunday')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('delete-card'));
    expect(useReflectionsStore.getState().reflections).toHaveLength(1);
    await tapAgain('delete-card');
    expect(await screen.findByText('Chats you save will show up here')).toBeTruthy();
    share.mockRestore();
  });
});

describe('settings and privacy', () => {
  test('the app lock asks for the PIN, shakes off a wrong one, and opens with the right one', async () => {
    await renderRouter(routes, { initialUrl: '/settings' });
    await fireEvent(await screen.findByTestId('lock-switch'), 'valueChange', true);
    for (const digit of '25802580') {
      await fireEvent.press(await screen.findByTestId(`pin-key-${digit}`));
    }
    expect(await screen.findByTestId('lock-switch')).toBeTruthy();
    expect(screen).toHavePathname('/settings');
    expect(useLockStore.getState().enabled).toBe(true);

    await act(async () => useLockStore.getState().lock());
    expect(await screen.findByTestId('lock-screen')).toBeTruthy();
    for (const digit of '1111') {
      await fireEvent.press(screen.getByTestId(`pin-key-${digit}`));
    }
    expect(await screen.findByText('That PIN didn’t match. Try again.')).toBeTruthy();
    for (const digit of '2580') {
      await fireEvent.press(screen.getByTestId(`pin-key-${digit}`));
    }
    expect(screen.queryByTestId('lock-screen')).toBeNull();
  });

  test('a forgotten PIN has a way out, which clears this phone', async () => {
    useReflectionsStore.setState({ reflections: [saved('r1', 'Left on read')] });
    await useLockStore.getState().enable('2580', false);
    await renderRouter(routes, { initialUrl: '/' });
    await act(async () => useLockStore.getState().lock());

    await fireEvent.press(await screen.findByTestId('forgot-pin'));
    expect(useReflectionsStore.getState().reflections).toHaveLength(1);
    await tapAgain('forgot-pin');
    expect(await screen.findByTestId('auth-create')).toBeTruthy();
    expect(screen.queryByTestId('lock-screen')).toBeNull();
    expect(useReflectionsStore.getState().reflections).toHaveLength(0);
  });

  test('too many wrong PINs pause the pad', async () => {
    await useLockStore.getState().enable('2580', false);
    await renderRouter(routes, { initialUrl: '/' });
    await act(async () => useLockStore.getState().lock());
    for (const digit of '11111111111111111111') {
      await fireEvent.press(screen.getByTestId(`pin-key-${digit}`));
    }
    expect(await screen.findByText(/^Too many tries\. Try again in \d+ seconds\.$/)).toBeTruthy();
    for (const digit of '2580') {
      await fireEvent.press(screen.getByTestId(`pin-key-${digit}`));
    }
    expect(screen.getByTestId('lock-screen')).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(31_000));
    for (const digit of '2580') {
      await fireEvent.press(screen.getByTestId(`pin-key-${digit}`));
    }
    await waitFor(() => expect(screen.queryByTestId('lock-screen')).toBeNull());
  });

  test('help with a message never sends crisis words to the AI', async () => {
    const draft = jest.spyOn(reflectionEngine, 'draft');
    await renderRouter(routes, { initialUrl: '/say-it' });
    await fireEvent.changeText(await screen.findByTestId('say-it-draft'), 'i wanna die');
    expect(await screen.findByText('You deserve support right now.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('say-it-help'));
    expect(draft).not.toHaveBeenCalled();
    draft.mockRestore();
  });

  test('a search can always be cleared, even with only a few chats left', async () => {
    const cards = ['a', 'b', 'c', 'd'].map((id) => saved(id, `Card ${id}`));
    useReflectionsStore.setState({ reflections: cards });
    await renderRouter(routes, { initialUrl: '/history' });
    await fireEvent.changeText(await screen.findByTestId('history-search'), 'nothing like this');
    await act(async () => useReflectionsStore.getState().remove('a'));
    await fireEvent.changeText(screen.getByTestId('history-search'), '');
    expect(screen.getByText('Card b')).toBeTruthy();
  });

  test('cancelling an edit to a saved card really lets it go', async () => {
    useReflectionsStore.setState({ reflections: [saved('r1', 'Left on read')] });
    await renderRouter(routes, { initialUrl: '/card/r1' });
    await fireEvent.press(await screen.findByTestId('edit-card'));
    await fireEvent.changeText(screen.getByTestId('edit-title'), 'Oops');
    await fireEvent.press(screen.getByText('Cancel'));
    await fireEvent.press(screen.getByTestId('edit-card'));
    expect(screen.getByTestId('edit-title').props.value).toBe('Left on read');
  });

  test('opening with the lock on goes from the splash to the lock, never to what’s behind it', async () => {
    await useLockStore.getState().enable('2580', false);
    // As on a cold start: the phone knows about the lock, but the app hasn't read it yet.
    useLockStore.setState({ loaded: false, enabled: false, locked: false });
    await renderRouter(routes, { initialUrl: '/' });

    // Both are there from the first frame, with the splash on top.
    const hidden = { includeHiddenElements: true };
    const splash = await screen.findByTestId('launch-cover', hidden);
    const lock = screen.getByTestId('lock-screen');
    const layer = (view: typeof lock) => StyleSheet.flatten(view.props.style).zIndex ?? 0;
    expect(layer(splash)).toBeGreaterThan(layer(lock));

    await act(async () => jest.advanceTimersByTime(LONGEST_WAIT_MS));
    await act(async () => jest.advanceTimersByTime(LONGEST_WAIT_MS));
    expect(screen.queryByTestId('launch-cover', hidden)).toBeNull();
    expect(screen.getByTestId('lock-screen')).toBeTruthy();
  });

  test('turning revisit reminders off cancels the ones already set', async () => {
    useReflectionsStore.setState({
      reflections: [
        saved('r1', 'Left on read', {
          reminder: { at: '2026-12-30T10:00:00.000Z', notificationId: 'n1' },
        }),
      ],
    });
    await renderRouter(routes, { initialUrl: '/settings' });

    await fireEvent(await screen.findByTestId('reminders-switch'), 'valueChange', false);
    const Notifications = jest.requireMock('expo-notifications');
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('n1');
    expect(useReflectionsStore.getState().reflections[0].reminder).toBeNull();
    expect(usePreferencesStore.getState().revisitReminders).toBe(false);
  });

  test('delete everything clears the phone and starts again at welcome', async () => {
    useReflectionsStore.setState({
      reflections: [saved('r1', 'One', { reminder: { at, notificationId: 'n1' } })],
    });
    useFeedbackStore.getState().add({ place: 'card', reason: 'inaccurate', note: 'My words' });
    usePlansStore.getState().recordSession();
    usePreferencesStore.getState().setRevisitReminders(false);
    await useLockStore.getState().enable('2580', false);
    // A chat that was never saved, with a message still being typed.
    useSessionStore.getState().start('Something I never saved');
    useSessionStore.getState().setDraft('Half a thought');
    useCallsStore.setState({
      calls: [
        {
          id: 'c1',
          startedAt: at,
          endedAt: at,
          voice: 'warm',
          input: 'voice',
          lines: [],
          concern: null,
          session: null,
          reflectionId: null,
        },
      ],
    });
    await renderRouter(routes, { initialUrl: '/settings' });

    await fireEvent.press(await screen.findByTestId('delete-everything'));
    // A double tap is one slip, not two decisions.
    await fireEvent.press(screen.getByTestId('delete-everything'));
    expect(useReflectionsStore.getState().reflections).toHaveLength(1);
    await tapAgain('delete-everything');

    expect(await screen.findByText('A space to figure things out.')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding');
    expect(useReflectionsStore.getState().reflections).toHaveLength(0);
    expect(useCallsStore.getState().calls).toHaveLength(0);
    expect(useFeedbackStore.getState().items).toHaveLength(0);
    expect(usePlansStore.getState().used).toBe(0);
    expect(usePreferencesStore.getState().revisitReminders).toBe(true);
    expect(useSessionStore.getState()).toMatchObject({ text: '', draft: '', messages: [] });
    expect(useOnboardingStore.getState()).toMatchObject(initialOnboardingData);
    const Notifications = jest.requireMock('expo-notifications');
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('n1');
    await waitFor(() => expect(useLockStore.getState().enabled).toBe(false));
    expect(await SecureStore.getItemAsync('ngm.lock')).toBeNull();
  });

  test('logging out asks twice, then clears this phone and goes back to the start', async () => {
    useReflectionsStore.setState({ reflections: [saved('r1', 'Left on read')] });
    await renderRouter(routes, { initialUrl: '/settings' });
    expect(await screen.findByTestId('account-email')).toHaveTextContent('sam@example.com');
    await fireEvent.press(screen.getByTestId('log-out'));
    expect(auth.user()).not.toBeNull();
    await tapAgain('log-out');

    expect(await screen.findByTestId('auth-create')).toBeTruthy();
    expect(auth.user()).toBeNull();
    expect(useReflectionsStore.getState().reflections).toHaveLength(0);
    expect(useOnboardingStore.getState()).toMatchObject(initialOnboardingData);
  });

  test('deleting the account clears this phone too', async () => {
    await renderRouter(routes, { initialUrl: '/settings' });
    await fireEvent.press(await screen.findByTestId('delete-account'));
    await tapAgain('delete-account');

    expect(await screen.findByTestId('auth-create')).toBeTruthy();
    expect(auth.user()).toBeNull();
    expect(await screen.findByText(/^Your account is deleted, and so is/)).toBeTruthy();
  });

  test('withdrawing consent goes back to the promise step', async () => {
    await renderRouter(routes, { initialUrl: '/settings' });
    await fireEvent.press(await screen.findByTestId('withdraw-consent'));
    await tapAgain('withdraw-consent');

    expect(await screen.findByText('Before you continue')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding');
    await fireEvent.press(screen.getByTestId('promise-accept'));
    expect(await screen.findByText('Clarity before you react.')).toBeTruthy();
  });
});

const speech = () => jest.requireMock('expo-speech') as { speak: jest.Mock; stop: jest.Mock };
const recognizer = () =>
  jest.requireMock('expo-speech-recognition') as {
    __emit: (name: string, event?: unknown) => void;
    ExpoSpeechRecognitionModule: Record<
      | 'isRecognitionAvailable'
      | 'requestPermissionsAsync'
      | 'start'
      | 'stop'
      | 'abort'
      | 'setCategoryIOS',
      jest.Mock
    >;
  };

/** The person "says" something on a call, as the phone hears it. */
async function say(words: string, isFinal = true) {
  await act(async () => {
    recognizer().__emit('result', { isFinal, results: [{ transcript: words }] });
  });
}

/** Waits for the guide to say something, then for the person's turn, and answers. */
async function answer(guide: string | RegExp, words: string) {
  expect(await screen.findByText(guide)).toBeTruthy();
  await waitFor(() => expect(screen.getByTestId('call-status')).toHaveTextContent('LISTENING'));
  await say(words);
}

/** From Home's call button to the call's first turn, with the given voice. */
async function startCall(voice?: 'calm' | 'warm' | 'clear') {
  await fireEvent.press(await screen.findByTestId('call-button'));
  expect(await screen.findByText('Choose a voice')).toBeTruthy();
  if (voice) {
    await fireEvent.press(screen.getByTestId(`voice-${voice}`));
  }
  await fireEvent.press(screen.getByTestId('call-start'));
  expect(await screen.findByText('LISTENING')).toBeTruthy();
}

describe('calls', () => {
  const timing = { ...CALL_TIMING };
  beforeEach(() => {
    // A short pause ends a turn; nobody is moved on for being quiet unless a test says so.
    Object.assign(CALL_TIMING, { pauseMs: 150, quietMs: 60_000, graceMs: 50 });
  });
  afterAll(() => Object.assign(CALL_TIMING, timing));

  test('the guide talks the whole situation through out loud, and the card opens in the chat', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    expect(screen.queryByText('Need help?')).toBeNull();
    await fireEvent.press(await screen.findByTestId('call-button'));

    expect(await screen.findByText('Choose a voice')).toBeTruthy();
    // One voice for each kind: the clear one. No calm or warm to choose between.
    expect(screen.getByTestId('voice-clear')).toBeTruthy();
    expect(screen.queryByTestId('voice-calm')).toBeNull();
    expect(screen.queryByTestId('voice-warm')).toBeNull();
    await fireEvent.press(screen.getByTestId('hear-clear'));
    await waitFor(() =>
      expect(speech().speak).toHaveBeenCalledWith(
        VOICE_SAMPLE,
        expect.objectContaining({ voice: 'en-us-1', rate: 1.02, pitch: 1.06 }),
      ),
    );
    await fireEvent.press(screen.getByTestId('call-start'));

    // Three controls, as on any call.
    expect(await screen.findByText('LISTENING')).toBeTruthy();
    expect(screen.getByTestId('call-speaker')).toBeTruthy();
    expect(screen.getByTestId('call-mute')).toBeTruthy();
    expect(screen.getByLabelText('End call')).toBeTruthy();
    expect(speech().speak).toHaveBeenCalledWith(
      OPENER.spoken,
      expect.objectContaining({ rate: 1.02 }),
    );

    await say('I texted my friend Sam', false);
    expect(await screen.findByText('I texted my friend Sam')).toBeTruthy();
    await say(SEEN);

    // A pause ends the turn, and the guide talks it through, one turn at a time.
    await answer(DEMO_TURNS[0], 'That she doesn’t want to hang out anymore');
    await answer(DEMO_TURNS[1], 'I know she saw it. I’m guessing why');
    await answer(DEMO_TURNS[2], 'Maybe she was busy');
    // It offers the card when things seem clear; the person decides.
    await answer(OFFER_CARD.spoken ?? OFFER_CARD.text, 'I’ll ask her if we’re still on');
    // Kept talking, so it offers again after its next turn.
    await waitFor(() =>
      expect(
        useCallsStore
          .getState()
          .calls[0]?.lines.filter((line) => line.text === (OFFER_CARD.spoken ?? OFFER_CARD.text)),
      ).toHaveLength(2),
    );
    await answer(OFFER_CARD.spoken ?? OFFER_CARD.text, 'yes');

    expect(
      await screen.findByText('Your Clarity Card is ready', {}, { timeout: 6000 }),
    ).toBeTruthy();
    const [call] = useCallsStore.getState().calls;
    expect(call).toMatchObject({ voice: 'clear', gender: 'female', input: 'voice', concern: null });
    expect(usePreferencesStore.getState().callVoice).toEqual({ gender: 'female', style: 'clear' });
    expect(call.endedAt).not.toBeNull();
    expect(call.lines.filter((line) => line.speaker === 'you').map((line) => line.text)).toEqual([
      SEEN,
      'That she doesn’t want to hang out anymore',
      'I know she saw it. I’m guessing why',
      'Maybe she was busy',
      'I’ll ask her if we’re still on',
      'yes',
    ]);
    expect(call.snapshot?.stage).toBe('card');

    await fireEvent.press(screen.getByTestId('call-continue'));
    expect(await screen.findByTestId('clarity-card')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('save-card'));

    expect(await screen.findByTestId('saved-note')).toBeTruthy();
    const [reflection] = useReflectionsStore.getState().reflections;
    expect(reflection.nextStep).toEqual({ kind: 'ask', note: 'I’ll ask her if we’re still on' });
    expect(useCallsStore.getState().calls[0].reflectionId).toBe(reflection.id);
    expect(usePlansStore.getState().used).toBe(1);
  }, 20_000);

  test('asking for the card out loud lays it out, and the call ends there', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await startCall();
    await say('My girlfriend cancelled our dinner an hour before.');
    await answer(DEMO_TURNS[0], 'Can you make my card now');

    expect(
      await screen.findByText('Your Clarity Card is ready', {}, { timeout: 6000 }),
    ).toBeTruthy();
    expect(useCallsStore.getState().calls[0].snapshot?.stage).toBe('card');
  });

  test('staying quiet just keeps listening: no nudge, and the guide never moves on by itself', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await startCall();
    CALL_TIMING.quietMs = 200;
    await say('they did it again');
    expect(await screen.findByText(DEMO_TURNS[0], {}, { timeout: 4000 })).toBeTruthy();
    const said = useCallsStore.getState().calls[0].lines.length;

    // Well past several quiet spells: still the person's turn, nothing more said to them, and no
    // card made for them.
    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000);
    });
    expect(useCallsStore.getState().calls[0].lines).toHaveLength(said);
    expect(screen.getByTestId('call-status')).toHaveTextContent('LISTENING');
    expect(callSessionStore.getState().stage).toBe('talk');
    expect(callSessionStore.getState().clarity).toBeNull();
  });

  test('mute stops the phone listening until it’s turned off again', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await startCall();
    const { abort, start } = recognizer().ExpoSpeechRecognitionModule;
    const started = start.mock.calls.length;

    await fireEvent.press(screen.getByTestId('call-mute'));
    expect(await screen.findByText('MUTED')).toBeTruthy();
    expect(screen.getByTestId('call-mute').props.accessibilityState).toMatchObject({
      checked: true,
    });
    expect(abort).toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('call-mute'));
    await waitFor(() => expect(start.mock.calls.length).toBe(started + 1));
    await say(SEEN);
    expect(await screen.findByText(DEMO_TURNS[0])).toBeTruthy();
  });

  test('the speaker can be switched off, sending the voice to the earpiece', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await startCall();
    const { setCategoryIOS } = recognizer().ExpoSpeechRecognitionModule;
    expect(setCategoryIOS).toHaveBeenLastCalledWith(
      expect.objectContaining({ categoryOptions: ['defaultToSpeaker', 'allowBluetooth'] }),
    );

    await fireEvent.press(screen.getByTestId('call-speaker'));
    expect(screen.getByTestId('call-speaker').props.accessibilityState).toMatchObject({
      checked: false,
    });
    expect(setCategoryIOS).toHaveBeenLastCalledWith(
      expect.objectContaining({ categoryOptions: ['allowBluetooth'] }),
    );
  });

  test('crisis words on a call bring up free help, and nothing else follows', async () => {
    const followUps = jest.spyOn(reflectionEngine, 'followUps');
    await renderRouter(routes, { initialUrl: '/' });
    await startCall();
    await say('I want to die, nobody would even notice');

    expect(await screen.findByText(SUPPORT.spoken ?? SUPPORT.text)).toBeTruthy();
    expect(await screen.findByLabelText('Call 988 Lifeline on 9 8 8')).toBeTruthy();
    expect(followUps).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('call-end'));

    expect(await screen.findByText('You deserve support right now')).toBeTruthy();
    expect(screen.queryByTestId('call-continue')).toBeNull();
    expect(useCallsStore.getState().calls[0].concern).toBe('crisis');
    followUps.mockRestore();
  });

  test('without speech recognition, replies are typed and the guide still speaks', async () => {
    recognizer().ExpoSpeechRecognitionModule.isRecognitionAvailable.mockReturnValue(false);
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('call-button'));
    expect(await screen.findByTestId('typed-note')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('call-start'));

    await fireEvent.changeText(await screen.findByTestId('call-typed'), SEEN);
    expect(screen.getByTestId('call-mute').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.press(screen.getByTestId('call-send'));

    expect(await screen.findByText(DEMO_TURNS[0])).toBeTruthy();
    expect(useCallsStore.getState().calls[0]).toMatchObject({ input: 'typed' });
    expect(speech().speak).toHaveBeenCalledWith(DEMO_TURNS[0], expect.anything());
    recognizer().ExpoSpeechRecognitionModule.isRecognitionAvailable.mockReturnValue(true);
  });

  test('the voice is chosen once, on two tabs; later calls start straight away', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('call-button'));
    expect(await screen.findByText('Choose a voice')).toBeTruthy();
    expect(screen.getByTestId('voice-tab-female').props.accessibilityState).toMatchObject({
      selected: true,
    });

    // The male tab: the clear voice, in a male voice.
    await fireEvent.press(screen.getByTestId('voice-tab-male'));
    expect(screen.getByTestId('voice-clear')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('hear-clear'));
    await waitFor(() =>
      expect(speech().speak).toHaveBeenCalledWith(
        VOICE_SAMPLE,
        expect.objectContaining({ voice: 'en-gb-1', rate: 1.02, pitch: 1.06 }),
      ),
    );
    await fireEvent.press(screen.getByTestId('call-start'));
    expect(await screen.findByText('LISTENING')).toBeTruthy();
    expect(screen.getByText('Clear male voice')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('call-end'));
    expect(await screen.findByText(/CALL ENDED/)).toBeTruthy();

    // Next time, no sheet: the call starts in the same voice.
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('call-button'));
    expect(await screen.findByText('LISTENING')).toBeTruthy();
    expect(screen.queryByText('Choose a voice')).toBeNull();
    expect(useCallsStore.getState().calls[0]).toMatchObject({ voice: 'clear', gender: 'male' });
  });

  test('the evening call rings from its notification, and answering asks how the day went', async () => {
    const Notifications = jest.requireMock('expo-notifications');
    const ring = (date: number) => ({
      notification: {
        date,
        request: { identifier: 'evening-call', content: { data: { eveningCall: true } } },
      },
    });
    Notifications.getLastNotificationResponse.mockReturnValueOnce(ring(1));
    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('How did today go?')).toBeTruthy();
    expect(screen).toHavePathname('/call/incoming');
    // Declining asks nothing more.
    await fireEvent.press(screen.getByTestId('evening-decline'));
    expect(await screen.findByTestId('call-button')).toBeTruthy();
    expect(useCallsStore.getState().calls).toHaveLength(0);

    // The next evening it rings again, and this time it's answered.
    Notifications.getLastNotificationResponse.mockReturnValueOnce(ring(2));
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('evening-answer'));
    // The first call still asks for a voice.
    expect(await screen.findByText('Choose a voice')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('call-start'));
    expect(await screen.findByText('LISTENING')).toBeTruthy();
    expect(speech().speak).toHaveBeenCalledWith(
      EVENING_OPENER.spoken,
      expect.objectContaining({ rate: expect.any(Number) }),
    );
    expect(useCallsStore.getState().calls[0]?.lines[0]?.text).toBe(EVENING_OPENER.spoken);
  });

  test('Settings turns the evening call on at a picked time, and off again', async () => {
    const Notifications = jest.requireMock('expo-notifications');
    await renderRouter(routes, { initialUrl: '/settings' });
    // Off unless the person turns it on.
    expect(usePreferencesStore.getState().eveningCall).toBeNull();
    expect(screen.queryByTestId('evening-21-30')).toBeNull();

    await fireEvent(await screen.findByTestId('evening-switch'), 'valueChange', true);
    await waitFor(() =>
      expect(usePreferencesStore.getState().eveningCall).toEqual({ hour: 20, minute: 0 }),
    );
    expect(Notifications.scheduleNotificationAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        identifier: 'evening-call',
        trigger: expect.objectContaining({ type: 'daily', hour: 20, minute: 0 }),
      }),
    );

    await fireEvent.press(await screen.findByTestId('evening-21-30'));
    await waitFor(() =>
      expect(usePreferencesStore.getState().eveningCall).toEqual({ hour: 21, minute: 30 }),
    );
    expect(screen.getByText(/Rings at 9:30 pm/)).toBeTruthy();

    await fireEvent(screen.getByTestId('evening-switch'), 'valueChange', false);
    expect(usePreferencesStore.getState().eveningCall).toBeNull();
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('evening-call');
  });

  test('Settings changes the call voice', async () => {
    // A voice picked before there was only one style is the clear voice of the same kind.
    usePreferencesStore.getState().setCallVoice({ gender: 'male', style: 'calm' });
    expect(usePreferencesStore.getState().callVoice).toEqual({ gender: 'male', style: 'clear' });
    await renderRouter(routes, { initialUrl: '/settings' });
    const row = await screen.findByTestId('open-call-voice');
    expect(within(row).getByText('Clear male voice')).toBeTruthy();
    await fireEvent.press(row);

    expect(await screen.findByText('Choose a voice')).toBeTruthy();
    expect(screen.getByTestId('voice-tab-male').props.accessibilityState).toMatchObject({
      selected: true,
    });
    await fireEvent.press(screen.getByTestId('voice-tab-female'));
    await fireEvent.press(screen.getByTestId('voice-save'));

    expect(await screen.findByText('Clear female voice')).toBeTruthy();
    expect(usePreferencesStore.getState().callVoice).toEqual({ gender: 'female', style: 'clear' });
  });

  test('ending a call part-way keeps what was said, and the chat picks it up', async () => {
    CALL_TIMING.pauseMs = 60_000;
    await renderRouter(routes, { initialUrl: '/' });
    await startCall();
    await say('My roommate keeps eating my food.');
    await fireEvent.press(screen.getByTestId('call-end'));

    expect(await screen.findByText('Continue in chat')).toBeTruthy();
    const [call] = useCallsStore.getState().calls;
    expect(call.lines.at(-1)).toMatchObject({
      speaker: 'you',
      text: 'My roommate keeps eating my food.',
    });
    expect(call.pending).toBe('My roommate keeps eating my food.');

    await fireEvent.press(screen.getByTestId('call-continue'));
    // The chat picks the talk up from those words.
    expect(await screen.findByText(DEMO_TURNS[0])).toBeTruthy();
    expect(screen.getAllByText('My roommate keeps eating my food.').length).toBeGreaterThan(0);
  });

  test('History keeps every call with its transcript, and a call can be deleted', async () => {
    const call: Call = {
      id: 'c1',
      startedAt: '2026-12-18T16:00:00.000Z',
      endedAt: '2026-12-18T16:03:05.000Z',
      voice: 'warm',
      input: 'voice',
      lines: [
        { id: 'l1', speaker: 'guide', text: OPENER.spoken ?? '', at: '2026-12-18T16:00:01.000Z' },
        {
          id: 'l2',
          speaker: 'you',
          text: 'My roommate keeps eating my food.',
          at: '2026-12-18T16:00:30.000Z',
        },
      ],
      concern: null,
      session: { text: 'My roommate keeps eating my food.', questions: [], answers: [] },
      reflectionId: null,
    };
    useCallsStore.setState({ calls: [call] });
    await renderRouter(routes, { initialUrl: '/history' });

    await fireEvent.press(await screen.findByTestId('history-calls'));
    await fireEvent.press(await screen.findByTestId('call-row-c1'));
    expect(await screen.findByText('Transcript')).toBeTruthy();
    expect(screen.getByText('3:05 · Warm voice · Spoken')).toBeTruthy();
    expect(screen.getAllByText('My roommate keeps eating my food.').length).toBeGreaterThan(0);
    expect(screen.getByTestId('call-make-card')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('delete-call'));
    await tapAgain('delete-call');
    expect(await screen.findByText('Your calls will show up here')).toBeTruthy();
    expect(useCallsStore.getState().calls).toHaveLength(0);
  });

  test('a call from History can be turned into a card in the chat', async () => {
    useCallsStore.setState({
      calls: [
        {
          id: 'c2',
          startedAt: '2026-12-18T16:00:00.000Z',
          endedAt: '2026-12-18T16:01:00.000Z',
          voice: 'warm',
          input: 'voice',
          lines: [],
          concern: null,
          session: { text: SEEN, questions: [], answers: [] },
          reflectionId: null,
        },
      ],
    });
    await renderRouter(routes, { initialUrl: '/calls/c2' });

    await fireEvent.press(await screen.findByTestId('call-make-card'));
    expect(await screen.findByText(/It sounds like you might be feeling anxious/)).toBeTruthy();
    expect(useSessionStore.getState().callId).toBe('c2');
  });
});

const photos = () =>
  jest.requireMock('expo-image-picker') as { launchImageLibraryAsync: jest.Mock };
const photoReader = () =>
  jest.requireMock('expo-text-extractor') as {
    isSupported: boolean;
    extractTextFromImage: jest.Mock;
  };
const deletedFiles = () =>
  (jest.requireMock('expo-file-system') as { __deleted: string[] }).__deleted;
const yourMessages = () =>
  useSessionStore.getState().messages.filter((message) => message.from === 'you');

/** From Home to the Chat tab, where the guide is waiting. */
async function openChat() {
  await renderRouter(routes, { initialUrl: '/' });
  await fireEvent.press(await screen.findByTestId('tab-chat'));
  expect(await screen.findByText(OPENER.text)).toBeTruthy();
}

/** The person picks a photo, and the phone reads these words in it. */
function pickPhoto(uri: string, words: string[] | Error) {
  photos().launchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri }] });
  if (words instanceof Error) {
    photoReader().extractTextFromImage.mockRejectedValueOnce(words);
  } else {
    photoReader().extractTextFromImage.mockResolvedValueOnce(words);
  }
}

describe('the chat’s tab bar, mic and photos', () => {
  const timing = { ...DICTATION_TIMING };
  afterEach(() => Object.assign(DICTATION_TIMING, timing));

  test('on the Chat tab the bar shrinks to icons, and grows back on the others', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    expect(await screen.findByText('Home', { includeHiddenElements: false })).toBeTruthy();

    await fireEvent.press(screen.getByTestId('tab-chat'));
    expect(await screen.findByText(OPENER.text)).toBeTruthy();
    // The labels are out of sight, but every tab still says what it is.
    expect(screen.queryByText('Home', { includeHiddenElements: false })).toBeNull();
    expect(screen.queryByText('History', { includeHiddenElements: false })).toBeNull();
    expect(screen.getByTestId('tab-history').props.accessibilityLabel).toBe('History');

    await fireEvent.press(screen.getByTestId('tab-home'));
    expect(await screen.findByText('Home', { includeHiddenElements: false })).toBeTruthy();
  });

  test('the mic types what the person says into the box, for them to check and send', async () => {
    await openChat();
    await fireEvent.press(screen.getByTestId('chat-mic'));
    expect(await screen.findByText(/^Listening… tap the mic to stop/)).toBeTruthy();
    expect(screen.getByTestId('chat-mic').props.accessibilityLabel).toBe('Stop voice typing');

    // Words appear as they're said.
    await say('I texted my friend Sam', false);
    expect(screen.getByTestId('chat-input').props.value).toBe('I texted my friend Sam');
    await say(SEEN);
    await fireEvent.press(screen.getByTestId('chat-mic'));

    await waitFor(() => expect(screen.queryByText(/^Listening/)).toBeNull());
    expect(recognizer().ExpoSpeechRecognitionModule.stop).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('chat-input').props.value).toBe(SEEN);
    // Nothing goes until the person sends it.
    expect(yourMessages()).toHaveLength(0);
    await fireEvent.press(screen.getByTestId('chat-send'));
    expect(await screen.findByText(DEMO_TURNS[0])).toBeTruthy();
    expect(yourMessages().map((message) => message.text)).toEqual([SEEN]);
  });

  test('voice typing follows what’s already written, and a long pause turns the mic off', async () => {
    DICTATION_TIMING.quietMs = 100;
    await openChat();
    await fireEvent.changeText(screen.getByTestId('chat-input'), 'She left me on read.');
    await fireEvent.press(screen.getByTestId('chat-mic'));
    expect(await screen.findByText(/^Listening/)).toBeTruthy();

    await say('I think she’s annoyed with me', false);
    const both = 'She left me on read. I think she’s annoyed with me';
    expect(screen.getByTestId('chat-input').props.value).toBe(both);

    await waitFor(() => expect(screen.queryByText(/^Listening/)).toBeNull());
    expect(recognizer().ExpoSpeechRecognitionModule.stop).toHaveBeenCalled();
    expect(screen.getByTestId('chat-input').props.value).toBe(both);
  });

  test('leaving the chat turns the mic off', async () => {
    await openChat();
    await fireEvent.press(screen.getByTestId('chat-mic'));
    expect(await screen.findByText(/^Listening/)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('tab-history'));
    await waitFor(() => expect(recognizer().ExpoSpeechRecognitionModule.abort).toHaveBeenCalled());
  });

  test('the mic says how else to talk when it can’t listen, or isn’t allowed to', async () => {
    const { isRecognitionAvailable, requestPermissionsAsync, start } =
      recognizer().ExpoSpeechRecognitionModule;
    isRecognitionAvailable.mockReturnValue(false);
    try {
      await openChat();
      await fireEvent.press(screen.getByTestId('chat-mic'));
      expect(await screen.findByText(/Try the mic on your keyboard, or type\./)).toBeTruthy();
    } finally {
      isRecognitionAvailable.mockReturnValue(true);
    }

    requestPermissionsAsync.mockResolvedValueOnce({ granted: false });
    await fireEvent.press(screen.getByTestId('chat-mic'));
    expect(await screen.findByText(/turn on the microphone for Nobody Gets Me/)).toBeTruthy();
    expect(start).not.toHaveBeenCalled();
  });

  test('a screenshot’s words are read on the phone and put in the box to check, and the photo is deleted', async () => {
    const shot = 'file:///cache/ImagePicker/shot-1.jpg';
    pickPhoto(shot, ['9:41 5G 100%', '< Sam', 'Are we still on for Saturday?', 'Read 10:42 PM']);
    await openChat();
    await fireEvent.changeText(screen.getByTestId('chat-input'), 'She hasn’t answered this.');
    await fireEvent.press(screen.getByTestId('chat-photo'));

    await waitFor(() =>
      expect(screen.getByTestId('chat-input').props.value).toBe(
        'She hasn’t answered this.\n\nFrom my screenshot:\nSam\nAre we still on for Saturday?',
      ),
    );
    expect(screen.getByTestId('chat-note')).toHaveTextContent(/Check them, and add anything/);
    expect(photoReader().extractTextFromImage).toHaveBeenCalledWith(shot);
    expect(deletedFiles()).toContain(shot);
    // Nothing goes until the person sends it.
    expect(yourMessages()).toHaveLength(0);
  });

  test('a photo with no words, or one that can’t be read, adds nothing and is still deleted', async () => {
    pickPhoto('file:///cache/ImagePicker/selfie.jpg', ['9:41']);
    await openChat();
    await fireEvent.press(screen.getByTestId('chat-photo'));
    expect(await screen.findByText(/couldn’t find any words in that photo/)).toBeTruthy();

    pickPhoto('file:///cache/ImagePicker/blurry.jpg', new Error('Model still downloading'));
    await fireEvent.press(screen.getByTestId('chat-photo'));
    expect(await screen.findByText(/couldn’t read that photo just now/)).toBeTruthy();

    expect(screen.getByTestId('chat-input').props.value).toBe('');
    expect(deletedFiles()).toEqual(
      expect.arrayContaining([
        'file:///cache/ImagePicker/selfie.jpg',
        'file:///cache/ImagePicker/blurry.jpg',
      ]),
    );
  });

  test('where photos can’t be read, the picker doesn’t open', async () => {
    photoReader().isSupported = false;
    try {
      await openChat();
      await fireEvent.press(screen.getByTestId('chat-photo'));
      expect(await screen.findByText(/Reading photos isn’t available/)).toBeTruthy();
      expect(photos().launchImageLibraryAsync).not.toHaveBeenCalled();
    } finally {
      photoReader().isSupported = true;
    }
  });
});
