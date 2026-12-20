import type { Reflection } from '@/domain/cards/types';
import { FEELINGS, NEXT_STEPS } from '@/domain/clarity/taxonomy';
import type { FeelingId, Line, NextStep, StepTaken, Topic } from '@/domain/clarity/types';

/** A card as the second version of the app saved it, with a chat and a check-in. */
export type SavedV2 = {
  id: string;
  savedAt: string;
  topic?: Topic;
  title?: string;
  happened?: string;
  feelings?: string[];
  lines?: Line[];
  unknowns?: string[];
  possibilities?: string[];
  honestQuestion?: string;
  concern?: 'abuse' | null;
  nextStep?: { kind: string; note: string } | null;
  checkIn?: {
    dueAt: string;
    notificationId: string | null;
    answeredAt: string | null;
    outcome: 'went-well' | 'went-badly' | 'waiting' | 'let-go' | null;
    note: string;
  } | null;
  messages?: { role: string; text: string }[];
};

/** A card as the first version of the app saved it. */
export type SavedV1 = {
  id: string;
  savedAt: string;
  topic?: Topic;
  unpack?: {
    title?: string;
    happened?: string[];
    story?: { text: string; trap: Line['trap'] }[];
    feelings?: FeelingId[];
    unknowns?: string[];
    question?: string;
  };
  messages?: { role: string; text: string }[];
};

const isFeeling = (id: string): id is FeelingId => id in FEELINGS;
const isStep = (step: SavedV2['nextStep']): step is NextStep =>
  Boolean(step && step.kind in NEXT_STEPS);

const OUTCOME_STEP: Record<string, StepTaken> = {
  'went-well': 'yes',
  'went-badly': 'yes',
  waiting: 'not-yet',
  'let-go': 'something-else',
};
const OUTCOME_WORDS: Record<string, string> = {
  'went-well': 'It went well',
  'went-badly': 'It didn’t go well',
  waiting: 'Still waiting',
  'let-go': 'I let it go',
};

export function migrateV1(saved: SavedV1): SavedV2 {
  const happened = saved.unpack?.happened ?? [];
  return {
    id: saved.id,
    savedAt: saved.savedAt,
    topic: saved.topic,
    title: saved.unpack?.title,
    happened: happened.join(' '),
    feelings: saved.unpack?.feelings,
    lines: [
      ...happened.map((text, index) => ({
        id: `${saved.id}-k${index}`,
        side: 'known' as const,
        text,
        trap: null,
      })),
      ...(saved.unpack?.story ?? []).map((item, index) => ({
        id: `${saved.id}-a${index}`,
        side: 'assumed' as const,
        text: item.text,
        trap: item.trap,
      })),
    ],
    unknowns: saved.unpack?.unknowns,
    honestQuestion: saved.unpack?.question,
    messages: saved.messages,
  };
}

/** Keeps cards saved before the Clarity Session, mapped onto today's card. */
export function migrateV2(saved: SavedV2): Reflection {
  const checkIn = saved.checkIn ?? null;
  const answered = checkIn?.answeredAt ? checkIn : null;
  return {
    id: saved.id,
    savedAt: saved.savedAt,
    topic: saved.topic ?? 'something-else',
    title: saved.title || 'A saved card',
    summary: saved.happened || saved.title || '',
    feelings: (saved.feelings ?? []).filter(isFeeling),
    needs: [],
    lines: saved.lines ?? [],
    unknowns: saved.unknowns ?? [],
    perspectives: saved.possibilities ?? [],
    honestQuestion: saved.honestQuestion ?? '',
    concern: saved.concern ?? null,
    nextStep: isStep(saved.nextStep) ? saved.nextStep : null,
    words: {
      text: (saved.messages ?? [])
        .filter((message) => message.role === 'user')
        .map((message) => message.text)
        .join('\n\n'),
      answers: [],
    },
    reminder:
      checkIn && !answered ? { at: checkIn.dueAt, notificationId: checkIn.notificationId } : null,
    revisits: answered
      ? [
          {
            at: answered.answeredAt ?? saved.savedAt,
            stepTaken: answered.outcome ? OUTCOME_STEP[answered.outcome] : null,
            happened: answered.note || (answered.outcome ? OUTCOME_WORDS[answered.outcome] : ''),
            seeNow: '',
          },
        ]
      : [],
    resolved: false,
  };
}

/** Brings whatever an older version of the app saved up to today's card. */
export function migrateReflections(persisted: unknown, version: number): Reflection[] {
  const saved = ((persisted ?? {}) as { reflections?: unknown[] }).reflections ?? [];
  if (version < 2) {
    return saved.map((card) => migrateV2(migrateV1(card as SavedV1)));
  }
  if (version < 3) {
    return saved.map((card) => migrateV2(card as SavedV2));
  }
  return saved as Reflection[];
}
