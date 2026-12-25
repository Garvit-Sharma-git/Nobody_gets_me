import type { SafetyConcern } from '@/domain/clarity/types';
import type { SessionSnapshot } from '@/domain/session/session';

/** How the guide's voice sounds. Voices are described, never named or given a personality. */
export type VoiceStyle = 'calm' | 'warm' | 'clear';

/** Whether the guide sounds like a woman or a man. Still a description, never a character. */
export type VoiceGender = 'female' | 'male';

/** The voice a call is spoken in: a female or male voice, in one of the styles. */
export type CallVoice = { gender: VoiceGender; style: VoiceStyle };

/**
 * How a call opens: "usual" asks what's on the person's mind; "evening" is the evening call,
 * which asks how the day went first.
 */
export type CallOpening = 'usual' | 'evening';

export const parseOpening = (value: unknown): CallOpening =>
  value === 'evening' ? 'evening' : 'usual';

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
  /** Missing on calls from before female and male voices could be picked. */
  gender?: VoiceGender;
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
