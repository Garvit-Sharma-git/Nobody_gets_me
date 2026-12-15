import type {
  Answer,
  Clarity,
  MessageHelp,
  MessageStyle,
  NextStep,
} from '@/features/reflect/types';

/** Follow-up questions are asked only when essential context is missing, and never more. */
export const MAX_FOLLOW_UPS = 2;

export type FollowUpsInput = { text: string };
export type FollowUpsResult = { questions: { text: string; why: string }[] };
export type ClarifyInput = { text: string; answers: Answer[] };
export type DraftInput = { style: MessageStyle; draft: string; nextStep: NextStep | null };

/**
 * Everything the app asks of the AI. Screens only talk to this interface, so the demo engine
 * can be swapped for the real one without touching the UI.
 */
export interface ReflectionEngine {
  readonly kind: 'demo' | 'remote';
  /** Zero to two questions about what's missing. Often none. */
  followUps(input: FollowUpsInput): Promise<FollowUpsResult>;
  /** Feelings, needs, facts, assumptions and perspectives, all for the person to correct. */
  clarify(input: ClarifyInput): Promise<Clarity>;
  /** Helps say a chosen next step in the person's own voice. Never sends anything. */
  draft(input: DraftInput): Promise<MessageHelp>;
}
