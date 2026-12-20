import { MAX_FOLLOW_UPS, type ReflectionEngine } from '@/application/ports/reflection-engine';
import type { PlansState, Port, SessionState } from '@/application/ports/state';
import { withSafety } from '@/domain/safety/detect';
import { answersOf } from '@/domain/session/session';

export type LayOutDeps = {
  session: Port<SessionState>;
  engine: ReflectionEngine;
  plans: Port<Pick<PlansState, 'recordSession'>>;
};

/** Asks the AI for follow-up questions, once per wording of the situation. */
export async function loadFollowUps({
  session,
  engine,
}: Pick<LayOutDeps, 'session' | 'engine'>): Promise<number> {
  const state = session.getState();
  if (state.followUps === null) {
    const { questions } = await engine.followUps({ text: state.text.trim() });
    session.getState().setFollowUps(questions.slice(0, MAX_FOLLOW_UPS));
  }
  return session.getState().followUps?.length ?? 0;
}

/**
 * Asks the AI to lay the situation out, once. The phone's own safety check has the last word,
 * and the session counts toward the month's free ones the first time it's laid out.
 */
export async function clarifySession({ session, engine, plans }: LayOutDeps): Promise<void> {
  const state = session.getState();
  if (state.clarity) {
    return;
  }
  const answers = answersOf(state);
  const clarity = await engine.clarify({ text: state.text.trim(), answers });
  const words = [state.text, ...answers.map((pair) => pair.answer)].join('\n');
  session.getState().setClarity(withSafety(clarity, words));
  if (!session.getState().counted) {
    plans.getState().recordSession();
    session.getState().markCounted();
  }
}
