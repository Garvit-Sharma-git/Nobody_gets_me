import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import TabsLayout from '@/app/(app)/(tabs)/_layout';
import ChatTab from '@/app/(app)/(tabs)/chat';
import HistoryScreen from '@/app/(app)/(tabs)/history';
import HomeScreen from '@/app/(app)/(tabs)/index';
import SettingsScreen from '@/app/(app)/(tabs)/settings';
import AppLayout from '@/app/(app)/_layout';
import PersonalizeScreen from '@/app/(app)/personalize';
import PlansScreen from '@/app/(app)/plans';
import RootLayout from '@/app/_layout';
import HelpScreen from '@/app/help';
import OnboardingLayout from '@/app/onboarding/_layout';
import OnboardingStart from '@/app/onboarding/index';
import PlusScreen from '@/app/onboarding/plus';
import PrivacyNoticeScreen from '@/app/privacy-notice';
import { FREE_LIMIT, OPENER } from '@/application/guide/guide-lines';
import { EngineError } from '@/application/ports/reflection-engine';
import { auth } from '@/composition/auth';
import { reflectionEngine } from '@/composition/backend';
import { billing, plusPurchase } from '@/composition/billing';
import {
  useOnboardingStore,
  usePlansStore,
  useReflectionsStore,
  useSessionStore,
} from '@/composition/stores';
import { ENABLE_PLUS_PURCHASES } from '@/config/features';
import { sampleReflections } from '@/domain/cards/samples';
import { GENERAL_STARTERS, STARTER_PROMPTS } from '@/domain/clarity/starters';
import type { Interest } from '@/domain/clarity/taxonomy';
import { initialOnboardingData } from '@/domain/onboarding/steps';
import { PRIVACY_NOTICE_VERSION } from '@/domain/privacy/notice';

const routes = {
  _layout: RootLayout,
  help: HelpScreen,
  'privacy-notice': PrivacyNoticeScreen,
  'onboarding/_layout': OnboardingLayout,
  'onboarding/index': OnboardingStart,
  'onboarding/plus': PlusScreen,
  '(app)/_layout': AppLayout,
  '(app)/(tabs)/_layout': TabsLayout,
  '(app)/(tabs)/index': HomeScreen,
  '(app)/(tabs)/history': HistoryScreen,
  '(app)/(tabs)/chat': ChatTab,
  '(app)/(tabs)/settings': SettingsScreen,
  '(app)/plans': PlansScreen,
  '(app)/personalize': PersonalizeScreen,
};

const at = '2026-12-13T10:00:00.000Z';

/** Signed in, onboarding done, with these interests. */
function finishedWith(interests: Interest[]) {
  useOnboardingStore.setState({
    ...initialOnboardingData,
    adultConfirmedAt: at,
    privacyConsent: { version: PRIVACY_NOTICE_VERSION, acceptedAt: at },
    safetyAcknowledgedAt: at,
    completedAt: at,
    interests,
  });
}

const spies: jest.SpyInstance[] = [];
function spy<T extends object, K extends keyof T & string>(target: T, key: K) {
  const made = jest.spyOn(target, key as never) as unknown as jest.SpyInstance;
  spies.push(made);
  return made;
}
afterEach(() => {
  spies.splice(0).forEach((made) => made.mockRestore());
});

beforeEach(async () => {
  await AsyncStorage.clear();
  await auth.load();
  await auth.logIn('sam@example.com', 'a-good-password');
  finishedWith([]);
  useSessionStore.getState().reset();
  usePlansStore.getState().reset();
  useReflectionsStore.setState({ reflections: [] });
  jest.clearAllMocks();
});

/** The starter prompts on screen, in order. */
const shownPrompts = () =>
  screen.queryAllByTestId(/^starter-\d$/).map((prompt) => prompt.props.accessibilityLabel);

describe('starter prompts', () => {
  test('one for each interest, in the order picked, filled to three with general ones', async () => {
    finishedWith(['work', 'communication']);
    await renderRouter(routes, { initialUrl: '/chat' });
    expect(await screen.findByText(OPENER.text)).toBeTruthy();
    expect(shownPrompts()).toEqual([
      STARTER_PROMPTS.work,
      STARTER_PROMPTS.communication,
      GENERAL_STARTERS[0],
    ]);
  });

  test('three interests give exactly their three', async () => {
    finishedWith(['dating', 'decisions', 'friendship']);
    await renderRouter(routes, { initialUrl: '/chat' });
    expect(await screen.findByTestId('starter-prompts')).toBeTruthy();
    expect(shownPrompts()).toEqual([
      STARTER_PROMPTS.dating,
      STARTER_PROMPTS.decisions,
      STARTER_PROMPTS.friendship,
    ]);
  });

  test('with no interests, the three general ones', async () => {
    await renderRouter(routes, { initialUrl: '/chat' });
    expect(await screen.findByTestId('starter-prompts')).toBeTruthy();
    expect(shownPrompts()).toEqual(GENERAL_STARTERS);
  });

  test('a tap puts the words in the box, cursor at the end, and sends nothing', async () => {
    finishedWith(['decisions']);
    await renderRouter(routes, { initialUrl: '/chat' });
    await fireEvent.press(await screen.findByTestId('starter-0'));

    const input = screen.getByTestId('chat-input');
    expect(input.props.value).toBe(STARTER_PROMPTS.decisions);
    expect(input.props.selection).toEqual({
      start: STARTER_PROMPTS.decisions.length,
      end: STARTER_PROMPTS.decisions.length,
    });
    expect(useSessionStore.getState().messages.filter((message) => message.from === 'you')).toEqual(
      [],
    );
    // Still theirs to change.
    await fireEvent.changeText(input, `${STARTER_PROMPTS.decisions} Moving, or staying.`);
    expect(screen.getByTestId('chat-input').props.value).toMatch(/Moving, or staying\.$/);
  });

  test('typing puts them away for the rest of the chat, even once the box is empty again', async () => {
    await renderRouter(routes, { initialUrl: '/chat' });
    const input = await screen.findByTestId('chat-input');
    expect(screen.getByTestId('starter-prompts')).toBeTruthy();
    await fireEvent.changeText(input, 'S');
    expect(screen.queryByTestId('starter-prompts')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('chat-input'), '');
    expect(screen.queryByTestId('starter-prompts')).toBeNull();
  });

  test('hidden stays hidden in this chat, and a new chat brings them back', async () => {
    await renderRouter(routes, { initialUrl: '/chat' });
    await fireEvent.press(await screen.findByTestId('starters-dismiss'));
    expect(screen.queryByTestId('starter-prompts')).toBeNull();

    await fireEvent.press(screen.getByTestId('tab-home'));
    await fireEvent.press(await screen.findByTestId('tab-chat'));
    expect(await screen.findByText(OPENER.text)).toBeTruthy();
    expect(screen.queryByTestId('starter-prompts')).toBeNull();
    // Not kept anywhere beyond this chat.
    expect(await AsyncStorage.getItem('ngm.onboarding')).not.toMatch(/starter/i);

    await act(async () => useSessionStore.getState().reset());
    await fireEvent.press(screen.getByTestId('tab-home'));
    await fireEvent.press(await screen.findByTestId('start-session'));
    expect(await screen.findByTestId('starter-prompts')).toBeTruthy();
  });

  test('a conversation with something already said shows none', async () => {
    await renderRouter(routes, { initialUrl: '/chat' });
    await fireEvent.changeText(await screen.findByTestId('chat-input'), 'They haven’t replied.');
    await fireEvent.press(screen.getByTestId('chat-send'));
    expect(await screen.findByTestId('make-my-card')).toBeTruthy();
    expect(screen.queryByTestId('starter-prompts')).toBeNull();
  });
});

describe('with Plus purchases off', () => {
  test('the switch is off', () => {
    expect(ENABLE_PLUS_PURCHASES).toBe(false);
  });

  test.each(['/plans', '/onboarding/plus'])(
    'a link to %s goes Home, and shows no plans',
    async (url) => {
      const purchase = spy(billing, 'purchase');
      await renderRouter(routes, { initialUrl: url });
      expect(await screen.findByTestId('start-session')).toBeTruthy();
      expect(screen).toHavePathname('/');
      expect(screen.queryByTestId('plan-plus')).toBeNull();
      expect(screen.queryByTestId('choose-plus')).toBeNull();
      expect(screen.queryByTestId('unlock-plus')).toBeNull();
      expect(screen.queryByText(/isn’t available to buy/)).toBeNull();
      expect(purchase).not.toHaveBeenCalled();
    },
  );

  test('Settings shows the free sessions left, with nothing to buy', async () => {
    await renderRouter(routes, { initialUrl: '/settings' });
    expect(await screen.findByTestId('plan-free-info')).toHaveTextContent(
      /3 of 3 Clarity Sessions left this month/,
    );
    expect(screen.queryByTestId('open-plans')).toBeNull();
    expect(screen.queryByText(/upgrade|unlock plus|subscribe/i)).toBeNull();
  });

  test('buying can’t start, and the billing provider is never asked', async () => {
    const purchase = spy(billing, 'purchase');
    const entitlement = spy(billing, 'entitlement');
    await expect(plusPurchase.purchase('plus-yearly')).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect(plusPurchase.entitlement()).toBe('free');
    expect(purchase).not.toHaveBeenCalled();
    expect(entitlement).not.toHaveBeenCalled();
  });
});

describe('the free sessions', () => {
  test('the server’s limit holds whatever the phone says, with the server’s date', async () => {
    // The phone thinks there are sessions left, as if its count had been changed.
    usePlansStore.setState({ used: 0 });
    spy(reflectionEngine, 'converse').mockRejectedValueOnce(
      new EngineError('free-limit', { resetsOn: '2027-01-01' }),
    );
    await renderRouter(routes, { initialUrl: '/chat' });
    await fireEvent.changeText(await screen.findByTestId('chat-input'), 'Something happened.');
    await fireEvent.press(screen.getByTestId('chat-send'));

    expect(await screen.findByText(FREE_LIMIT.text)).toBeTruthy();
    expect(await screen.findByTestId('session-limit')).toBeTruthy();
    expect(screen.getByTestId('session-limit-body')).toHaveTextContent(
      'Your three Clarity Sessions for this month have been used. Your free Clarity Sessions will be available again on January 1, 2027.',
    );
    expect(screen.queryByTestId('chat-input')).toBeNull();
  });

  test('saved cards and help stay open after the limit', async () => {
    usePlansStore.setState({ used: 3 });
    useReflectionsStore.setState({ reflections: sampleReflections() });
    await renderRouter(routes, { initialUrl: '/chat' });

    expect(await screen.findByTestId('session-limit')).toBeTruthy();
    // Exactly two ways on, neither of them a purchase.
    expect(screen.getByTestId('limit-saved-cards')).toHaveTextContent('View saved Clarity Cards');
    expect(screen.getByTestId('limit-home')).toHaveTextContent('Return to Home');

    await fireEvent.press(screen.getByTestId('limit-home'));
    expect(await screen.findByTestId('start-session')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tab-settings'));
    await fireEvent.press(await screen.findByTestId('open-help'));
    expect(await screen.findByLabelText('Call 988 Lifeline on 9 8 8')).toBeTruthy();
  });
});
