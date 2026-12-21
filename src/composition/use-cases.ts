import { createCall } from '@/application/calls/call-controller';
import { createOpenCallInChat } from '@/application/calls/open-call-in-chat';
import { createSavedCards } from '@/application/cards/saved-cards';
import { createDictation } from '@/application/dictation/dictation';
import { createGuide } from '@/application/guide/guide';
import { createDeleteEverything } from '@/application/privacy/delete-everything';
import { createEveningCall } from '@/application/reminders/evening-call';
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
};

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

export const deleteEverything = createDeleteEverything({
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
});
