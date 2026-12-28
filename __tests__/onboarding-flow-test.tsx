import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Linking } from 'react-native';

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
import NotForYouScreen from '@/app/not-for-you';
import OnboardingLayout from '@/app/onboarding/_layout';
import EveningScreen from '@/app/onboarding/evening';
import OnboardingStart from '@/app/onboarding/index';
import PlusScreen from '@/app/onboarding/plus';
import PreferencesScreen from '@/app/onboarding/preferences';
import PreviewScreen from '@/app/onboarding/preview';
import PromiseScreen from '@/app/onboarding/promise';
import ReadyScreen from '@/app/onboarding/ready';
import SupportScreen from '@/app/onboarding/support';
import PrivacyNoticeScreen from '@/app/privacy-notice';
import { OPENER, openerFor } from '@/application/guide/guide-lines';
import { accountRecord } from '@/composition/account';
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
import { STARTER_PROMPTS } from '@/domain/clarity/starters';
import { initialOnboardingData } from '@/domain/onboarding/steps';
import { PRIVACY_NOTICE_VERSION } from '@/domain/privacy/notice';
import { SAVE_PROBLEM } from '@/presentation/features/onboarding/components/save-problem';
import { CARD_EXPLAINERS } from '@/presentation/features/onboarding/content';
import { DOUBLE_TAP_MS } from '@/presentation/lib/double-tap';

const routes = {
  _layout: RootLayout,
  help: HelpScreen,
  'not-for-you': NotForYouScreen,
  'privacy-notice': PrivacyNoticeScreen,
  'onboarding/_layout': OnboardingLayout,
  'onboarding/index': OnboardingStart,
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
  '(app)/(tabs)/settings': SettingsScreen,
  '(app)/plans': PlansScreen,
  '(app)/personalize': PersonalizeScreen,
};

const at = '2026-01-01T00:00:00.000Z';
/** Everything the promise step records, for the current notice. */
const promised = {
  adultConfirmedAt: at,
  privacyConsent: { version: PRIVACY_NOTICE_VERSION, acceptedAt: at },
  safetyAcknowledgedAt: at,
};

/** What the demo account's record holds, as a real account's would on the server. */
async function record(email = 'sam@example.com'): Promise<Record<string, unknown>> {
  const records = JSON.parse((await AsyncStorage.getItem('ngm.demo-records')) ?? '{}');
  return records[email] ?? {};
}

/** Lets the account writes, and the screens waiting on them, finish. */
async function settle() {
  for (let tick = 0; tick < 10; tick += 1) {
    await act(async () => {});
  }
}

/** Signs in fresh, as an account that gave its age at sign-up unless told otherwise. */
async function signIn({ age = true }: { age?: boolean } = {}) {
  await auth.logOut();
  await AsyncStorage.setItem(
    'ngm.demo-records',
    JSON.stringify(age ? { 'sam@example.com': { adultConfirmedAt: at } } : {}),
  );
  await auth.logIn('sam@example.com', 'a-good-password');
  useOnboardingStore.getState().reset();
}

/** Spies restored after each test, even one that fails. */
const spies: jest.SpyInstance[] = [];
function spy<T extends object, K extends keyof T & string>(target: T, key: K) {
  const made = jest.spyOn(target, key as never) as unknown as jest.SpyInstance;
  spies.push(made);
  return made;
}
afterEach(() => {
  spies.splice(0).forEach((made) => made.mockRestore());
});

/** The account can't be reached for the next `times` writes. */
function accountOffline(times = 1) {
  const save = spy(accountRecord, 'save');
  for (let time = 0; time < times; time += 1) {
    save.mockRejectedValueOnce(new Error('offline'));
  }
  return save;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  await auth.load();
  // Everyone here has an account; signing up and logging in are tested in auth-flow-test.
  await signIn();
  usePlansStore.getState().reset();
  useSessionStore.getState().reset();
  usePreferencesStore.getState().reset();
  jest.clearAllMocks();
});

describe('onboarding', () => {
  test('six steps, then straight into a new session, fitted to what they picked', async () => {
    await renderRouter(routes, { initialUrl: '/' });

    // What the app does first, then what it doesn't, and one tap to agree.
    expect(await screen.findByText('A space to figure things out.')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding');
    expect(screen.getByLabelText('Step 1 of 6: Consent')).toBeTruthy();
    for (const row of [
      'Tell us what happened. Get everything off your mind, without judgment.',
      'Untangle your thoughts. Separate what you know from what you’re assuming.',
      'Find your next step. Explore your options. The decision stays yours.',
    ]) {
      expect(screen.getByLabelText(row)).toBeTruthy();
    }
    expect(screen.getByText('A FEW THINGS WORTH KNOWING')).toBeTruthy();
    // Seeing the screen isn't agreeing to it.
    expect(useOnboardingStore.getState().privacyConsent).toBeNull();
    await fireEvent.press(screen.getByTestId('promise-accept'));

    expect(await screen.findByText('What tends to get stuck in your head?')).toBeTruthy();
    expect(screen.getByLabelText('Step 2 of 6: Interests')).toBeTruthy();
    expect(screen.getByTestId('preferences-done')).toHaveTextContent('Skip for now');
    await fireEvent.press(screen.getByTestId('interest-friendship'));
    await fireEvent.press(screen.getByTestId('interest-dating'));
    expect(screen.getByTestId('interests-confirm')).toHaveTextContent(
      'Your experience will start with what matters to you.',
    );
    await fireEvent.press(screen.getByTestId('preferences-done'));

    expect(
      await screen.findByText('When something is bothering you, what helps most?'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Step 3 of 6: Support')).toBeTruthy();
    for (const label of [
      'Just listen',
      'Help me understand',
      'Help me decide',
      'Help me find the right words',
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    await fireEvent.press(screen.getByTestId('support-decide'));
    expect(screen.getByTestId('support-decide')).toBeChecked();
    await fireEvent.press(screen.getByTestId('support-done'));

    // The real card, labelled as an example, for the first thing they picked.
    expect(await screen.findByText('Imagine seeing things this clearly.')).toBeTruthy();
    expect(screen.getByLabelText('Step 4 of 6: Your Card')).toBeTruthy();
    expect(screen.getByTestId('example-card')).toBeTruthy();
    expect(screen.getByLabelText('Example Clarity Card')).toBeTruthy();
    expect(screen.getByText('When a friend stops making plans')).toBeTruthy();
    expect(screen.queryByText(CARD_EXPLAINERS.assume)).toBeNull();
    await fireEvent.press(screen.getByTestId('explain-what-i-may-be-assuming'));
    expect(screen.getByText(CARD_EXPLAINERS.assume)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('preview-continue'));

    // The evening call is offered, at a time they pick, and set only on a yes.
    expect(await screen.findByText('A call in the evening?')).toBeTruthy();
    expect(screen.getByLabelText('Step 5 of 6: Evening')).toBeTruthy();
    expect(usePreferencesStore.getState().eveningCall).toBeNull();
    await fireEvent.press(screen.getByTestId('evening-21-0'));
    expect(screen.getByTestId('evening-yes')).toHaveTextContent(/Call me at 9:00 pm/);
    await fireEvent.press(screen.getByTestId('evening-yes'));

    // No plans: straight to how the first chat will open.
    expect(await screen.findByText('Your first session starts here.')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding/ready');
    expect(screen.getByLabelText('Step 6 of 6: Start')).toBeTruthy();
    expect(screen.queryByText(/Plus/)).toBeNull();
    expect(screen.getByText(openerFor('decide').text)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ready-start'));

    await waitFor(() => expect(screen).toHavePathname('/chat'));
    expect(await screen.findByText(openerFor('decide').text)).toBeTruthy();
    expect(useSessionStore.getState().messages.filter((m) => m.from === 'you')).toEqual([]);
    expect(useSessionStore.getState().supportMode).toBe('decide');
    // Their interests start the words off, if they'd like, in the order they picked them.
    expect(screen.getByTestId('starter-0')).toHaveTextContent(STARTER_PROMPTS.friendship);
    expect(screen.getByTestId('starter-1')).toHaveTextContent(STARTER_PROMPTS.dating);

    const state = useOnboardingStore.getState();
    expect(state.privacyConsent?.version).toBe(PRIVACY_NOTICE_VERSION);
    expect(state.interests).toEqual(['friendship', 'dating']);
    expect(state.supportMode).toBe('decide');
    expect(state.completedAt).not.toBeNull();
    expect(state.openFirstSession).toBe(false);
    // And the account has it all, for the next phone.
    await settle();
    expect(await record()).toMatchObject({
      adultConfirmedAt: at,
      privacyConsent: { version: PRIVACY_NOTICE_VERSION },
      onboardingCompletedAt: state.completedAt,
      interests: ['friendship', 'dating'],
      supportMode: 'decide',
    });
    expect(usePreferencesStore.getState().eveningCall).toEqual({ hour: 21, minute: 0 });
  });

  test('everything but the promise can be skipped, and Home is there too', async () => {
    useOnboardingStore.setState(promised);
    await renderRouter(routes, { initialUrl: '/onboarding/preferences' });

    await fireEvent.press(await screen.findByTestId('preferences-done'));
    expect(await screen.findByTestId('support-done')).toHaveTextContent('Skip for now');
    await fireEvent.press(screen.getByTestId('support-done'));
    // Nothing picked: the general example.
    expect(await screen.findByText('When a friend stops making plans')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('preview-continue'));
    await fireEvent.press(await screen.findByTestId('evening-skip'));
    expect(await screen.findByText(OPENER.text)).toBeTruthy();
    expect(usePreferencesStore.getState().eveningCall).toBeNull();
    await fireEvent.press(screen.getByTestId('ready-home'));

    expect(await screen.findByTestId('start-session')).toBeTruthy();
    expect(screen).toHavePathname('/');
    expect(useOnboardingStore.getState()).toMatchObject({ interests: [], supportMode: null });
  });

  test('going back moves the progress back with it', async () => {
    useOnboardingStore.setState(promised);
    await renderRouter(routes, { initialUrl: '/onboarding/preferences' });
    await fireEvent.press(await screen.findByTestId('preferences-done'));
    expect(await screen.findByLabelText('Step 3 of 6: Support')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(await screen.findByLabelText('Step 2 of 6: Interests')).toBeTruthy();
  });

  test('up to three interests; the rest rest until one is taken off', async () => {
    useOnboardingStore.setState(promised);
    await renderRouter(routes, { initialUrl: '/onboarding/preferences' });

    for (const id of ['overthinking', 'work', 'decisions']) {
      await fireEvent.press(await screen.findByTestId(`interest-${id}`));
    }
    expect(screen.getByTestId('interest-dating')).toBeDisabled();
    await fireEvent.press(screen.getByTestId('interest-dating'));
    expect(screen.getByTestId('interest-dating')).not.toBeChecked();

    await fireEvent.press(screen.getByTestId('interest-work'));
    await fireEvent.press(screen.getByTestId('interest-dating'));
    await fireEvent.press(screen.getByTestId('preferences-done'));
    await settle();
    expect(useOnboardingStore.getState().interests).toEqual([
      'overthinking',
      'decisions',
      'dating',
    ]);
  });

  test('the six situations, in their order and words', async () => {
    useOnboardingStore.setState(promised);
    await renderRouter(routes, { initialUrl: '/onboarding/preferences' });
    expect(await screen.findByText('Replaying conversations')).toBeTruthy();
    for (const label of [
      'Decisions',
      'Work and school',
      'Dating',
      'Friendships and family',
      'Saying things clearly',
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  test('the example card follows their first interest', async () => {
    useOnboardingStore.setState({ ...promised, interests: ['work', 'dating'] });
    await renderRouter(routes, { initialUrl: '/onboarding/preview' });
    expect(await screen.findByText('Overlooked in a group project')).toBeTruthy();
  });

  test('with no interest picked, the example card follows what helps most', async () => {
    useOnboardingStore.setState({ ...promised, interests: [], supportMode: 'wording' });
    await renderRouter(routes, { initialUrl: '/onboarding/preview' });
    expect(await screen.findByText('Something I haven’t said')).toBeTruthy();
  });

  test('a step the account can’t save stays put, keeps the picks, and Retry saves the same', async () => {
    useOnboardingStore.setState(promised);
    const save = accountOffline();
    await renderRouter(routes, { initialUrl: '/onboarding/preferences' });

    await fireEvent.press(await screen.findByTestId('interest-work'));
    await fireEvent.press(screen.getByTestId('preferences-done'));
    expect(await screen.findByTestId('save-problem')).toHaveTextContent(SAVE_PROBLEM);
    expect(screen).toHavePathname('/onboarding/preferences');
    expect(useOnboardingStore.getState().interests).toEqual([]);
    expect(screen.getByTestId('interest-work')).toBeChecked();

    await fireEvent.press(screen.getByTestId('save-retry'));
    expect(
      await screen.findByText('When something is bothering you, what helps most?'),
    ).toBeTruthy();
    expect(useOnboardingStore.getState().interests).toEqual(['work']);
    // The same write both times.
    expect(save.mock.calls).toEqual([[{ interests: ['work'] }], [{ interests: ['work'] }]]);
  });

  test('consent that can’t be saved isn’t recorded, and nothing goes on', async () => {
    accountOffline();
    await renderRouter(routes, { initialUrl: '/' });

    await fireEvent.press(await screen.findByTestId('promise-accept'));
    expect(await screen.findByTestId('save-problem')).toBeTruthy();
    expect(useOnboardingStore.getState().privacyConsent).toBeNull();
    expect(screen).toHavePathname('/onboarding');

    await fireEvent.press(screen.getByTestId('save-retry'));
    expect(await screen.findByText('What tends to get stuck in your head?')).toBeTruthy();
    expect(useOnboardingStore.getState().privacyConsent?.version).toBe(PRIVACY_NOTICE_VERSION);
  });

  test('onboarding is finished only once the account has it', async () => {
    useOnboardingStore.setState(promised);
    accountOffline();
    await renderRouter(routes, { initialUrl: '/onboarding/ready' });

    await fireEvent.press(await screen.findByTestId('ready-home'));
    expect(await screen.findByTestId('save-problem')).toBeTruthy();
    expect(useOnboardingStore.getState().completedAt).toBeNull();
    expect(screen).toHavePathname('/onboarding/ready');

    await fireEvent.press(screen.getByTestId('save-retry'));
    expect(await screen.findByTestId('start-session')).toBeTruthy();
    await settle();
    expect((await record()).onboardingCompletedAt).toBeTruthy();
  });

  test('someone new from Google’s log-in is asked their age; under 18, the new account goes', async () => {
    await auth.logOut();
    await auth.continueWithGoogle(null);
    useOnboardingStore.getState().reset();
    expect(auth.user()?.newAccount).toBe(true);
    const discard = spy(auth, 'discardNewAccount');
    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('When were you born?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('age-month-1'));
    await fireEvent.changeText(
      screen.getByTestId('age-year'),
      String(new Date().getFullYear() - 16),
    );
    await fireEvent.press(screen.getByTestId('age-continue'));

    expect(await screen.findByText('Come back at 18')).toBeTruthy();
    expect(screen.getByLabelText('Call 988 Lifeline on 9 8 8')).toBeTruthy();
    await settle();
    expect(discard).toHaveBeenCalledTimes(1);
    expect(auth.user()).toBeNull();
    // No record was ever made, and nothing about the age was kept.
    expect(await record('google@demo.example')).toEqual({});
    expect(useOnboardingStore.getState().adultConfirmedAt).toBeNull();
    expect(
      JSON.stringify(await AsyncStorage.multiGet(await AsyncStorage.getAllKeys())),
    ).not.toMatch(String(new Date().getFullYear() - 16));
  });

  test('someone new from Google’s log-in who is 18 or older gets a record with the outcome only', async () => {
    await auth.logOut();
    await auth.continueWithGoogle(null);
    useOnboardingStore.getState().reset();
    await renderRouter(routes, { initialUrl: '/' });

    await fireEvent.press(await screen.findByTestId('age-month-6'));
    await fireEvent.changeText(screen.getByTestId('age-year'), '2000');
    await fireEvent.press(screen.getByTestId('age-continue'));

    expect(await screen.findByText('A space to figure things out.')).toBeTruthy();
    await settle();
    expect(await record('google@demo.example')).toEqual({
      adultConfirmedAt: useOnboardingStore.getState().adultConfirmedAt,
    });
  });

  test('an established account without an age is asked, and under 18 is blocked but never deleted', async () => {
    await signIn({ age: false });
    const discard = spy(auth, 'discardNewAccount');
    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('When were you born?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('age-month-1'));
    await fireEvent.changeText(
      screen.getByTestId('age-year'),
      String(new Date().getFullYear() - 16),
    );
    await fireEvent.press(screen.getByTestId('age-continue'));

    expect(await screen.findByText('Come back at 18')).toBeTruthy();
    expect(discard).not.toHaveBeenCalled();
    expect(auth.user()).not.toBeNull();
    // The existing way to delete an account is there. The account keeps the outcome only, so
    // clearing this browser's storage and signing in again doesn't open the app.
    expect(screen.getByTestId('under-18-delete-account')).toBeTruthy();
    await settle();
    expect(await record()).toEqual({ ageBlockedAt: expect.any(String) });
    await act(async () => {
      await auth.logOut();
      useOnboardingStore.getState().reset();
      await auth.logIn('sam@example.com', 'a-good-password');
    });
    expect(await screen.findByText('Come back at 18')).toBeTruthy();
  });

  test('someone turning 18 this month is asked the day, and is 18 only from the birthday', async () => {
    const realNow = Date.now();
    try {
      await signIn({ age: false });
      await renderRouter(routes, { initialUrl: '/' });
      jest.setSystemTime(new Date(2026, 11, 20, 12));
      await fireEvent.press(await screen.findByTestId('age-month-11'));
      await fireEvent.changeText(screen.getByTestId('age-year'), '2008');
      expect(screen.queryByTestId('age-day')).toBeNull();
      await fireEvent.press(screen.getByTestId('age-month-12'));
      expect(screen.getByTestId('age-continue')).toBeDisabled();
      await fireEvent.changeText(screen.getByTestId('age-day'), '32');
      await fireEvent.press(screen.getByTestId('age-continue'));
      expect(screen.getByText(/Type the day of the month/)).toBeTruthy();
      await fireEvent.changeText(screen.getByTestId('age-day'), '21');
      await fireEvent.press(screen.getByTestId('age-continue'));
      expect(await screen.findByText('Come back at 18')).toBeTruthy();
    } finally {
      jest.setSystemTime(realNow);
    }
  });

  test('an account that gave its age isn’t asked again', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    expect(await screen.findByText('A space to figure things out.')).toBeTruthy();
    expect(screen.queryByText('When were you born?')).toBeNull();
  });

  test('a development build can restart onboarding from the under-18 screen', async () => {
    useOnboardingStore.setState({
      ...initialOnboardingData,
      ageBlockedAt: '2026-12-19T10:00:00.000Z',
    });
    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('Come back at 18')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('dev-restart-onboarding'));

    expect(await screen.findByText('A space to figure things out.')).toBeTruthy();
    expect(screen).toHavePathname('/onboarding');
    expect(useOnboardingStore.getState().ageBlockedAt).toBeNull();
  });

  test.each(['/chat', '/settings', '/onboarding/preview', '/plans', '/onboarding/plus'])(
    'a store build has no way past the under-18 screen, even straight to %s',
    async (url) => {
      const globals = globalThis as { __DEV__?: boolean };
      const wasDev = globals.__DEV__;
      globals.__DEV__ = false;
      try {
        useOnboardingStore.setState({
          ...initialOnboardingData,
          ...promised,
          completedAt: at,
          ageBlockedAt: '2026-12-19T10:00:00.000Z',
        });
        await renderRouter(routes, { initialUrl: url });

        expect(await screen.findByText('Come back at 18')).toBeTruthy();
        expect(screen).toHavePathname('/not-for-you');
        expect(screen.queryByTestId('dev-restart-onboarding')).toBeNull();
      } finally {
        globals.__DEV__ = wasDev;
      }
    },
  );

  test('logging out from the under-18 screen leaves the app closed', async () => {
    useOnboardingStore.setState({ ...initialOnboardingData, ageBlockedAt: at });
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByTestId('under-18-log-out'));
    await settle();
    expect(auth.user()).toBeNull();
    expect(screen.getByText('Come back at 18')).toBeTruthy();
    expect(useOnboardingStore.getState().ageBlockedAt).toBe(at);
  });

  test('a returning person agrees once to an updated notice, and isn’t asked again', async () => {
    useOnboardingStore.setState({
      ...initialOnboardingData,
      adultConfirmedAt: at,
      privacyConsent: { version: 'an-older-version', acceptedAt: at },
      safetyAcknowledgedAt: at,
      completedAt: at,
    });
    await renderRouter(routes, { initialUrl: '/' });

    expect(await screen.findByText('Before you continue')).toBeTruthy();
    expect(screen.queryByLabelText(/^Step 1 of 6/)).toBeNull();
    await fireEvent.press(screen.getByTestId('promise-accept'));

    expect(await screen.findByText('Clarity before you react.')).toBeTruthy();
    expect(screen).toHavePathname('/');
    await settle();
    expect(await record()).toMatchObject({
      privacyConsent: { version: PRIVACY_NOTICE_VERSION },
      onboardingCompletedAt: at,
    });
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

  test('your starting point is saved in Settings, here and on the account, for new sessions', async () => {
    useOnboardingStore.setState({ ...promised, completedAt: at, interests: ['dating'] });
    await renderRouter(routes, { initialUrl: '/settings' });

    expect(await screen.findByLabelText(/^What gets stuck in your head\. Dating/)).toBeTruthy();
    expect(
      screen.getByText(
        'These preferences guide how new Clarity Sessions begin. They won’t change conversations you’ve already started.',
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByTestId('open-support'));
    await fireEvent.press(await screen.findByTestId('support-listen'));
    await fireEvent.press(screen.getByTestId('interest-dating'));
    await fireEvent.press(screen.getByTestId('interest-work'));
    // Nothing is saved until Save changes.
    expect(useOnboardingStore.getState().supportMode).toBeNull();
    await fireEvent.press(screen.getByTestId('personalize-save'));

    expect(await screen.findByTestId('preferences-saved')).toBeTruthy();
    expect(useOnboardingStore.getState()).toMatchObject({
      interests: ['work'],
      supportMode: 'listen',
    });
    await settle();
    expect(await record()).toMatchObject({ interests: ['work'], supportMode: 'listen' });
    await fireEvent.press(screen.getByTestId('personalize-done'));
    expect(await screen.findByLabelText('What helps most. Just listen')).toBeTruthy();
  });

  test('a starting point that can’t be saved goes back to what was saved, and says so', async () => {
    useOnboardingStore.setState({ ...promised, completedAt: at, interests: ['dating'] });
    accountOffline();
    await renderRouter(routes, { initialUrl: '/personalize' });

    await fireEvent.press(await screen.findByTestId('interest-work'));
    await fireEvent.press(screen.getByTestId('support-decide'));
    await fireEvent.press(screen.getByTestId('personalize-save'));

    expect(await screen.findByTestId('preferences-problem')).toHaveTextContent(
      'Couldn’t save your changes. Please try again.',
    );
    expect(screen.queryByTestId('preferences-saved')).toBeNull();
    expect(screen).toHavePathname('/personalize');
    expect(screen.getByTestId('interest-work')).not.toBeChecked();
    expect(screen.getByTestId('support-decide')).not.toBeChecked();
    expect(useOnboardingStore.getState()).toMatchObject({
      interests: ['dating'],
      supportMode: null,
    });
  });

  test('the full privacy notice, naming the AI provider and what the account keeps, opens from the promise step', async () => {
    await renderRouter(routes, { initialUrl: '/onboarding/promise' });

    await fireEvent.press(
      await screen.findByLabelText('Private by default. Read the privacy notice'),
    );

    expect(await screen.findByText('Privacy notice')).toBeTruthy();
    expect(screen.getByText('Which AI reads your words')).toBeTruthy();
    expect(screen.getByText(/sent through our server to Anthropic/)).toBeTruthy();
    expect(screen.getByText(/Your account also keeps how you set up the app/)).toBeTruthy();
    expect(screen.getByText(/never holds anything you write in a session/)).toBeTruthy();
    // Reading it isn't agreeing to it.
    expect(useOnboardingStore.getState().privacyConsent).toBeNull();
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

    expect(await screen.findByText('What tends to get stuck in your head?')).toBeTruthy();
    expect(screen.getByTestId('interest-friendship')).toBeChecked();
    expect(screen.getByTestId('interest-dating')).not.toBeChecked();
    expect(screen.getByTestId('preferences-done')).toHaveTextContent('Continue');
  });

  test('a refresh in the middle of onboarding stays on the same step', async () => {
    useOnboardingStore.setState({ ...promised, interests: ['work'], supportMode: 'understand' });
    await renderRouter(routes, { initialUrl: '/onboarding/support' });

    expect(await screen.findByTestId('support-understand')).toBeChecked();
    expect(screen.getByLabelText('Step 3 of 6: Support')).toBeTruthy();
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

  test.each(['support', 'preview', 'evening', 'plus', 'ready'])(
    'a link straight to the %s step goes to the start until the promise is made',
    async (step) => {
      await renderRouter(routes, { initialUrl: `/onboarding/${step}` });
      expect(await screen.findByText('A space to figure things out.')).toBeTruthy();
      expect(screen).toHavePathname('/onboarding');
      expect(useOnboardingStore.getState().completedAt).toBeNull();
    },
  );

  test('without consent, nothing that reaches the AI can open', async () => {
    useOnboardingStore.setState({ adultConfirmedAt: at, completedAt: at });
    await renderRouter(routes, { initialUrl: '/chat' });

    expect(await screen.findByText('Before you continue')).toBeTruthy();
    expect(screen.queryByTestId('chat-input')).toBeNull();
  });

  test('someone who finished onboarding before isn’t sent through it again', async () => {
    useOnboardingStore.setState({ ...promised, completedAt: at });
    await renderRouter(routes, { initialUrl: '/onboarding/support' });
    expect(await screen.findByTestId('start-session')).toBeTruthy();
    expect(screen).toHavePathname('/');
  });

  test('a returning person can delete everything instead, here and on the account', async () => {
    useOnboardingStore.setState({
      ...promised,
      privacyConsent: { version: 'an-older-version', acceptedAt: at },
      completedAt: at,
      interests: ['dating'],
    });
    await AsyncStorage.setItem(
      'ngm.demo-records',
      JSON.stringify({
        'sam@example.com': {
          adultConfirmedAt: at,
          onboardingCompletedAt: at,
          interests: ['dating'],
          supportMode: 'listen',
        },
      }),
    );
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

    // Back to the start of onboarding; the account still knows they're 18 or older.
    expect(await screen.findByText('A space to figure things out.')).toBeTruthy();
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
    await settle();
    // Settings go too, and the phone's defaults aren't sent back in their place.
    expect(await record()).toEqual({
      adultConfirmedAt: at,
      privacyConsent: null,
      safetyAcknowledgedAt: null,
      onboardingCompletedAt: null,
      interests: [],
      supportMode: null,
      preferences: null,
      plusRequestedAt: null,
    });
  });

  test('deleting everything that can’t reach the account deletes nothing, and says so', async () => {
    useOnboardingStore.setState({
      ...promised,
      privacyConsent: { version: 'an-older-version', acceptedAt: at },
      completedAt: at,
    });
    useReflectionsStore.setState({ reflections: sampleReflections() });
    spy(accountRecord, 'clearSetup').mockRejectedValueOnce(new Error('offline'));
    await renderRouter(routes, { initialUrl: '/' });

    await fireEvent.press(await screen.findByTestId('promise-delete'));
    await act(async () => jest.advanceTimersByTime(DOUBLE_TAP_MS));
    await fireEvent.press(screen.getByTestId('promise-delete'));

    expect(await screen.findByTestId('delete-problem')).toBeTruthy();
    expect(useReflectionsStore.getState().reflections).not.toHaveLength(0);
    expect(useOnboardingStore.getState().completedAt).toBe(at);
  });
});
