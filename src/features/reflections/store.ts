import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { FEELINGS, NEXT_STEPS } from '@/features/reflect/taxonomy';
import type { FeelingId, Line, NextStep, StepTaken, Topic } from '@/features/reflect/types';
import type { Reflection, Reminder, Revisit } from '@/features/reflections/types';
import { secureJSONStorage } from '@/lib/secure-json-storage';

type ReflectionsState = {
  reflections: Reflection[];
  add: (reflection: Reflection) => void;
  update: (id: string, changes: Partial<Omit<Reflection, 'id'>>) => void;
  /** Records a look back, which also settles any reminder that asked for it. */
  addRevisit: (id: string, revisit: Revisit, resolved: boolean) => void;
  setReminder: (id: string, reminder: Reminder | null) => void;
  remove: (id: string) => void;
  clear: () => void;
};

/** A card as the second version of the app saved it, with a chat and a check-in. */
type SavedV2 = {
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
type SavedV1 = {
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

/** Saved Clarity Cards, encrypted on this phone. Only ever written when the person chooses. */
export const useReflectionsStore = create<ReflectionsState>()(
  persist(
    (set) => ({
      reflections: [],
      add: (reflection) => set((state) => ({ reflections: [reflection, ...state.reflections] })),
      update: (id, changes) =>
        set((state) => ({
          reflections: state.reflections.map((reflection) =>
            reflection.id === id ? { ...reflection, ...changes } : reflection,
          ),
        })),
      addRevisit: (id, revisit, resolved) =>
        set((state) => ({
          reflections: state.reflections.map((reflection) =>
            reflection.id === id
              ? {
                  ...reflection,
                  revisits: [...reflection.revisits, revisit],
                  reminder: null,
                  resolved,
                }
              : reflection,
          ),
        })),
      setReminder: (id, reminder) =>
        set((state) => ({
          reflections: state.reflections.map((reflection) =>
            reflection.id === id ? { ...reflection, reminder } : reflection,
          ),
        })),
      remove: (id) =>
        set((state) => ({ reflections: state.reflections.filter((r) => r.id !== id) })),
      clear: () => set({ reflections: [] }),
    }),
    {
      name: 'ngm.reflections',
      version: 3,
      storage: secureJSONStorage,
      partialize: ({ reflections }) => ({ reflections }),
      migrate: (persisted, version) => {
        const saved = ((persisted ?? {}) as { reflections?: unknown[] }).reflections ?? [];
        if (version < 2) {
          return { reflections: saved.map((card) => migrateV2(migrateV1(card as SavedV1))) };
        }
        if (version < 3) {
          return { reflections: saved.map((card) => migrateV2(card as SavedV2)) };
        }
        return { reflections: saved as Reflection[] };
      },
    },
  ),
);

/** Saved cards whose reminder has come round, so Home can offer the look back. */
export function dueRevisits(reflections: Reflection[], now = new Date()): Reflection[] {
  return reflections.filter(
    (reflection) =>
      reflection.reminder !== null &&
      !reflection.resolved &&
      new Date(reflection.reminder.at).getTime() <= now.getTime(),
  );
}

export type Progress = {
  saved: number;
  revisited: number;
  conversations: number;
  boundaries: number;
  resolved: number;
};

/** Plain counts of what the person has done. Never a score, a streak or a grade. */
export function progressOf(reflections: Reflection[]): Progress {
  const took = (reflection: Reflection) =>
    reflection.revisits.some((revisit) => revisit.stepTaken === 'yes');
  const kind = (reflection: Reflection) => reflection.nextStep?.kind;
  return {
    saved: reflections.length,
    revisited: reflections.filter((r) => r.revisits.length > 0).length,
    conversations: reflections.filter(
      (r) => took(r) && (kind(r) === 'ask' || kind(r) === 'express'),
    ).length,
    boundaries: reflections.filter((r) => took(r) && kind(r) === 'boundary').length,
    resolved: reflections.filter((r) => r.resolved).length,
  };
}
