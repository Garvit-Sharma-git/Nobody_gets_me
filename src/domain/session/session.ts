import type {
  Answer,
  ChatMessage,
  ConversationTurn,
  Clarity,
  FeelingId,
  FollowUp,
  Line,
  LineSide,
  NeedId,
  NextStep,
  Stage,
} from '@/domain/clarity/types';
import type { SupportMode } from '@/domain/onboarding/types';

/**
 * The Clarity Session in progress, as a conversation. Held in memory only: nothing here touches
 * the disk unless the person saves their card, or it happened on a call.
 */
export type SessionData = {
  /**
   * A random id for this conversation, sent with each request to the AI in it, so the server
   * counts a free trial session once and counts its replies. Null only before a store gives one.
   */
  sessionKey: string | null;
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
  /** This session has already counted toward the free sessions. */
  counted: boolean;
  savedId: string | null;
  /**
   * How the person likes to be helped, copied from their preference when the session began, so
   * every turn follows the same one even if they change it in Settings. Null only in a session
   * from before support modes, which takes a copy the first time it needs one.
   */
  supportMode: SupportMode | null;
  /** The starter prompts were dismissed, or the person started typing, in this chat. */
  startersHidden: boolean;
};

/** Everything needed to pick a conversation up again, such as in the chat after a call. */
export type SessionSnapshot = Omit<
  SessionData,
  'savedId' | 'supportMode' | 'startersHidden' | 'sessionKey'
> & {
  savedId?: string | null;
  /** Missing from sessions kept before the free trial. */
  sessionKey?: string | null;
  /** Missing from sessions kept before support modes. */
  supportMode?: SupportMode | null;
};

let nextId = 0;
/** A new id for a line, a question or a message. */
export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${(nextId += 1)}`;

export const EMPTY_SESSION: SessionData = {
  sessionKey: null,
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
  supportMode: null,
  startersHidden: false,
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

/** After this long without a word, coming back to the chat starts afresh. */
export const FRESH_AFTER_MS = 2 * 60 * 60 * 1000;

/** When anything was last said in this conversation, or null if nothing has a time. */
export function lastActivity(state: Pick<SessionData, 'messages'>): number | null {
  for (let index = state.messages.length - 1; index >= 0; index -= 1) {
    const { at } = state.messages[index];
    if (at !== undefined) {
      return at;
    }
  }
  return null;
}

/** How many back-and-forths the AI reads at most, newest kept, so a long talk stays affordable. */
export const MAX_TURNS = 30;

/**
 * The conversation as the AI reads it: what the person said and what the guide said back, in
 * order. Help lines, the card and the closing words are the app's, not the conversation's.
 */
export function turnsOf(state: Pick<SessionData, 'messages'>): ConversationTurn[] {
  return state.messages
    .filter((message) => !message.returning && (message.from === 'you' || !message.step))
    .map(({ from, text }) => ({ from, text }))
    .slice(-MAX_TURNS);
}

/**
 * The talk after what the person first shared, as question-and-answer pairs: each thing the
 * guide said, and their reply. That's what lays the situation out on the card. The offer of the
 * card isn't a question about the situation, and a last message the guide never answered is the
 * one that asked for the card, so neither goes in.
 */
export function conversationAnswers(state: Pick<SessionData, 'messages'>, max = 12): Answer[] {
  const pairs: Answer[] = [];
  let first = true;
  let lastGuide = '';
  const { messages } = state;
  messages.forEach((message, index) => {
    if (message.from === 'guide') {
      if (!message.step && !message.offersCard && !message.returning) {
        lastGuide = message.text;
      }
    } else if (first) {
      first = false;
    } else if (message.text.trim() && index < messages.length - 1) {
      pairs.push({ question: lastGuide.slice(0, 400), answer: message.text.trim() });
    }
  });
  return pairs.slice(-max);
}

/** The conversation so far, to hand over or keep with a call. */
export function snapshotOf(state: SessionData): SessionSnapshot {
  const { callId, text, messages, stage, followUps, followUpIndex, answers, clarity } = state;
  const { feelings, needs, lines, perspectiveIndex, nextStep, counted, savedId, supportMode } =
    state;
  return {
    sessionKey: state.sessionKey,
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
    supportMode,
  };
}

/** A line as the person changed it: reworded, or moved to the other list. */
export function reviseLine(line: Line, changes: Partial<Pick<Line, 'text' | 'side'>>): Line {
  const reworded = changes.text !== undefined && changes.text !== line.text;
  return {
    ...line,
    ...changes,
    // A line the person calls a fact, or rewords, no longer quotes a thinking habit.
    trap: changes.side === 'known' || reworded ? null : line.trap,
  };
}
