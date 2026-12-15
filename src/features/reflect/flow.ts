import { reflectionEngine } from '@/features/reflect/engine';
import { MAX_FOLLOW_UPS } from '@/features/reflect/engine/types';
import { withSafety } from '@/features/reflect/safety';
import { answersOf, useSessionStore } from '@/features/reflect/session-store';
import { STARTERS, type Interest } from '@/features/reflect/taxonomy';
import { usePlansStore } from '@/features/plans/store';

/** The steps of a Clarity Session, for the progress bar. Perspectives drop out when there are none. */
export type SessionStep = 'share' | 'feelings' | 'sort' | 'perspectives' | 'next-step' | 'card';

export function sessionSteps(hasPerspectives: boolean): SessionStep[] {
  return hasPerspectives
    ? ['share', 'feelings', 'sort', 'perspectives', 'next-step', 'card']
    : ['share', 'feelings', 'sort', 'next-step', 'card'];
}

/** Asks the AI for follow-up questions, once per wording of the situation. */
export async function loadFollowUps(): Promise<number> {
  const state = useSessionStore.getState();
  if (state.followUps === null) {
    const { questions } = await reflectionEngine.followUps({ text: state.text.trim() });
    useSessionStore.getState().setFollowUps(questions.slice(0, MAX_FOLLOW_UPS));
  }
  return useSessionStore.getState().followUps?.length ?? 0;
}

/**
 * Asks the AI to lay the situation out, once. The phone's own safety check has the last word,
 * and the session counts toward the month's free ones the first time it's laid out.
 */
export async function clarifySession(): Promise<void> {
  const state = useSessionStore.getState();
  if (state.clarity) {
    return;
  }
  const answers = answersOf(state);
  const clarity = await reflectionEngine.clarify({ text: state.text.trim(), answers });
  const words = [state.text, ...answers.map((pair) => pair.answer)].join('\n');
  useSessionStore.getState().setClarity(withSafety(clarity, words));
  if (!useSessionStore.getState().counted) {
    usePlansStore.getState().recordSession();
    useSessionStore.getState().markCounted();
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
