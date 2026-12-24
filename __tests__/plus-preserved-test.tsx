/**
 * The Plus screens and purchases, kept for when subscriptions launch. Here the one switch is on,
 * as it will be once a store is connected and the owner approves; in the app it's off.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import TabsLayout from '@/app/(app)/(tabs)/_layout';
import ChatTab from '@/app/(app)/(tabs)/chat';
import HomeScreen from '@/app/(app)/(tabs)/index';
import SettingsScreen from '@/app/(app)/(tabs)/settings';
import AppLayout from '@/app/(app)/_layout';
import PlansScreen from '@/app/(app)/plans';
import RootLayout from '@/app/_layout';
import OnboardingLayout from '@/app/onboarding/_layout';
import OnboardingStart from '@/app/onboarding/index';
import PlusScreen from '@/app/onboarding/plus';
import ReadyScreen from '@/app/onboarding/ready';
import { auth } from '@/composition/auth';
import { billing } from '@/composition/billing';
import { useOnboardingStore, usePlansStore, useSessionStore } from '@/composition/stores';
import { ENABLE_PLUS_PURCHASES } from '@/config/features';
import { initialOnboardingData } from '@/domain/onboarding/steps';
import { PRIVACY_NOTICE_VERSION } from '@/domain/privacy/notice';
import { PURCHASE_NOTES } from '@/presentation/features/plans/use-entitlement';

jest.mock('@/config/features', () => ({ ENABLE_PLUS_PURCHASES: true }));

const routes = {
  _layout: RootLayout,
  'onboarding/_layout': OnboardingLayout,
  'onboarding/index': OnboardingStart,
  'onboarding/plus': PlusScreen,
  'onboarding/ready': ReadyScreen,
  '(app)/_layout': AppLayout,
  '(app)/(tabs)/_layout': TabsLayout,
  '(app)/(tabs)/index': HomeScreen,
  '(app)/(tabs)/chat': ChatTab,
  '(app)/(tabs)/settings': SettingsScreen,
  '(app)/plans': PlansScreen,
};

const at = '2026-01-01T00:00:00.000Z';
const promised = {
  ...initialOnboardingData,
  adultConfirmedAt: at,
  privacyConsent: { version: PRIVACY_NOTICE_VERSION, acceptedAt: at },
  safetyAcknowledgedAt: at,
};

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
  useOnboardingStore.setState(promised);
  usePlansStore.getState().reset();
  useSessionStore.getState().reset();
  jest.clearAllMocks();
});

test('the switch is on in this file only', () => {
  expect(ENABLE_PLUS_PURCHASES).toBe(true);
});

describe('the kept Plus screen', () => {
  test('shows Free and Plus with real prices, and never grants Plus without the store', async () => {
    await renderRouter(routes, { initialUrl: '/onboarding/plus' });

    expect(await screen.findByText('There’s more room to untangle things.')).toBeTruthy();
    expect(screen.getByTestId('plan-free')).toBeTruthy();
    expect(screen.getByText('SAVE 44%')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('plan-plus-monthly'));
    expect(screen.getByTestId('plan-plus-monthly')).toBeChecked();
    await fireEvent.press(screen.getByTestId('unlock-plus'));
    expect(await screen.findByTestId('purchase-note')).toHaveTextContent(
      PURCHASE_NOTES.unavailable,
    );
    expect(screen).toHavePathname('/onboarding/plus');
    expect(billing.entitlement()).toBe('free');

    await fireEvent.press(screen.getByTestId('continue-free'));
    expect(await screen.findByText('Your first session starts here.')).toBeTruthy();
  });

  test('a cancelled or failed checkout says so, and leaves Free as it was', async () => {
    const purchase = spy(billing, 'purchase')
      .mockResolvedValueOnce({ ok: false, reason: 'cancelled' })
      .mockResolvedValueOnce({ ok: false, reason: 'failed' });
    await renderRouter(routes, { initialUrl: '/onboarding/plus' });

    await fireEvent.press(await screen.findByTestId('unlock-plus'));
    expect(await screen.findByTestId('purchase-note')).toHaveTextContent(PURCHASE_NOTES.cancelled);
    expect(purchase).toHaveBeenLastCalledWith('plus-yearly');
    await fireEvent.press(screen.getByTestId('unlock-plus'));
    expect(await screen.findByTestId('purchase-note')).toHaveTextContent(PURCHASE_NOTES.failed);
    expect(screen).toHavePathname('/onboarding/plus');
  });

  test('the store’s yes goes on', async () => {
    let plan: 'free' | 'plus' = 'free';
    spy(billing, 'entitlement').mockImplementation(() => plan);
    spy(billing, 'purchase').mockImplementation(async () => {
      plan = 'plus';
      return { ok: true };
    });
    await renderRouter(routes, { initialUrl: '/onboarding/plus' });

    await fireEvent.press(await screen.findByTestId('unlock-plus'));
    expect(await screen.findByText('Your first session starts here.')).toBeTruthy();
  });

  test('someone who already has Plus goes past it', async () => {
    spy(billing, 'entitlement').mockImplementation(() => 'plus');
    await renderRouter(routes, { initialUrl: '/onboarding/plus' });
    expect(await screen.findByText('Your first session starts here.')).toBeTruthy();
  });
});

describe('the kept plans sheet', () => {
  test('opens from Settings, with Unlock Plus and Free', async () => {
    useOnboardingStore.setState({ ...promised, completedAt: at });
    await renderRouter(routes, { initialUrl: '/settings' });
    await fireEvent.press(await screen.findByTestId('open-plans'));

    expect(await screen.findByText('Plans')).toBeTruthy();
    expect(screen.getByTestId('choose-plus')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('choose-plus'));
    expect(await screen.findByTestId('purchase-note')).toHaveTextContent(/nothing was charged/);
  });

  test('explains the free limit when a new session can’t start', async () => {
    useOnboardingStore.setState({ ...promised, completedAt: at });
    usePlansStore.setState({ used: 3 });
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('start-session'));
    expect(await screen.findByText('You’ve used this month’s free sessions')).toBeTruthy();
  });
});
