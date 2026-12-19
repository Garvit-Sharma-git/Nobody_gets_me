import { create, type StoreApi, type UseBoundStore } from 'zustand';

import type {
  Answer,
  ChatMessage,
  Clarity,
  FeelingId,
  FollowUp,
  Line,
  LineSide,
  NeedId,
  NextStep,
  Stage,
} from '@/features/reflect/types';

/**
 * The Clarity Session in progress, as a conversation. Held in memory only: nothing here touches
 * the disk unless the person saves their card, or it happened on a call.
 */
type SessionData = {
  /** The call this session came from, if the person talked it through. */
  callId: string | null;
  /** What's on their mind, in their own words. */
  text: string;
  messages: ChatMessage[];
  stage: Stage;
  /** Asked only when essential context is missing; null until the AI has looked. */
  followUps: FollowUp[] | null;
  followUpIndex: number;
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
};

/** Everything needed to pick a conversation up again, such as in the chat after a call. */
export type SessionSnapshot = Omit<SessionData, 'savedId'> & { savedId?: string | null };

type SessionState = SessionData & {
  /** The AI is working, so the chat shows it's thinking. */
  busy: boolean;
  /** What the person is typing and hasn't sent yet. It stays while they switch tabs. */
  draft: string;
  setDraft: (draft: string) => void;
  begin: (callId?: string | null) => void;
  /** A one-off session with just the person's words, as tests and old calls start. */
  start: (text: string) => void;
  restore: (snapshot: SessionSnapshot) => void;
  addMessage: (message: Omit<ChatMessage, 'id'>) => ChatMessage;
  setStage: (stage: Stage) => void;
  setBusy: (busy: boolean) => void;
  /** What's on their mind. Questions and reading are worked out again from it. */
  setShared: (text: string) => void;
  setFollowUps: (questions: { text: string; why: string }[]) => void;
  setFollowUpIndex: (index: number) => void;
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

const empty: SessionData & { busy: boolean; draft: string } = {
  callId: null,
  text: '',
  messages: [],
  stage: 'share',
  followUps: null,
  followUpIndex: 0,
  answers: {},
  clarity: null,
  feelings: [],
  needs: [],
  lines: [],
  perspectiveIndex: 0,
  nextStep: null,
  counted: false,
  savedId: null,
  busy: false,
  draft: '',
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
export function answersOf(state: Pick<SessionData, 'followUps' | 'answers'>): Answer[] {
  return (state.followUps ?? [])
    .map((question) => ({ question: question.text, answer: state.answers[question.id]?.trim() }))
    .filter((pair): pair is Answer => Boolean(pair.answer));
}

/** The conversation so far, to hand over or keep with a call. */
export function snapshotOf(state: SessionData): SessionSnapshot {
  const { callId, text, messages, stage, followUps, followUpIndex, answers, clarity } = state;
  const { feelings, needs, lines, perspectiveIndex, nextStep, counted, savedId } = state;
  return {
    callId,
    text,
    messages,
    stage,
    followUps,
    followUpIndex,
    answers,
    clarity,
    feelings,
    needs,
    lines,
    perspectiveIndex,
    nextStep,
    counted,
    savedId,
  };
}

export type SessionStore = UseBoundStore<StoreApi<SessionState>>;

/** A conversation's store. The chat and calls each have their own, so neither disturbs the other. */
export function createSessionStore(): SessionStore {
  return create<SessionState>()((set, get) => ({
    ...empty,
    begin: (callId = null) => set({ ...empty, callId }),
    start: (text) => set({ ...empty, text }),
    restore: (snapshot) => set({ ...empty, ...snapshot, savedId: snapshot.savedId ?? null }),
    addMessage: (message) => {
      const added = { ...message, id: newId('m') };
      set({ messages: [...get().messages, added] });
      return added;
    },
    setStage: (stage) => set({ stage }),
    setBusy: (busy) => set({ busy }),
    setDraft: (draft) => set({ draft }),
    setShared: (text) =>
      set({ text, followUps: null, followUpIndex: 0, answers: {}, clarity: null }),
    setFollowUps: (questions) =>
      set({
        followUps: questions.map((question) => ({ ...question, id: newId('q') })),
        followUpIndex: 0,
      }),
    setFollowUpIndex: (followUpIndex) => set({ followUpIndex }),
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
}

/** The chat's conversation. */
export const useSessionStore = createSessionStore();

/** A call's conversation, kept apart so a call never disturbs a chat in progress. */
export const callSessionStore = createSessionStore();
