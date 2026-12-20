import type { Reflection } from '@/domain/cards/types';
import { answersOf, type SessionData } from '@/domain/session/session';

/** Turns a finished session into the card that gets saved, with the words it came from. */
export function buildReflection(session: SessionData, now = new Date()): Reflection | null {
  const { clarity } = session;
  if (!clarity) {
    return null;
  }
  return {
    id: `r${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    savedAt: now.toISOString(),
    topic: clarity.topic,
    title: clarity.title,
    summary: clarity.summary,
    feelings: session.feelings,
    needs: session.needs,
    lines: session.lines,
    unknowns: clarity.unknowns,
    // The one the person picked goes first; it's the one their card shows.
    perspectives: [
      ...clarity.perspectives.slice(session.perspectiveIndex, session.perspectiveIndex + 1),
      ...clarity.perspectives.filter((_, index) => index !== session.perspectiveIndex),
    ],
    honestQuestion: clarity.honestQuestion,
    concern: clarity.concern,
    nextStep: session.nextStep,
    words: { text: session.text.trim(), answers: answersOf(session) },
    conversation: session.messages.map(({ from, text }) => ({ from, text })),
    reminder: null,
    revisits: [],
    resolved: false,
  };
}
