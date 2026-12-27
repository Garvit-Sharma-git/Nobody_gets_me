import { createCall } from '@/application/calls/call-controller';
import { createOpenCallInChat } from '@/application/calls/open-call-in-chat';
import { createSavedCards } from '@/application/cards/saved-cards';
import { createDictation } from '@/application/dictation/dictation';
import { createGuide } from '@/application/guide/guide';
import { createOnboarding } from '@/application/onboarding/onboarding';
import { createDeleteEverything } from '@/application/privacy/delete-everything';
import { createExportData } from '@/application/privacy/export-data';
import { createEveningCall } from '@/application/reminders/evening-call';
import { accountRecord, auth, heldElsewhere } from '@/composition/account';
import { reflectionEngine } from '@/composition/backend';
import { speechListener, speechVoice } from '@/composition/device';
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
import type { CallOpening, CallVoice } from '@/domain/calls/types';
import { reminderScheduler } from '@/infrastructure/device/reminders';
import { fileHandover } from '@/infrastructure/files/file-handover';
import { clearing, eraseSaved } from '@/infrastructure/storage/erase';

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
export async function clearThisPhone(): Promise<boolean> {
  const started = clearing.start();
  fileHandover.clear();
  const { ageBlockedAt } = useOnboardingStore.getState();
  clearEverything();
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
export async function finishClearing(): Promise<void> {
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
 * "Delete everything" and "Delete my data": how the account set the app up, then this phone. The
 * account has to confirm first; if it can't be reached, nothing is deleted, and the caller says so
 * (false), so nothing is left half done. The account itself stays; Settings → Delete my account
 * removes that.
 */
export async function deleteEverything(): Promise<boolean> {
  if (!(await onboarding.forgetSetup())) {
    return false;
  }
  await clearThisPhone();
  return true;
}
