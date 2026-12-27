import { createGuide } from '@/application/guide/guide';
import { freshOpener, OPENER, OPENING_QUESTIONS, openerFor } from '@/application/guide/guide-lines';
import { createOnboarding } from '@/application/onboarding/onboarding';
import { createPlusPurchase } from '@/application/plans/plus-purchase';
import type { AccountRecord, AccountRecordChanges } from '@/application/ports/account-record';
import type { AuthUser } from '@/application/ports/auth';
import type { Billing } from '@/application/ports/billing';
import type { ReflectionEngine } from '@/application/ports/reflection-engine';
import { useOnboardingStore } from '@/composition/stores';
import { ENABLE_PLUS_PURCHASES } from '@/config/features';
import {
  getAppStatus,
  initialOnboardingData,
  ONBOARDING_STEPS,
  STEP_LABELS,
  withAccountSetup,
} from '@/domain/onboarding/steps';
import {
  type AccountSetup,
  DEFAULT_SUPPORT_MODE,
  SUPPORT_MODES,
  type SupportMode,
  supportModeOf,
} from '@/domain/onboarding/types';
import { PLANS, yearlyPerMonth, yearlySaving } from '@/domain/plans/plans';
import { snapshotOf } from '@/domain/session/session';
import { setupOf, storedChanges } from '@/infrastructure/auth/account-setup';
import { noBilling } from '@/infrastructure/billing/no-billing';
import { createSessionStore } from '@/infrastructure/stores/session-store';
import {
  GENERAL_PREVIEW,
  PREVIEW_CARDS,
  previewCardFor,
} from '@/presentation/features/onboarding/content';

const at = '2026-12-13T10:00:00.000Z';
const later = '2026-12-20T10:00:00.000Z';

const finished: AccountSetup = {
  privacyConsent: { version: 'v2', acceptedAt: at },
  safetyAcknowledgedAt: at,
  completedAt: at,
  interests: ['dating', 'work'],
  supportMode: 'decide',
};

const user = (setup: AccountSetup | null, adultConfirmedAt: string | null = at): AuthUser => ({
  id: 'u1',
  email: 'sam@example.com',
  adultConfirmedAt,
  ageBlockedAt: null,
  setup,
  newAccount: false,
});

describe('onboarding’s steps', () => {
  test('six after signing in, with their names, and no plans', () => {
    expect(ONBOARDING_STEPS).toEqual([
      'promise',
      'preferences',
      'support',
      'preview',
      'evening',
      'ready',
    ]);
    expect(ONBOARDING_STEPS.map((step) => STEP_LABELS[step])).toEqual([
      'Consent',
      'Interests',
      'Support',
      'Your Card',
      'Evening',
      'Start',
    ]);
    expect(ONBOARDING_STEPS).not.toContain('plus');
  });
});

describe('what the account remembers', () => {
  test('a new phone takes everything the account knows, so onboarding stays finished', () => {
    const merged = withAccountSetup(initialOnboardingData, user(finished));
    expect(merged).toEqual({
      ...initialOnboardingData,
      adultConfirmedAt: at,
      privacyConsent: finished.privacyConsent,
      safetyAcknowledgedAt: at,
      completedAt: at,
      interests: ['dating', 'work'],
      supportMode: 'decide',
    });
  });

  test('when the phone and the account disagree, the account wins', () => {
    const local = {
      ...initialOnboardingData,
      adultConfirmedAt: later,
      privacyConsent: { version: 'v3', acceptedAt: later },
      safetyAcknowledgedAt: later,
      interests: ['communication' as const],
      supportMode: 'listen' as const,
    };
    const merged = withAccountSetup(local, user(finished));
    expect(merged).toMatchObject({
      privacyConsent: finished.privacyConsent,
      completedAt: at,
      interests: ['dating', 'work'],
      supportMode: 'decide',
    });
    // The age outcome is kept from either.
    expect(merged.adultConfirmedAt).toBe(later);
  });

  test('an account that never saved anything leaves the phone as it is', () => {
    const local = { ...initialOnboardingData, completedAt: at, interests: ['work' as const] };
    expect(withAccountSetup(local, user(null))).toEqual({ ...local, adultConfirmedAt: at });
  });

  test('being under 18 is kept from either, so cleared storage doesn’t open the app again', () => {
    const blocked = { ...initialOnboardingData, ageBlockedAt: at };
    expect(withAccountSetup(blocked, user(finished)).ageBlockedAt).toBe(at);
    expect(withAccountSetup(initialOnboardingData, user(finished)).ageBlockedAt).toBeNull();
    const account = { ...user(null, null), ageBlockedAt: later };
    const merged = withAccountSetup(initialOnboardingData, account);
    expect(getAppStatus(merged, 'v2', true)).toBe('blocked');
  });

  test('anything out of shape in the record counts as not chosen', () => {
    expect(setupOf(undefined)).toBeNull();
    expect(setupOf({ adultConfirmedAt: at })).toBeNull();
    expect(
      setupOf({
        privacyConsent: { version: 'v2' },
        onboardingCompletedAt: 42,
        interests: ['dating', 'astrology', 'work', 'decisions', 'friendship'],
        supportMode: 'words',
      }),
    ).toEqual({
      privacyConsent: null,
      safetyAcknowledgedAt: null,
      completedAt: null,
      interests: ['dating', 'work', 'decisions'],
      supportMode: null,
    });
  });

  test('changes are stored under the record’s own names, at most three interests', () => {
    expect(
      storedChanges({
        completedAt: at,
        interests: ['dating', 'work', 'decisions', 'friendship'],
        supportMode: 'wording',
      }),
    ).toEqual({
      onboardingCompletedAt: at,
      interests: ['dating', 'work', 'decisions'],
      supportMode: 'wording',
    });
  });
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('onboarding’s choices, confirmed by the account', () => {
  function setUp(signedIn: AuthUser | null = user(null)) {
    useOnboardingStore.getState().reset();
    const saved: AccountRecordChanges[] = [];
    let failNext = 0;
    const account: AccountRecord = {
      save: jest.fn(async (changes: AccountRecordChanges) => {
        if (failNext > 0) {
          failNext -= 1;
          throw new Error('offline');
        }
        saved.push(changes);
      }),
      clearSetup: jest.fn(async () => {
        if (failNext > 0) {
          failNext -= 1;
          throw new Error('offline');
        }
      }),
    };
    const onboarding = createOnboarding({
      store: useOnboardingStore,
      account,
      user: () => signedIn,
      now: () => new Date(later),
    });
    return { onboarding, account, saved, fail: (times = 1) => (failNext = times) };
  }

  test('each choice reaches the account, then the phone', async () => {
    const { onboarding, saved } = setUp(user(null, null));
    expect(await onboarding.confirmAdult()).toBe(true);
    expect(await onboarding.accept('v2')).toBe(true);
    expect(
      await onboarding.chooseInterests(['dating', 'dating', 'work', 'decisions', 'friendship']),
    ).toBe(true);
    expect(await onboarding.chooseSupportMode('listen')).toBe(true);
    expect(await onboarding.finish({ startSession: true })).toBe(true);

    expect(useOnboardingStore.getState()).toMatchObject({
      adultConfirmedAt: later,
      privacyConsent: { version: 'v2', acceptedAt: later },
      interests: ['dating', 'work', 'decisions'],
      supportMode: 'listen',
      completedAt: later,
      openFirstSession: true,
    });
    expect(saved).toEqual([
      { adultConfirmedAt: later },
      { privacyConsent: { version: 'v2', acceptedAt: later }, safetyAcknowledgedAt: later },
      { interests: ['dating', 'work', 'decisions'] },
      { supportMode: 'listen' },
      {
        privacyConsent: { version: 'v2', acceptedAt: later },
        safetyAcknowledgedAt: later,
        completedAt: later,
        interests: ['dating', 'work', 'decisions'],
        supportMode: 'listen',
      },
    ]);
  });

  test('a write the account didn’t confirm changes nothing here, and trying again does', async () => {
    const { onboarding, saved, fail } = setUp();
    fail();
    expect(await onboarding.accept('v2')).toBe(false);
    expect(useOnboardingStore.getState().privacyConsent).toBeNull();
    expect(await onboarding.accept('v2')).toBe(true);
    expect(useOnboardingStore.getState().privacyConsent?.version).toBe('v2');

    useOnboardingStore.setState({ interests: ['work'] });
    fail();
    expect(await onboarding.chooseInterests(['dating'])).toBe(false);
    expect(useOnboardingStore.getState().interests).toEqual(['work']);

    fail();
    expect(await onboarding.finish()).toBe(false);
    expect(useOnboardingStore.getState().completedAt).toBeNull();
    expect(await onboarding.finish()).toBe(true);
    expect(useOnboardingStore.getState().completedAt).toBe(later);
    // Each try says the whole value, so a repeat is harmless.
    expect(saved.filter((changes) => 'completedAt' in changes)).toHaveLength(1);
  });

  test('quick changes go one at a time, in order, so the last one stays', async () => {
    const order: string[] = [];
    const account: AccountRecord = {
      save: jest.fn(async (changes: AccountRecordChanges) => {
        // The first write is slow; it must still land before the second starts.
        await new Promise((resolve) =>
          setTimeout(resolve, changes.supportMode === 'listen' ? 5 : 0),
        );
        order.push(String(changes.supportMode));
      }),
      clearSetup: jest.fn(async () => {}),
    };
    useOnboardingStore.getState().reset();
    const onboarding = createOnboarding({
      store: useOnboardingStore,
      account,
      user: () => user(null),
    });
    jest.useRealTimers();
    await Promise.all([
      onboarding.chooseSupportMode('listen'),
      onboarding.chooseSupportMode('decide'),
    ]);
    expect(order).toEqual(['listen', 'decide']);
    expect(useOnboardingStore.getState().supportMode).toBe('decide');
  });

  test('an age the account already has is never written again', async () => {
    const { onboarding, saved } = setUp(user(null, at));
    expect(await onboarding.confirmAdult()).toBe(true);
    expect(saved).toEqual([]);
  });

  test('under 18 closes the phone at once, then the account, once', async () => {
    const { onboarding, saved } = setUp(user(null, null));
    onboarding.blockAsUnderage();
    expect(useOnboardingStore.getState().ageBlockedAt).not.toBeNull();
    await flush();
    expect(saved).toEqual([{ ageBlockedAt: later }]);
  });

  test('an under-18 answer the account didn’t get is told again when the app opens', async () => {
    const { onboarding, saved, fail } = setUp(user(null, null));
    fail();
    onboarding.blockAsUnderage();
    await flush();
    expect(saved).toEqual([]);
    onboarding.adopt(user(null, null));
    await flush();
    expect(saved).toEqual([{ ageBlockedAt: later }]);
    expect(useOnboardingStore.getState().ageBlockedAt).not.toBeNull();
  });

  test('an account that’s 18 or older, or just made, is never marked under 18', async () => {
    const adult = setUp(user(null));
    adult.onboarding.blockAsUnderage();
    adult.onboarding.adopt(user(null));
    const fresh = setUp({ ...user(null, null), newAccount: true });
    fresh.onboarding.blockAsUnderage();
    await flush();
    expect([...adult.saved, ...fresh.saved]).toEqual([]);
  });

  test('an existing user whose age outcome never reached the account tells it on opening', async () => {
    const { onboarding, saved } = setUp(user(finished, null));
    useOnboardingStore.setState({ ...initialOnboardingData, adultConfirmedAt: at });
    onboarding.adopt(user(finished, null));
    await flush();
    expect(saved).toEqual([{ adultConfirmedAt: later }]);
    expect(useOnboardingStore.getState()).toMatchObject({ adultConfirmedAt: at, completedAt: at });
  });

  test('nothing is written before there’s an account', async () => {
    const { onboarding, account } = setUp(null);
    await onboarding.confirmAdult();
    await onboarding.chooseInterests(['work']);
    expect(await onboarding.forgetSetup()).toBe(true);
    expect(account.save).not.toHaveBeenCalled();
    expect(account.clearSetup).not.toHaveBeenCalled();
    expect(useOnboardingStore.getState().interests).toEqual(['work']);
  });

  test('withdrawing consent reaches the account, or nothing changes', async () => {
    const { onboarding, saved, fail } = setUp();
    await onboarding.accept('v2');
    fail();
    expect(await onboarding.withdraw()).toBe(false);
    expect(useOnboardingStore.getState().privacyConsent).not.toBeNull();
    expect(await onboarding.withdraw()).toBe(true);
    expect(useOnboardingStore.getState().privacyConsent).toBeNull();
    expect(saved.at(-1)).toEqual({ privacyConsent: null });
  });

  test('agreeing again to a new notice tells the account all of it', async () => {
    const { onboarding, saved } = setUp();
    useOnboardingStore.setState({ adultConfirmedAt: at, completedAt: at, interests: ['work'] });
    await onboarding.accept('v3');
    expect(saved).toEqual([
      {
        privacyConsent: { version: 'v3', acceptedAt: later },
        safetyAcknowledgedAt: later,
        completedAt: at,
        interests: ['work'],
        supportMode: null,
      },
    ]);
  });

  test('Settings saves both at once, and only valid choices', async () => {
    const { onboarding, saved, fail } = setUp();
    expect(
      await onboarding.savePreferences({
        interests: ['work', 'dating', 'decisions', 'friendship'],
        supportMode: 'wording',
      }),
    ).toBe(true);
    expect(saved.at(-1)).toEqual({
      interests: ['work', 'dating', 'decisions'],
      supportMode: 'wording',
    });
    fail();
    expect(await onboarding.savePreferences({ interests: [], supportMode: 'listen' })).toBe(false);
    expect(useOnboardingStore.getState()).toMatchObject({
      interests: ['work', 'dating', 'decisions'],
      supportMode: 'wording',
    });
    expect(
      await onboarding.savePreferences({ interests: [], supportMode: 'therapy' as SupportMode }),
    ).toBe(false);
  });

  test('signing in takes what the account remembers, and teaches it what this phone finished', async () => {
    const { onboarding, saved } = setUp();
    onboarding.adopt(user(finished));
    expect(useOnboardingStore.getState()).toMatchObject({ completedAt: at, supportMode: 'decide' });
    expect(saved).toEqual([]);

    useOnboardingStore.setState({
      ...initialOnboardingData,
      adultConfirmedAt: at,
      completedAt: at,
    });
    onboarding.adopt(user(null));
    await Promise.resolve();
    await Promise.resolve();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ completedAt: at });
  });

  test('forgetting the setup says whether the account confirmed it', async () => {
    const { onboarding, fail } = setUp();
    fail();
    expect(await onboarding.forgetSetup()).toBe(false);
    expect(await onboarding.forgetSetup()).toBe(true);
  });
});

describe('support modes', () => {
  test('exactly four, with understand as the default, and nothing else accepted', () => {
    expect(SUPPORT_MODES).toEqual(['listen', 'understand', 'decide', 'wording']);
    expect(DEFAULT_SUPPORT_MODE).toBe('understand');
    expect(supportModeOf('words')).toBeNull();
    expect(supportModeOf(undefined)).toBeNull();
    for (const mode of SUPPORT_MODES) {
      expect(supportModeOf(mode)).toBe(mode);
    }
  });

  test('word the guide’s first question, and nothing picked keeps the usual one', () => {
    expect(openerFor(null)).toBe(OPENER);
    expect(openerFor('listen').text).toMatch(/^What’s been weighing on you\?/);
    expect(openerFor('understand').text).toMatch(/^What happened, and what part of it/);
    expect(openerFor('decide').text).toMatch(/^What are you trying to figure out\?/);
    expect(openerFor('wording').spoken).toBe(`Hi. ${OPENING_QUESTIONS.wording} Take your time.`);
    expect(freshOpener(19, 'decide').text).toMatch(
      /^Good evening\. What are you trying to figure out\?/,
    );
  });

  /** A guide whose AI records what it was sent. */
  function guideWith(preference: { supportMode: SupportMode | null }) {
    const sent: { action: string; supportMode: SupportMode }[] = [];
    const engine = {
      kind: 'demo',
      converse: jest.fn(async ({ supportMode }) => {
        sent.push({ action: 'converse', supportMode });
        return { reply: 'It sounds like that’s weighing on you.', offerCard: false };
      }),
      clarify: jest.fn(async ({ supportMode }) => {
        sent.push({ action: 'clarify', supportMode });
        return {
          title: 'Waiting on a reply',
          summary: 'I sent a message.',
          topic: 'friendship',
          feelings: [],
          needs: [],
          facts: ['I sent a message.'],
          assumptions: [],
          unknowns: [],
          perspectives: [],
          honestQuestion: 'What do you know?',
          concern: null,
          reflection: '',
        };
      }),
      understand: jest.fn(async ({ supportMode }) => {
        sent.push({ action: 'understand', supportMode });
        return {
          agrees: true,
          feelings: null,
          needs: null,
          add: null,
          perspective: null,
          nextStep: null,
        };
      }),
      followUps: jest.fn(),
      draft: jest.fn(),
    } as unknown as ReflectionEngine;
    const session = createSessionStore();
    const guide = createGuide({
      session,
      engine,
      plans: { getState: () => ({ recordSession: jest.fn() }) },
      cards: { getState: () => ({ add: jest.fn() }) },
      calls: { getState: () => ({ update: jest.fn() }) },
      preferences: { getState: () => preference },
    });
    return { guide, session, sent };
  }

  test.each(SUPPORT_MODES)(
    '%s goes with the first request and every one after, the card included',
    async (mode) => {
      const { guide, sent } = guideWith({ supportMode: mode });
      guide.openConversation();
      await guide.reply('My friend hasn’t replied since Tuesday.');
      await guide.reply('I keep checking my phone.');
      await guide.reply('Maybe she’s busy.');
      await guide.makeCard();
      expect(sent.map((request) => request.action)).toEqual([
        'converse',
        'converse',
        'converse',
        'clarify',
        'understand',
      ]);
      expect(sent.every((request) => request.supportMode === mode)).toBe(true);
    },
  );

  test('a session keeps its own copy when the preference changes, and the next one takes the new one', async () => {
    const preference: { supportMode: SupportMode | null } = { supportMode: 'listen' };
    const { guide, session, sent } = guideWith(preference);
    guide.openConversation();
    await guide.reply('Something happened at work.');
    preference.supportMode = 'decide';
    await guide.reply('I don’t know what to do.');
    expect(sent.map((request) => request.supportMode)).toEqual(['listen', 'listen']);

    // A new session takes the preference as it is now.
    session.getState().reset();
    guide.openConversation();
    await guide.reply('A new thing.');
    expect(sent.at(-1)?.supportMode).toBe('decide');
  });

  test('nothing picked, or something that isn’t a mode, means understand', async () => {
    const { guide, sent } = guideWith({ supportMode: 'therapist' as SupportMode });
    guide.openConversation();
    await guide.reply('Something happened.');
    expect(sent[0].supportMode).toBe('understand');

    const none = guideWith({ supportMode: null });
    none.guide.openConversation();
    await none.guide.reply('Something happened.');
    expect(none.sent[0].supportMode).toBe('understand');
  });

  test('a session from before support modes takes the current preference once, and keeps it', async () => {
    const preference: { supportMode: SupportMode | null } = { supportMode: 'wording' };
    const { guide, session, sent } = guideWith(preference);
    guide.openConversation();
    const legacy = snapshotOf(session.getState());
    delete legacy.supportMode;
    session.getState().restore(legacy);
    expect(session.getState().supportMode).toBeNull();

    await guide.reply('Picking this up again.');
    expect(session.getState().supportMode).toBe('wording');
    preference.supportMode = 'listen';
    await guide.reply('And more.');
    expect(sent.map((request) => request.supportMode)).toEqual(['wording', 'wording']);
  });

  test('a resumed session, as from a call, keeps the copy it was saved with', async () => {
    const preference: { supportMode: SupportMode | null } = { supportMode: 'decide' };
    const { guide, session, sent } = guideWith(preference);
    guide.openConversation();
    const kept = snapshotOf(session.getState());
    expect(kept.supportMode).toBe('decide');
    preference.supportMode = 'listen';
    session.getState().restore(kept);
    await guide.reply('Back to it.');
    expect(sent[0].supportMode).toBe('decide');
  });

  test('crisis words come first, whatever the preference: no AI at all', async () => {
    for (const mode of SUPPORT_MODES) {
      const { guide, session, sent } = guideWith({ supportMode: mode });
      guide.openConversation();
      await guide.reply('I want to end it all');
      expect(sent).toEqual([]);
      expect(session.getState().stage).toBe('support');
    }
  });
});

describe('the example card', () => {
  test('follows the first interest picked, then what helps most, then the general one', () => {
    expect(previewCardFor(['work', 'dating'], 'listen')).toBe(PREVIEW_CARDS.work);
    expect(previewCardFor(['dating', 'work'], null)).toBe(PREVIEW_CARDS.dating);
    expect(previewCardFor([], 'wording')).toBe(PREVIEW_CARDS.communication);
    expect(previewCardFor([], 'decide')).toBe(PREVIEW_CARDS.decisions);
    expect(previewCardFor([], 'listen')).toBe(PREVIEW_CARDS.overthinking);
    expect(previewCardFor([], null)).toBe(GENERAL_PREVIEW);
    expect(GENERAL_PREVIEW.title).toBe('When a friend stops making plans');
    // Never at random: the same choices always give the same card.
    expect(previewCardFor(['decisions'], 'listen')).toBe(previewCardFor(['decisions'], 'listen'));
  });

  test('every example keeps to the card’s rules: no labels, a fact, a guess and a next step', () => {
    const labels = /toxic|narcissis|gaslight|red flag|avoidant|manipulat|overreact/i;
    for (const card of Object.values(PREVIEW_CARDS)) {
      expect(JSON.stringify(card)).not.toMatch(labels);
      expect(card.known.length).toBeGreaterThan(0);
      expect(card.assumed.length).toBeGreaterThan(0);
      expect(card.nextStep?.note).toBeTruthy();
      expect(card.concern).toBeNull();
    }
  });
});

describe('plans and billing', () => {
  test('purchases are off, by the one switch', () => {
    expect(ENABLE_PLUS_PURCHASES).toBe(false);
  });

  test('with purchases off, nothing reaches the billing provider', async () => {
    const billing: Billing = {
      available: true,
      entitlement: jest.fn(() => 'plus' as const),
      watch: jest.fn(() => () => {}),
      refresh: jest.fn(async () => {}),
      purchase: jest.fn(async () => ({ ok: true as const })),
    };
    const off = createPlusPurchase({ billing, enabled: false });
    await expect(off.purchase('plus-yearly')).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect(off.entitlement()).toBe('free');
    off.watch(() => {})();
    expect(billing.purchase).not.toHaveBeenCalled();
    expect(billing.entitlement).not.toHaveBeenCalled();
    expect(billing.watch).not.toHaveBeenCalled();

    // Turned on, the same service goes to the store.
    const on = createPlusPurchase({ billing, enabled: true });
    await expect(on.purchase('plus-monthly')).resolves.toEqual({ ok: true });
    expect(billing.purchase).toHaveBeenCalledWith('plus-monthly');
  });

  test('prices and the yearly saving are worked out from the real prices', () => {
    expect(PLANS.map((plan) => plan.price)).toEqual(['$5.99', '$39.99']);
    expect(yearlyPerMonth()).toBe(3.33);
    // $39.99 against 12 × $5.99 = $71.88.
    expect(yearlySaving()).toBe(44);
  });

  test('with no store connected, buying grants nothing and charges nothing', async () => {
    expect(noBilling.available).toBe(false);
    await expect(noBilling.purchase('plus-yearly')).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect(noBilling.entitlement()).toBe('free');
  });
});
