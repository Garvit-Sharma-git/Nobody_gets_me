import type { SessionSnapshot } from '@/features/reflect/session-store';
import type { SafetyConcern } from '@/features/reflect/types';

/** How the guide's voice sounds. Voices are described, never named or given a personality. */
export type VoiceStyle = 'calm' | 'warm' | 'clear';

export type Speaker = 'you' | 'guide';

export type TranscriptLine = { id: string; speaker: Speaker; text: string; at: string };

export type CallSession = {
  text: string;
  questions: { text: string; why: string }[];
  /** One per question; an empty answer means it was skipped. */
  answers: string[];
};

/**
 * One call, saved to History with its transcript, encrypted on the phone. The audio itself is
 * never kept.
 */
export type Call = {
  id: string;
  startedAt: string;
  endedAt: string | null;
  voice: VoiceStyle;
  /** "voice" when the phone could listen; "typed" when the person typed their replies. */
  input: 'voice' | 'typed';
  lines: TranscriptLine[];
  /** Set when crisis words came up, so the call shows help instead of a card. */
  concern: SafetyConcern | null;
  /** What the person shared and answered, ready to become a Clarity Card. */
  session: CallSession | null;
  /** The whole conversation as the call left it, so the chat can pick it up. */
  snapshot?: SessionSnapshot | null;
  /** Words heard just before the call ended, which the guide hasn't answered yet. */
  pending?: string | null;
  /** The card the call became, if the person saved one. */
  reflectionId: string | null;
};
