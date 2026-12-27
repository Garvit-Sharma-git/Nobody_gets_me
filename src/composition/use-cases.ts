import { createCall } from '@/application/calls/call-controller';
import { FREE_CALL_SECONDS } from '@/domain/plans/plans';
import { createOpenCallInChat } from '@/application/calls/open-call-in-chat';
import { createSavedCards } from '@/application/cards/saved-cards';
import { createDictation } from '@/application/dictation/dictation';
import { createGuide } from '@/application/guide/guide';
import { createOnboarding } from '@/application/onboarding/onboarding';
import { createDeleteEverything } from '@/application/privacy/delete-everything';
import { createEveningCall } from '@/application/reminders/evening-call';
import { accountRecord, auth } from '@/composition/account';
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
  if (ageBlockedAt) {
    useOnboardingStore.setState({ ageBlockedAt });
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
  clearThisPhone();
  return true;
}
