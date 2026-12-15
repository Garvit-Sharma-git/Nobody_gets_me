import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import * as SecureStore from 'expo-secure-store';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { Share } from 'react-native';

import TabsLayout from '@/app/(app)/(tabs)/_layout';
import HistoryScreen from '@/app/(app)/(tabs)/history';
import HomeScreen from '@/app/(app)/(tabs)/index';
import SettingsScreen from '@/app/(app)/(tabs)/settings';
import AppLayout from '@/app/(app)/_layout';
import AppLockScreen from '@/app/(app)/app-lock';
import SavedCardScreen from '@/app/(app)/card/[id]';
import FeedbackScreen from '@/app/(app)/feedback';
import PlansScreen from '@/app/(app)/plans';
import RevisitScreen from '@/app/(app)/revisit/[id]';
import SayItScreen from '@/app/(app)/say-it';
import SessionLayout from '@/app/(app)/session/_layout';
import CardScreen from '@/app/(app)/session/card';
import CloseScreen from '@/app/(app)/session/close';
import EditCardScreen from '@/app/(app)/session/edit-card';
import EditLineScreen from '@/app/(app)/session/edit-line';
import FeelingsScreen from '@/app/(app)/session/feelings';
import StartScreen from '@/app/(app)/session/index';
import NextStepScreen from '@/app/(app)/session/next-step';
import PerspectivesScreen from '@/app/(app)/session/perspectives';
import QuestionScreen from '@/app/(app)/session/questions';
import SortScreen from '@/app/(app)/session/sort';
import SupportScreen from '@/app/(app)/session/support';
import RootLayout from '@/app/_layout';
import HelpScreen from '@/app/help';
import NotForYouScreen from '@/app/not-for-you';
import OnboardingLayout from '@/app/onboarding/_layout';
import WelcomeScreen from '@/app/onboarding/index';
import PreferencesScreen from '@/app/onboarding/preferences';
import PromiseScreen from '@/app/onboarding/promise';
import PrivacyNoticeScreen from '@/app/privacy-notice';
import { useFeedbackStore } from '@/features/feedback/store';
import { useLockStore } from '@/features/lock/store';
import { initialOnboardingData, useOnboardingStore } from '@/features/onboarding/store';
import { usePlansStore } from '@/features/plans/store';
import { usePreferencesStore } from '@/features/preferences/store';
import { PRIVACY_NOTICE_VERSION } from '@/features/privacy/notice';
import { reflectionEngine } from '@/features/reflect/engine';
import { useSessionStore } from '@/features/reflect/session-store';
import { useReflectionsStore } from '@/features/reflections/store';
import type { Reflection } from '@/features/reflections/types';

const routes = {
  _layout: RootLayout,
  help: HelpScreen,
  'privacy-notice': PrivacyNoticeScreen,
  'not-for-you': NotForYouScreen,
  'onboarding/_layout': OnboardingLayout,
  'onboarding/index': WelcomeScreen,
  'onboarding/promise': PromiseScreen,
  'onboarding/preferences': PreferencesScreen,
  '(app)/_layout': AppLayout,
  '(app)/(tabs)/_layout': TabsLayout,
  '(app)/(tabs)/index': HomeScreen,
  '(app)/(tabs)/history': HistoryScreen,
  '(app)/(tabs)/settings': SettingsScreen,
  '(app)/session/_layout': SessionLayout,
  '(app)/session/index': StartScreen,
  '(app)/session/questions': QuestionScreen,
  '(app)/session/feelings': FeelingsScreen,
  '(app)/session/sort': SortScreen,
  '(app)/session/edit-line': EditLineScreen,
  '(app)/session/perspectives': PerspectivesScreen,
  '(app)/session/next-step': NextStepScreen,
  '(app)/session/card': CardScreen,
  '(app)/session/edit-card': EditCardScreen,
  '(app)/session/close': CloseScreen,
  '(app)/session/support': SupportScreen,
  '(app)/card/[id]': SavedCardScreen,
  '(app)/revisit/[id]': RevisitScreen,
  '(app)/say-it': SayItScreen,
  '(app)/feedback': FeedbackScreen,
  '(app)/plans': PlansScreen,
  '(app)/app-lock': AppLockScreen,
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

/** From Home through "What's on your mind?". */
async function startSession(text: string) {
  await fireEvent.press(await screen.findByTestId('start-session'));
  await fireEvent.changeText(await screen.findByTestId('start-text'), text);
  await fireEvent.press(screen.getByTestId('start-continue'));
}

/** From Home to the next-step choice, accepting every suggestion along the way. */
async function reachNextStep(text = SEEN) {
  await startSession(text);
  await fireEvent.press(await screen.findByTestId('feelings-continue'));
  await fireEvent.press(await screen.findByTestId('sort-continue'));
  await fireEvent.press(await screen.findByTestId('perspectives-continue'));
  expect(await screen.findByText('What feels right for now?')).toBeTruthy();
}

beforeEach(async () => {
  await AsyncStorage.clear();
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
  useLockStore.setState({ loaded: true, enabled: false, biometrics: false, locked: false });
  jest.clearAllMocks();
});

describe('a clarity session', () => {
  test('goes from Home to a saved card in calm steps, and never chooses for the person', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    expect(screen.getByTestId('tab-home').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(screen.getByText('3 of 3 free sessions left this month')).toBeTruthy();

    await startSession(SEEN);
    // Nothing essential was missing, so no follow-up questions.
    expect(await screen.findByText('It sounds like you might be feeling…')).toBeTruthy();
    expect(screen.getByLabelText('Step 2 of 6')).toBeTruthy();
    expect(screen.getByTestId('feeling-anxious').props.accessibilityState).toMatchObject({
      checked: true,
    });
    expect(screen.getByTestId('need-reassurance').props.accessibilityState).toMatchObject({
      checked: true,
    });
    await fireEvent.press(screen.getByTestId('feelings-continue'));

    expect(await screen.findByText('What you know, and what you might be assuming')).toBeTruthy();
    expect(
      within(screen.getByTestId('known-list')).getByText(
        'She left me on read but posted a story an hour later',
      ),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('assumed-list')).getByLabelText(
        'She probably thinks I’m annoying. Guessing their thoughts',
      ),
    ).toBeTruthy();
    expect(screen.getByText(/^Do you know why they haven’t replied/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sort-continue'));

    expect(await screen.findByText('A few other ways to see it')).toBeTruthy();
    expect(screen.getByTestId('perspective-0').props.accessibilityState).toMatchObject({
      checked: true,
    });
    await fireEvent.press(screen.getByTestId('perspective-2'));
    await fireEvent.press(screen.getByTestId('perspectives-continue'));

    expect(await screen.findByText('What feels right for now?')).toBeTruthy();
    for (const kind of ['ask', 'wait', 'express', 'boundary', 'let-go', 'reflect']) {
      expect(screen.getByTestId(`next-step-${kind}`).props.accessibilityState).toMatchObject({
        checked: false,
      });
    }
    expect(screen.getByTestId('make-card').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.press(screen.getByTestId('next-step-ask'));
    await fireEvent.changeText(
      await screen.findByTestId('next-step-note'),
      'Ask Sam if we’re still on',
    );
    await fireEvent.press(screen.getByTestId('make-card'));

    expect(await screen.findByTestId('clarity-card')).toBeTruthy();
    expect(screen.getByText('Waiting on a reply')).toBeTruthy();
    expect(screen.getByText(/They may be pulling back/)).toBeTruthy();
    expect(screen.getByText('Ask Sam if we’re still on')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('save-card'));

    expect(
      await screen.findByText('You don’t need to solve the whole situation right now.'),
    ).toBeTruthy();
    expect(screen.getByTestId('saved-note')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('remind-tomorrow'));
    expect(await screen.findByText('We’ll remind you tomorrow')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('close-done'));

    expect(await screen.findByText('Recent cards')).toBeTruthy();
    const [card] = useReflectionsStore.getState().reflections;
    expect(card.nextStep).toEqual({ kind: 'ask', note: 'Ask Sam if we’re still on' });
    expect(card.perspectives[0]).toMatch(/pulling back/);
    expect(card.words.text).toBe(SEEN);
    expect(card.reminder?.notificationId).toBe('notification-1');
    expect(usePlansStore.getState().used).toBe(1);
    // Closing the session forgets everything that wasn't saved.
    await waitFor(() => expect(useSessionStore.getState().text).toBe(''));
  });

  test('asks only what’s missing, one question at a time, and every question can be skipped', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await startSession('they did it again');

    expect(await screen.findByText('ONE MORE THING · 1 OF 2')).toBeTruthy();
    expect(
      screen.getByText('What happened, as close to the actual words as you remember?'),
    ).toBeTruthy();
    expect(
      screen.getByText('So we can keep what happened apart from what it might mean.'),
    ).toBeTruthy();
    await fireEvent.changeText(
      screen.getByTestId('question-answer'),
      'My girlfriend cancelled our dinner an hour before.',
    );
    await fireEvent.press(screen.getByTestId('question-continue'));

    expect(await screen.findByText('Who is this with, and what are they to you?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('question-skip'));

    expect(await screen.findByText('It sounds like you might be feeling…')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('feelings-continue'));
    expect(
      await screen.findByText('My girlfriend cancelled our dinner an hour before'),
    ).toBeTruthy();
  });

  test('every line can be moved across, removed, or added', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await startSession(SEEN);
    await fireEvent.press(await screen.findByTestId('feelings-continue'));

    await fireEvent.press(
      await screen.findByLabelText('She probably thinks I’m annoying. Guessing their thoughts'),
    );
    expect(await screen.findByText('Something you might be assuming')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('edit-line-move'));
    expect(
      await within(screen.getByTestId('known-list')).findByText('She probably thinks I’m annoying'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('She probably thinks I’m annoying'));
    await fireEvent.press(await screen.findByTestId('edit-line-remove'));
    await waitFor(() => expect(screen.queryByText('She probably thinks I’m annoying')).toBeNull());

    await fireEvent.press(screen.getByTestId('assumed-list-add'));
    await fireEvent.changeText(
      await screen.findByTestId('edit-line-text'),
      'That she’s pulling away',
    );
    await fireEvent.press(screen.getByTestId('edit-line-done'));
    expect(
      await within(screen.getByTestId('assumed-list')).findByText('That she’s pulling away'),
    ).toBeTruthy();
  });

  test('crisis words bring up free help instead of any analysis', async () => {
    const followUps = jest.spyOn(reflectionEngine, 'followUps');
    await renderRouter(routes, { initialUrl: '/' });
    await startSession('I want to die, nobody would even notice');

    expect(await screen.findByText('You deserve support right now')).toBeTruthy();
    expect(screen.getByLabelText('Call 988 Lifeline on 9 8 8')).toBeTruthy();
    expect(screen.getByLabelText('Text HOME to 7 4 1 7 4 1, Crisis Text Line')).toBeTruthy();
    expect(followUps).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('support-edit'));
    expect(await screen.findByDisplayValue('I want to die, nobody would even notice')).toBeTruthy();
    followUps.mockRestore();
  });

  test('abuse is named plainly, with the right helplines, and no other ways to see it', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await startSession('My boyfriend checks my phone every night and won’t let me see my friends.');

    expect(await screen.findByText('What you’re describing isn’t okay.')).toBeTruthy();
    expect(
      screen.getByLabelText('Call National Domestic Violence Hotline on 1 8 0 0 7 9 9 7 2 3 3'),
    ).toBeTruthy();
    expect(screen.getByTestId('need-safety').props.accessibilityState).toMatchObject({
      checked: true,
    });
    await fireEvent.press(screen.getByTestId('feelings-continue'));
    await fireEvent.press(await screen.findByTestId('sort-continue'));

    expect(await screen.findByText('What feels right for now?')).toBeTruthy();
    expect(screen.getByLabelText('Step 4 of 5')).toBeTruthy();
    expect(
      screen.getByText('Whatever you choose, you don’t have to handle this alone.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByTestId('next-step-boundary'));
    await fireEvent.press(screen.getByTestId('make-card'));

    expect(await screen.findByTestId('clarity-card')).toBeTruthy();
    expect(screen.queryByText('ANOTHER PERSPECTIVE')).toBeNull();
    expect(screen.queryByText('A few other ways to see it')).toBeNull();
  });

  test('the X asks first once something is written, then forgets it', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('start-session'));
    await fireEvent.changeText(await screen.findByTestId('start-text'), 'Something happened');

    await fireEvent.press(screen.getByTestId('close-flow'));
    expect(await screen.findByLabelText('Leave without saving')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('close-flow'));

    expect(await screen.findByText('Clarity before you react.')).toBeTruthy();
    await waitFor(() => expect(useSessionStore.getState().text).toBe(''));
  });

  test('a small edit and a flag, then finishing without saving keeps nothing', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await reachNextStep();
    await fireEvent.press(screen.getByTestId('next-step-wait'));
    await fireEvent.press(screen.getByTestId('make-card'));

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
    expect(
      await screen.findByText('You don’t need to solve the whole situation right now.'),
    ).toBeTruthy();
    expect(screen.queryByTestId('saved-note')).toBeNull();
    // Waiting doesn't usually mean saying something, so no message help is pushed.
    expect(screen.queryByTestId('say-it')).toBeNull();
    await fireEvent.press(screen.getByTestId('close-done'));
    expect(await screen.findByText('Clarity before you react.')).toBeTruthy();
    expect(useReflectionsStore.getState().reflections).toHaveLength(0);
  });

  test('when the free sessions are used up, the plans say why, and saved cards stay open', async () => {
    usePlansStore.setState({ used: 3 });
    useReflectionsStore.setState({ reflections: [saved('r1', 'Left on read')] });
    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('You’ve used this month’s 3 free sessions')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('start-session'));
    expect(await screen.findByText('You’ve used this month’s free sessions')).toBeTruthy();
    expect(screen.getByText(/Your saved cards are always yours to open/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('choose-plus'));
    expect(await screen.findByTestId('payments-note')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('plans-not-now'));

    await fireEvent.press(await screen.findByLabelText(/^Left on read/));
    expect(await screen.findByTestId('clarity-card')).toBeTruthy();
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
    await fireEvent.press(screen.getByTestId('delete-card'));
    expect(await screen.findByText('Cards you save will show up here')).toBeTruthy();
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
    useReflectionsStore.setState({ reflections: [saved('r1', 'One')] });
    await renderRouter(routes, { initialUrl: '/settings' });

    await fireEvent.press(await screen.findByTestId('delete-everything'));
    await fireEvent.press(screen.getByTestId('delete-everything'));

    expect(await screen.findByTestId('welcome-continue')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding');
    expect(useReflectionsStore.getState().reflections).toHaveLength(0);
  });

  test('withdrawing consent goes back to the promise step', async () => {
    await renderRouter(routes, { initialUrl: '/settings' });
    await fireEvent.press(await screen.findByTestId('withdraw-consent'));
    await fireEvent.press(screen.getByTestId('withdraw-consent'));

    expect(await screen.findByText('Before you continue')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding');
    await fireEvent.press(screen.getByTestId('promise-accept'));
    expect(await screen.findByText('Settings')).toBeTruthy();
  });
});
