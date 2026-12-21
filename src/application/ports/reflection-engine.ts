import type {
  Answer,
  ConversationTurn,
  GuideReply,
  CheckStep,
  Clarity,
  FeelingId,
  MessageHelp,
  MessageStyle,
  NeedId,
  NextStep,
  Understanding,
} from '@/domain/clarity/types';

/**
 * What the real AI can answer instead of a result: help is needed now (its own check found crisis
 * words the phone's missed), this month's free sessions are used up, or it couldn't answer.
 */
export type EngineProblem = 'crisis' | 'free-limit' | 'unavailable';

export class EngineError extends Error {
  constructor(readonly problem: EngineProblem) {
    super(problem);
    this.name = 'EngineError';
  }
}

/** Follow-up questions are asked only when essential context is missing, and never more. */
export const MAX_FOLLOW_UPS = 2;

export type FollowUpsInput = { text: string };
export type ConverseInput = { turns: ConversationTurn[] };
export type FollowUpsResult = { questions: { text: string; why: string }[] };
export type ClarifyInput = { text: string; answers: Answer[] };
export type DraftInput = { style: MessageStyle; draft: string; nextStep: NextStep | null };
export type UnderstandInput = {
  step: CheckStep;
  /** What the person said or typed back. */
  reply: string;
  feelings: FeelingId[];
  needs: NeedId[];
  perspectives: string[];
};

/**
 * Everything the app asks of the AI. Screens only talk to this interface, so the demo engine
 * can be swapped for the real one without touching the UI.
 */
export interface ReflectionEngine {
  readonly kind: 'demo' | 'remote';
  /** Zero to two questions about what's missing. Often none. */
  followUps(input: FollowUpsInput): Promise<FollowUpsResult>;
  /**
   * The guide's next turn while talking a situation through: it reflects, asks one gentle
   * question at a time, and says when the situation seems clear enough to offer the card.
   */
  converse(input: ConverseInput): Promise<GuideReply>;
  /** Feelings, needs, facts, assumptions and perspectives, all for the person to correct. */
  clarify(input: ClarifyInput): Promise<Clarity>;
  /** Helps say a chosen next step in the person's own voice. Never sends anything. */
  draft(input: DraftInput): Promise<MessageHelp>;
  /** Reads a reply to a check, such as "more frustrated than anxious" or "the second one". */
  understand(input: UnderstandInput): Promise<Understanding>;
}
