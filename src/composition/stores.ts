import { createSessionStore } from '@/infrastructure/stores/session-store';

/** The app's state, as the screens and use cases share it. */
export { useCallsStore } from '@/infrastructure/stores/calls-store';
export { useFeedbackStore } from '@/infrastructure/stores/feedback-store';
export { useLockStore } from '@/infrastructure/stores/lock-store';
export { useOnboardingStore } from '@/infrastructure/stores/onboarding-store';
export { usePlansStore } from '@/infrastructure/stores/plans-store';
export { usePlusRequestStore } from '@/infrastructure/stores/plus-request-store';
export { usePreferencesStore } from '@/infrastructure/stores/preferences-store';
export { useReflectionsStore } from '@/infrastructure/stores/reflections-store';

/** The chat's conversation. */
export const useSessionStore = createSessionStore();

/** A call's conversation, kept apart so a call never disturbs a chat in progress. */
export const callSessionStore = createSessionStore();
