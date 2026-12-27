import { randomUUID } from 'expo-crypto';
import { create, type StoreApi, type UseBoundStore } from 'zustand';

import type { SessionState } from '@/application/ports/state';
import { EMPTY_SESSION, linesFrom, newId, reviseLine } from '@/domain/session/session';

export type SessionStore = UseBoundStore<StoreApi<SessionState>>;

let conversations = 0;
const empty = () => ({
  ...EMPTY_SESSION,
  sessionKey: randomUUID(),
  busy: false,
  draft: '',
  conversation: (conversations += 1),
});

/** A conversation's store. The chat and calls each have their own, so neither disturbs the other. */
export function createSessionStore(): SessionStore {
  return create<SessionState>()((set, get) => ({
    ...empty(),
    begin: (callId = null) => set({ ...empty(), callId }),
    start: (text) => set({ ...empty(), text }),
    restore: (snapshot) =>
      set({
        ...empty(),
        ...snapshot,
        savedId: snapshot.savedId ?? null,
        supportMode: snapshot.supportMode ?? null,
        // The same conversation goes on, such as a call opened in the chat, so it isn't counted
        // again; one kept from before the free trial gets an id of its own.
        sessionKey: snapshot.sessionKey ?? randomUUID(),
      }),
    setSupportMode: (supportMode) => set({ supportMode }),
    hideStarters: () => set({ startersHidden: true }),
    addMessage: (message) => {
      const added = { ...message, id: newId('m'), at: message.at ?? Date.now() };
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
    nameConcern: () =>
      set((state) =>
        state.clarity
          ? {
              clarity: { ...state.clarity, concern: 'abuse', perspectives: [] },
              perspectiveIndex: 0,
            }
          : {},
      ),
    editCard: (changes) =>
      set((state) => (state.clarity ? { clarity: { ...state.clarity, ...changes } } : {})),
    setFeelings: (feelings) => set({ feelings }),
    setNeeds: (needs) => set({ needs }),
    addLine: (side, text) =>
      set((state) => ({ lines: [...state.lines, { id: newId('l'), side, text, trap: null }] })),
    updateLine: (id, changes) =>
      set((state) => ({
        lines: state.lines.map((line) => (line.id === id ? reviseLine(line, changes) : line)),
      })),
    removeLine: (id) => set((state) => ({ lines: state.lines.filter((line) => line.id !== id) })),
    choosePerspective: (perspectiveIndex) => set({ perspectiveIndex }),
    setNextStep: (nextStep) => set({ nextStep }),
    markCounted: () => set({ counted: true }),
    markSaved: (id) => set({ savedId: id }),
    reset: () => set(empty()),
  }));
}
