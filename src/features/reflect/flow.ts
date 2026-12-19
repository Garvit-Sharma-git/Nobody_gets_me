import { reflectionEngine } from '@/features/reflect/engine';
import { MAX_FOLLOW_UPS } from '@/features/reflect/engine/types';
import { withSafety } from '@/features/reflect/safety';
import { answersOf, type SessionStore, useSessionStore } from '@/features/reflect/session-store';
import { STARTERS, type Interest } from '@/features/reflect/taxonomy';
import { usePlansStore } from '@/features/plans/store';

/** Asks the AI for follow-up questions, once per wording of the situation. */
export async function loadFollowUps(store: SessionStore = useSessionStore): Promise<number> {
  const state = store.getState();
  if (state.followUps === null) {
    const { questions } = await reflectionEngine.followUps({ text: state.text.trim() });
    store.getState().setFollowUps(questions.slice(0, MAX_FOLLOW_UPS));
  }
  return store.getState().followUps?.length ?? 0;
}

/**
 * Asks the AI to lay the situation out, once. The phone's own safety check has the last word,
 * and the session counts toward the month's free ones the first time it's laid out.
 */
export async function clarifySession(store: SessionStore = useSessionStore): Promise<void> {
  const state = store.getState();
  if (state.clarity) {
    return;
  }
  const answers = answersOf(state);
  const clarity = await reflectionEngine.clarify({ text: state.text.trim(), answers });
  const words = [state.text, ...answers.map((pair) => pair.answer)].join('\n');
  store.getState().setClarity(withSafety(clarity, words));
  if (!store.getState().counted) {
    usePlansStore.getState().recordSession();
    store.getState().markCounted();
  }
}

/** Up to three starter prompts, the ones closest to what the person said they'd like help with. */
export function startersFor(interests: Interest[]): number[] {
  const score = (index: number) =>
    STARTERS[index].interests.some((interest) => interests.includes(interest)) ? 0 : 1;
  return STARTERS.map((_, index) => index)
    .sort((a, b) => score(a) - score(b) || a - b)
    .slice(0, 3);
}
