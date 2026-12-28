import { createCall } from '@/application/calls/call-controller';
import { FREE_CALL_SECONDS } from '@/domain/plans/plans';
import { createOpenCallInChat } from '@/application/calls/open-call-in-chat';
import { createSavedCards } from '@/application/cards/saved-cards';
import { createDictation } from '@/application/dictation/dictation';
import { createGuide } from '@/application/guide/guide';
import { createOnboarding } from '@/application/onboarding/onboarding';
import { createPlusRequest } from '@/application/plans/plus-request';
import { createPreferenceSync } from '@/application/preferences/preference-sync';
import { createDeleteEverything } from '@/application/privacy/delete-everything';
import { createExportData } from '@/application/privacy/export-data';
import { createEveningCall } from '@/application/reminders/evening-call';
import { createHistorySync } from '@/application/sync/history-sync';
import { accountRecord, auth, heldElsewhere, historyRemote } from '@/composition/account';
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
import { fileHandover } from '@/infrastructure/files/file-handover';
import { clearing, eraseSaved } from '@/infrastructure/storage/erase';
import { secureStorage } from '@/infrastructure/storage/secure-json-storage';
import { historyKeys } from '@/infrastructure/sync/history-keys';
import { historyLedger } from '@/infrastructure/sync/history-ledger';

type Persisted = {
  persist: { hasHydrated: () => boolean; onFinishHydration: (listener: () => void) => () => void };
};

/**
 * Resolves once a saved store has been read from the phone, however long that takes. History
 * sync waits on this, never on a timeout: an unread phone would look like one where everything
 * was deleted, and the account's copy would be deleted with it.
 */
function fullyRead(store: Persisted): Promise<void> {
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
  const { persist } = usePlusRequestStore;
  if (!persist.hasHydrated()) {
    await new Promise<void>((resolve) => {
      const stop = persist.onFinishHydration(() => {
        stop();
        resolve();
      });
    });
  }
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
      // Every account is on the free trial while Plus can't be bought (docs/plans.md); once it
      // can, a Plus account's calls get no limit here.
      limitSeconds: FREE_CALL_SECONDS,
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

/** Clearing this phone that's still going, so history sync never brings anything in during it. */
let erasing: Promise<unknown> = Promise.resolve();

/** Saved chats and calls on every device the person logs in on, end to end encrypted. */
export const historySync = createHistorySync({
  remote: historyRemote,
  keys: historyKeys,
  ledger: historyLedger,
  cards: useReflectionsStore,
  calls: useCallsStore,
  scheduler: reminderScheduler,
  // Never before both are read, or while this phone is still being cleared: an empty phone would
  // look like one where everything was deleted.
  loaded: () =>
    Promise.all([erasing, fullyRead(useReflectionsStore), fullyRead(useCallsStore)]).then(() => {}),
  // A read of each runs after its writes (`in-order.ts`), so this waits until they've landed.
  stored: () =>
    Promise.all(['ngm.reflections', 'ngm.calls'].map((name) => secureStorage.getItem(name))).then(
      () => {},
    ),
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
 *
 * What's on screen is cleared at once. Then the saved entries themselves are removed, and true
 * means each was checked to be gone. If not, or if the app closes first, `finishClearing` carries
 * on the next time it opens.
 */
export function clearThisPhone(): Promise<boolean> {
  const work = clearNow();
  erasing = Promise.all([erasing, work.catch(() => false)]);
  return work;
}

async function clearNow(): Promise<boolean> {
  const started = clearing.start();
  fileHandover.clear();
  const { ageBlockedAt } = useOnboardingStore.getState();
  clearEverything();
  usePlusRequestStore.getState().clear();
  if (ageBlockedAt) {
    useOnboardingStore.setState({ ageBlockedAt });
  }
  await started;
  const erased = await eraseSaved();
  if (erased) {
    await clearing.done();
  }
  return erased;
}

const sealedStores = [useReflectionsStore, useCallsStore, useFeedbackStore];

/** How long to wait for a store that can't be read, such as while the keystore is unavailable. */
const READ_WITHIN_MS = 3000;

const hydrated = (store: (typeof sealedStores)[number]) =>
  new Promise<void>((resolve) => {
    if (store.persist.hasHydrated()) {
      resolve();
      return;
    }
    const finish = () => {
      stop();
      clearTimeout(timer);
      resolve();
    };
    const stop = store.persist.onFinishHydration(finish);
    const timer = setTimeout(finish, READ_WITHIN_MS);
  });

/** "Download my data", in Settings: everything kept about the person, in a file they keep. */
export const exportData = createExportData({
  cards: useReflectionsStore,
  calls: useCallsStore,
  feedback: useFeedbackStore,
  plans: usePlansStore,
  preferences: usePreferencesStore,
  onboarding: useOnboardingStore,
  readable: async () => {
    await Promise.all(sealedStores.map(hydrated));
    return sealedStores.every((store) => store.persist.hasHydrated());
  },
  elsewhere: heldElsewhere,
  files: fileHandover,
});

/** As the app opens: a file made for them that was still here when the app last closed. */
export const clearExportedFiles = () => fileHandover.clear();

/**
 * As the app opens: finishes clearing this phone if that was started and never confirmed. Does
 * nothing otherwise, so nobody's saved chats are ever touched by simply opening the app.
 */
export function finishClearing(): Promise<void> {
  const work = finishNow();
  erasing = Promise.all([erasing, work.catch(() => {})]);
  return work;
}

async function finishNow(): Promise<void> {
  if (!(await clearing.wasStarted())) {
    return;
  }
  // Reading the old entries finishes first, so it can't bring them back.
  await Promise.all(sealedStores.map(hydrated));
  savedCards.removeAll();
  useCallsStore.getState().clear();
  useFeedbackStore.getState().clear();
  if (await eraseSaved()) {
    await clearing.done();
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
  await clearThisPhone();
  return true;
}
