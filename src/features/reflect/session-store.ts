import { create } from 'zustand';

import type {
  Answer,
  Clarity,
  FeelingId,
  FollowUp,
  Line,
  LineSide,
  NeedId,
  NextStep,
} from '@/features/reflect/types';

/**
 * The Clarity Session in progress. Held in memory only: nothing here touches the disk unless
 * the person chooses to save their card.
 */
type SessionState = {
  /** What's on their mind, in their own words. */
  text: string;
  /** Asked only when essential context is missing; null until the AI has looked. */
  followUps: FollowUp[] | null;
  answers: Record<string, string>;
  /** What the AI handed back; the editable parts below start as copies of it. */
  clarity: Clarity | null;
  feelings: FeelingId[];
  needs: NeedId[];
  lines: Line[];
  /** The perspective the person picked for their card. */
  perspectiveIndex: number;
  nextStep: NextStep | null;
  /** This session has already counted toward the month's free sessions. */
  counted: boolean;
  savedId: string | null;
  start: (text: string) => void;
  /** Rewording the situation makes any questions and reading out of date. */
  setText: (text: string) => void;
  setFollowUps: (questions: { text: string; why: string }[]) => void;
  answer: (id: string, text: string) => void;
  setClarity: (clarity: Clarity) => void;
  /** A small edit to the card's title or summary. */
  editCard: (changes: Partial<Pick<Clarity, 'title' | 'summary'>>) => void;
  setFeelings: (feelings: FeelingId[]) => void;
  setNeeds: (needs: NeedId[]) => void;
  addLine: (side: LineSide, text: string) => void;
  updateLine: (id: string, changes: Partial<Pick<Line, 'text' | 'side'>>) => void;
  removeLine: (id: string) => void;
  choosePerspective: (index: number) => void;
  setNextStep: (nextStep: NextStep | null) => void;
  markCounted: () => void;
  markSaved: (id: string) => void;
  reset: () => void;
};

let nextId = 0;
const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${(nextId += 1)}`;

const empty = {
  text: '',
  followUps: null,
  answers: {} as Record<string, string>,
  clarity: null,
  feelings: [] as FeelingId[],
  needs: [] as NeedId[],
  lines: [] as Line[],
  perspectiveIndex: 0,
  nextStep: null,
  counted: false,
  savedId: null,
};

/** Turns the AI's two lists into editable lines, facts first. */
export function linesFrom(clarity: Clarity): Line[] {
  const line = (side: LineSide, text: string, trap: Line['trap']): Line => ({
    id: newId('l'),
    side,
    text,
    trap,
  });
  return [
    ...clarity.facts.map((text) => line('known', text, null)),
    ...clarity.assumptions.map((item) => line('assumed', item.text, item.trap)),
  ];
}

/** The follow-up answers the person gave, paired with their questions. Skipped ones drop out. */
export function answersOf(state: Pick<SessionState, 'followUps' | 'answers'>): Answer[] {
  return (state.followUps ?? [])
    .map((question) => ({ question: question.text, answer: state.answers[question.id]?.trim() }))
    .filter((pair): pair is Answer => Boolean(pair.answer));
}

export const useSessionStore = create<SessionState>()((set) => ({
  ...empty,
  start: (text) => set({ ...empty, text }),
  setText: (text) =>
    set((state) =>
      text.trim() === state.text.trim() ? { text } : { ...empty, text, counted: state.counted },
    ),
  setFollowUps: (questions) =>
    set({ followUps: questions.map((question) => ({ ...question, id: newId('q') })) }),
  answer: (id, text) =>
    set((state) => ({
      answers: { ...state.answers, [id]: text },
      // Anything new the person says makes an earlier reading out of date.
      clarity: null,
    })),
  setClarity: (clarity) =>
    set({
      clarity,
      feelings: clarity.feelings,
      needs: clarity.needs,
      lines: linesFrom(clarity),
      perspectiveIndex: 0,
      nextStep: null,
    }),
  editCard: (changes) =>
    set((state) => (state.clarity ? { clarity: { ...state.clarity, ...changes } } : {})),
  setFeelings: (feelings) => set({ feelings }),
  setNeeds: (needs) => set({ needs }),
  addLine: (side, text) =>
    set((state) => ({ lines: [...state.lines, { id: newId('l'), side, text, trap: null }] })),
  updateLine: (id, changes) =>
    set((state) => ({
      lines: state.lines.map((line) =>
        line.id === id
          ? {
              ...line,
              ...changes,
              // A line the person calls a fact, or rewords, no longer quotes a thinking habit.
              trap:
                changes.side === 'known' ||
                (changes.text !== undefined && changes.text !== line.text)
                  ? null
                  : line.trap,
            }
          : line,
      ),
    })),
  removeLine: (id) => set((state) => ({ lines: state.lines.filter((line) => line.id !== id) })),
  choosePerspective: (perspectiveIndex) => set({ perspectiveIndex }),
  setNextStep: (nextStep) => set({ nextStep }),
  markCounted: () => set({ counted: true }),
  markSaved: (id) => set({ savedId: id }),
  reset: () => set(empty),
}));
