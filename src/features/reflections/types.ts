import type {
  Answer,
  FeelingId,
  Line,
  NeedId,
  NextStep,
  StepTaken,
  Topic,
} from '@/features/reflect/types';

/** One look back at a saved card: what happened next, in the person's own words. */
export type Revisit = {
  at: string;
  /** "Did you take the next step?" */
  stepTaken: StepTaken | null;
  /** "What happened after that?" */
  happened: string;
  /** "Has anything changed? Do you see it differently now?" */
  seeNow: string;
};

/** A reminder the person asked for, to come back to a card. */
export type Reminder = { at: string; notificationId: string | null };

/**
 * A saved Clarity Card. It exists only because the person chose to save it; unsaved sessions
 * never leave memory.
 */
export type Reflection = {
  id: string;
  savedAt: string;
  topic: Topic;
  title: string;
  /** What happened, in a sentence or two. */
  summary: string;
  feelings: FeelingId[];
  needs: NeedId[];
  /** What they know and what they may be assuming, as they left it. */
  lines: Line[];
  unknowns: string[];
  perspectives: string[];
  honestQuestion: string;
  concern: 'abuse' | null;
  nextStep: NextStep | null;
  /** What they wrote, and their answers to any follow-up questions. */
  words: { text: string; answers: Answer[] };
  /** The whole chat the card came from, kept because they saved it. */
  conversation?: { from: 'guide' | 'you'; text: string }[];
  reminder: Reminder | null;
  revisits: Revisit[];
  /** The person says the situation feels settled. */
  resolved: boolean;
};
