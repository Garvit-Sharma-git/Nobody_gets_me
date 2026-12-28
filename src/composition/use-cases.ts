import { createCall } from '@/application/calls/call-controller';
import { createOpenCallInChat } from '@/application/calls/open-call-in-chat';
import { createSavedCards } from '@/application/cards/saved-cards';
import { createDictation } from '@/application/dictation/dictation';
import { createGuide } from '@/application/guide/guide';
import { createOnboarding } from '@/application/onboarding/onboarding';
import { createPlusRequest } from '@/application/plans/plus-request';
import { createPreferenceSync } from '@/application/preferences/preference-sync';
import { createDeleteEverything } from '@/application/privacy/delete-everything';
import { createEveningCall } from '@/application/reminders/evening-call';
import { createHistorySync } from '@/application/sync/history-sync';
import { accountRecord, auth, historyRemote } from '@/composition/account';
import { reflectionEngine } from '@/composition/backend';
import { speechListener, speechVoice } from '@/composition/device';
import {
  callSessionStore,
  useCallsStore,
  useFeedbackStore,
  useLockStore,
  useOnboardingStore,
  usePlansStore,
  usePlusRequestStore,
  usePreferencesStore,
  useReflectionsStore,
  useSessionStore,
} from '@/composition/stores';
import type { CallOpening, CallVoice } from '@/domain/calls/types';
import { reminderScheduler } from '@/infrastructure/device/reminders';
import { historyKeys } from '@/infrastructure/sync/history-keys';
import { historyLedger } from '@/infrastructure/sync/history-ledger';

type Persisted = {
  persist: { hasHydrated: () => boolean; onFinishHydration: (listener: () => void) => () => void };
};

/** Resolves once a saved store has been read from the phone. */
function hydrated(store: Persisted): Promise<void> {
  return new Promise((resolve) => {
    if (store.persist.hasHydrated()) {
      resolve();
      return;
    }
    const stop = store.persist.onFinishHydration(() => {
      stop();
      resolve();
    });
  });
}

const guideDeps = {
  engine: reflectionEngine,
  cards: useReflectionsStore,
  calls: useCallsStore,
  plans: usePlansStore,
  preferences: useOnboardingStore,
};

/** Onboarding's choices, on this phone and with the account. */
export const onboarding = createOnboarding({
  store: useOnboardingStore,
  account: accountRecord,
  user: auth.user,
});

/** Asking for Plus from the website, kept with the account once there is one. */
export const plusRequest = createPlusRequest({
  store: usePlusRequestStore,
  account: accountRecord,
  user: auth.user,
});

/**
 * The website's Request: noted on this phone once its saved copy has been read (so reading it
 * can't undo the request), then sent to the account in the background.
 */
export async function requestPlus(): Promise<void> {
  await hydrated(usePlusRequestStore);
  void plusRequest.ask();
}

/** The chat's guide. */
export const chatGuide = createGuide({ ...guideDeps, session: useSessionStore });

/** A call's guide, which talks its own conversation through. */
const callGuide = createGuide({ ...guideDeps, session: callSessionStore });

export const openCallInChat = createOpenCallInChat({ chat: useSessionStore, guide: chatGuide });

export const newCall = (voice: CallVoice, opening: CallOpening = 'usual') =>
  createCall(
    {
      guide: callGuide,
      conversation: callSessionStore,
      calls: useCallsStore,
      listener: speechListener,
      voiceOut: speechVoice,
    },
    voice,
    opening,
  );

export const newDictation = (onListening: (listening: boolean) => void) =>
  createDictation(speechListener, onListening);

export const savedCards = createSavedCards({
  cards: useReflectionsStore,
  scheduler: reminderScheduler,
});

/** Saved chats and calls on every device the person logs in on, end to end encrypted. */
export const historySync = createHistorySync({
  remote: historyRemote,
  keys: historyKeys,
  ledger: historyLedger,
  cards: useReflectionsStore,
  calls: useCallsStore,
  scheduler: reminderScheduler,
  // Never before both are read: an empty phone would look like one where everything was deleted.
  loaded: () =>
    Promise.all([hydrated(useReflectionsStore), hydrated(useCallsStore)]).then(() => {}),
});

/** The settings that follow the account to every device. */
export const preferenceSync = createPreferenceSync({
  store: usePreferencesStore,
  account: accountRecord,
  user: auth.user,
});

/** The evening call, turned on and off from onboarding and Settings. */
export const eveningCall = createEveningCall({
  scheduler: reminderScheduler,
  preferences: usePreferencesStore,
});

const everythingOnThisPhone = {
  savedCards,
  calls: useCallsStore,
  feedback: useFeedbackStore,
  plans: usePlansStore,
  preferences: usePreferencesStore,
  lock: useLockStore,
  chat: useSessionStore,
  call: callSessionStore,
  onboarding: useOnboardingStore,
  cancelEveningCall: reminderScheduler.cancelEveningCall,
};

const clearEverything = createDeleteEverything(everythingOnThisPhone);

/**
 * Logging out, or after deleting the account: this phone only. Being under 18 stays, so logging
 * out, or deleting an account, never opens the app to someone it turned away.
 */
export function clearThisPhone(): void {
  const { ageBlockedAt } = useOnboardingStore.getState();
  clearEverything();
  usePlusRequestStore.getState().clear();
  if (ageBlockedAt) {
    useOnboardingStore.setState({ ageBlockedAt });
  }
}

/**
 * "Delete everything" and "Delete my data": the history the account keeps, then how it set the
 * app up, then this phone. The account has to confirm first; if it can't be reached, nothing is
 * deleted from this phone, and the caller says so (false). The account itself stays; Settings →
 * Delete my account removes that.
 */
export async function deleteEverything(): Promise<boolean> {
  if (auth.user()) {
    try {
      await historySync.wipe();
    } catch {
      return false;
    }
  }
  if (!(await onboarding.forgetSetup())) {
    return false;
  }
  preferenceSync.cleared();
  clearThisPhone();
  return true;
}
