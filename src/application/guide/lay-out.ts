import { MAX_FOLLOW_UPS, type ReflectionEngine } from '@/application/ports/reflection-engine';
import type { PlansState, Port, SessionState } from '@/application/ports/state';
import { DEFAULT_SUPPORT_MODE, supportModeOf } from '@/domain/onboarding/types';
import { withSafety } from '@/domain/safety/detect';
import { answersOf, conversationAnswers } from '@/domain/session/session';

export type LayOutDeps = {
  session: Port<SessionState>;
  engine: ReflectionEngine;
  plans: Port<Pick<PlansState, 'recordSession'> & Partial<Pick<PlansState, 'markLimitReached'>>>;
};

/** The person left this conversation, such as with "New chat", before the AI answered. */
export class MovedOn extends Error {}

/** Waits for the AI, and drops its answer if the conversation it was for is gone. */
export async function answerFor<T>(
  session: Port<SessionState>,
  task: () => Promise<T>,
): Promise<T> {
  const { conversation } = session.getState();
  const gone = () => session.getState().conversation !== conversation;
  try {
    const answer = await task();
    if (gone()) {
      throw new MovedOn();
    }
    return answer;
  } catch (error) {
    throw gone() ? new MovedOn() : error;
  }
}

/** Asks the AI for follow-up questions, once per wording of the situation. */
export async function loadFollowUps({
  session,
  engine,
}: Pick<LayOutDeps, 'session' | 'engine'>): Promise<number> {
  const state = session.getState();
  if (state.followUps === null) {
    const { questions } = await answerFor(session, () =>
      engine.followUps({ text: state.text.trim(), sessionId: state.sessionKey ?? undefined }),
    );
    session.getState().setFollowUps(questions.slice(0, MAX_FOLLOW_UPS));
  }
  return session.getState().followUps?.length ?? 0;
}

/**
 * Asks the AI to lay the situation out, once: from the whole conversation when it was talked
 * through, or from the follow-up answers in a session from the earlier guide. The phone's own
 * safety check has the last word, and a session not counted yet counts toward the free ones.
 */
export async function clarifySession({ session, engine, plans }: LayOutDeps): Promise<void> {
  const state = session.getState();
  if (state.clarity) {
    return;
  }
  const answers = state.stage === 'talk' ? conversationAnswers(state) : answersOf(state);
  const clarity = await answerFor(session, () =>
    engine.clarify({
      text: state.text.trim(),
      answers,
      supportMode: supportModeOf(state.supportMode) ?? DEFAULT_SUPPORT_MODE,
      sessionId: state.sessionKey ?? undefined,
    }),
  );
  const words = [state.text, ...answers.map((pair) => pair.answer)].join('\n');
  session.getState().setClarity(withSafety(clarity, words));
  if (!session.getState().counted) {
    plans.getState().recordSession();
    session.getState().markCounted();
  }
}
