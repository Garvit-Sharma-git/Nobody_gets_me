import type { Call, TranscriptLine } from '@/domain/calls/types';
import type { Reflection, Reminder, Revisit } from '@/domain/cards/types';
import type { Interest } from '@/domain/clarity/taxonomy';
import type {
  ChatMessage,
  Clarity,
  FeelingId,
  Line,
  LineSide,
  NeedId,
  NextStep,
  Stage,
} from '@/domain/clarity/types';
import type { Feedback } from '@/domain/feedback/types';
import type { OnboardingData, SupportMode } from '@/domain/onboarding/types';
import type { PlanUsage } from '@/domain/plans/plans';
import type { Preferences } from '@/domain/preferences/preferences';
import type { SessionData, SessionSnapshot } from '@/domain/session/session';

/**
 * What the use cases need from the app's state, without knowing how it's kept. The stores in
 * `infrastructure/stores` provide it, and tests can pass a plain object.
 */
export type Port<State> = { getState: () => State };

/** The saved Clarity Cards. Only ever written when the person chooses. */
export type CardsState = {
  reflections: Reflection[];
  add: (reflection: Reflection) => void;
  /** Adds a card from another phone, or replaces this phone's copy of it. */
  put: (reflection: Reflection) => void;
  update: (id: string, changes: Partial<Omit<Reflection, 'id'>>) => void;
  /** Records a look back, which also settles any reminder that asked for it. */
  addRevisit: (id: string, revisit: Revisit, resolved: boolean) => void;
  setReminder: (id: string, reminder: Reminder | null) => void;
  remove: (id: string) => void;
  clear: () => void;
};

/** Every call and its transcript. */
export type CallsState = {
  calls: Call[];
  begin: (call: Call) => void;
  /** Adds a call from another phone, or replaces this phone's copy of it. */
  put: (call: Call) => void;
  addLine: (callId: string, line: Pick<TranscriptLine, 'speaker' | 'text'>) => void;
  update: (callId: string, changes: Partial<Omit<Call, 'id'>>) => void;
  finish: (callId: string) => void;
  remove: (callId: string) => void;
  clear: () => void;
};

/** Flags on unhelpful or unsafe responses. */
export type FeedbackState = {
  items: Feedback[];
  add: (feedback: Omit<Feedback, 'id' | 'at'>) => void;
  clear: () => void;
};

export type PlansState = PlanUsage & {
  /** Counts a session the first time the AI answers in it. */
  recordSession: (now?: Date) => void;
  /** The server said the free sessions are used up, with its date if it ever gives one. */
  markLimitReached: (resetsOn: string | null, now?: Date) => void;
  reset: () => void;
};

export type PreferencesState = Preferences & {
  setRevisitReminders: (on: boolean) => void;
  setCallVoice: (voice: Preferences['callVoice']) => void;
  setSounds: (on: boolean) => void;
  setPauseAnimal: (animal: Preferences['pauseAnimal']) => void;
  setEveningCall: (at: Preferences['eveningCall']) => void;
  reset: () => void;
};

export type LockState = {
  /** The stored lock has been read; until then the app shows nothing. */
  loaded: boolean;
  enabled: boolean;
  biometrics: boolean;
  locked: boolean;
  /** After several wrong PINs, the time the next one can be tried. 0 when it's now. */
  waitUntil: number;
  load: () => Promise<void>;
  enable: (pin: string, biometrics: boolean) => Promise<void>;
  disable: () => Promise<void>;
  setBiometrics: (biometrics: boolean) => Promise<void>;
  tryPin: (pin: string) => Promise<boolean>;
  tryBiometrics: () => Promise<boolean>;
  lock: () => void;
};

/**
 * Someone asked for Plus (the website's Request) before there was an account to tell. Kept on
 * the phone only until the account has it.
 */
export type PlusRequestState = {
  /** When they asked, or null when there's nothing waiting. */
  pendingAt: string | null;
  ask: (at: string) => void;
  clear: () => void;
};

export type OnboardingState = OnboardingData & {
  /** Set when onboarding ends with "Start my first clarity session". Never saved. */
  openFirstSession: boolean;
  clearFirstSession: () => void;
  blockAsUnderage: () => void;
  /** Records that the person is 18 or older, from the age step or from their account. */
  confirmAdult: (at?: string) => void;
  /** Withdraws consent; the app can't create anything new until it's given again. */
  withdrawPrivacy: () => void;
  /** The promise step: privacy notice agreed and the safety note seen, at `at`. */
  acceptPromise: (version: string, at?: string) => void;
  /** The last step: finishes onboarding, at `at`, with what they picked earlier, which may be nothing. */
  complete: (options?: { startSession?: boolean; at?: string }) => void;
  setInterests: (interests: Interest[]) => void;
  setSupportMode: (mode: SupportMode | null) => void;
  /** Takes in what the account remembers, when someone signs in. */
  adopt: (data: OnboardingData) => void;
  reset: () => void;
};

/** A conversation in progress. The chat and calls each have their own. */
export type SessionState = SessionData & {
  /** Changes whenever another conversation takes this one's place, so a late answer is dropped. */
  conversation: number;
  /** The AI is working, so the chat shows it's thinking. */
  busy: boolean;
  /** What the person is typing and hasn't sent yet. It stays while they switch tabs. */
  draft: string;
  setDraft: (draft: string) => void;
  begin: (callId?: string | null) => void;
  /** A one-off session with just the person's words, as tests and old calls start. */
  start: (text: string) => void;
  restore: (snapshot: SessionSnapshot) => void;
  /** Takes the session's copy of how the person likes to be helped. */
  setSupportMode: (mode: SupportMode) => void;
  /** Hides the starter prompts for the rest of this chat. */
  hideStarters: () => void;
  addMessage: (message: Omit<ChatMessage, 'id'>) => ChatMessage;
  setStage: (stage: Stage) => void;
  setBusy: (busy: boolean) => void;
  /** What's on their mind. Questions and reading are worked out again from it. */
  setShared: (text: string) => void;
  setFollowUps: (questions: { text: string; why: string }[]) => void;
  setFollowUpIndex: (index: number) => void;
  answer: (id: string, text: string) => void;
  setClarity: (clarity: Clarity) => void;
  /** Someone was hurt, threatened or controlled: named, and no other ways to see it. */
  nameConcern: () => void;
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
