import type { Reflection } from '@/domain/cards/types';
import { FEELINGS, NEEDS, NEXT_STEPS } from '@/domain/clarity/taxonomy';
import type { FeelingId, NeedId, NextStep } from '@/domain/clarity/types';
import type { SessionData } from '@/domain/session/session';

/** Everything a Clarity Card shows, wherever it came from. */
export type CardData = {
  title: string;
  date: string;
  summary: string;
  feelings: FeelingId[];
  needs: NeedId[];
  known: string[];
  assumed: string[];
  perspective: string | null;
  nextStep: NextStep | null;
  concern: 'abuse' | null;
};

/** The card stays readable in under a minute, so each list shows only its first few lines. */
export const CARD_LINES = 3;

export function cardFromReflection(reflection: Reflection): CardData {
  return {
    title: reflection.title,
    date: reflection.savedAt,
    summary: reflection.summary,
    feelings: reflection.feelings,
    needs: reflection.needs,
    known: reflection.lines.filter((line) => line.side === 'known').map((line) => line.text),
    assumed: reflection.lines.filter((line) => line.side === 'assumed').map((line) => line.text),
    perspective: reflection.perspectives[0] ?? null,
    nextStep: reflection.nextStep,
    concern: reflection.concern,
  };
}

export function cardFromSession(session: SessionData, now = new Date()): CardData | null {
  const { clarity } = session;
  if (!clarity) {
    return null;
  }
  return {
    title: clarity.title,
    date: now.toISOString(),
    summary: clarity.summary,
    feelings: session.feelings,
    needs: session.needs,
    known: session.lines.filter((line) => line.side === 'known').map((line) => line.text),
    assumed: session.lines.filter((line) => line.side === 'assumed').map((line) => line.text),
    perspective: clarity.perspectives[session.perspectiveIndex] ?? null,
    nextStep: session.nextStep,
    concern: clarity.concern,
  };
}

const list = (lines: string[]) => lines.map((line) => `• ${line}`).join('\n');

/** The card as plain text, for sharing it somewhere the person chooses. */
export function cardText(card: CardData): string {
  const parts = [
    card.title,
    `What happened\n${card.summary}`,
    card.feelings.length > 0
      ? `What I feel\n${card.feelings.map((id) => FEELINGS[id].label).join(', ')}`
      : null,
    card.known.length > 0 ? `What I know\n${list(card.known)}` : null,
    card.assumed.length > 0 ? `What I may be assuming\n${list(card.assumed)}` : null,
    card.perspective ? `Another perspective\n${card.perspective}` : null,
    card.needs.length > 0
      ? `What matters to me\n${card.needs.map((id) => NEEDS[id].label).join(', ')}`
      : null,
    card.nextStep
      ? `My next step\n${NEXT_STEPS[card.nextStep.kind].label}${card.nextStep.note ? `: ${card.nextStep.note}` : ''}`
      : null,
  ];
  return parts.filter(Boolean).join('\n\n');
}
