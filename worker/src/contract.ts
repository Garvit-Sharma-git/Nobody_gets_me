/**
 * The contract with the app (src/infrastructure/ai/schemas.ts): what it sends, what the AI is
 * asked to fill in, and what goes back, with the same limits the app checks.
 */
import { z } from 'zod';

export const FEELINGS = [
  'hurt',
  'left-out',
  'uncertain',
  'anxious',
  'sad',
  'lonely',
  'disappointed',
  'frustrated',
  'angry',
  'confused',
  'embarrassed',
  'guilty',
  'jealous',
  'overwhelmed',
  'hopeful',
] as const;
export const NEEDS = [
  'safety',
  'reassurance',
  'clarity',
  'consistency',
  'respect',
  'closeness',
  'appreciation',
  'belonging',
  'honesty',
  'space',
  'fairness',
] as const;
export const TRAPS = [
  'mind-reading',
  'fortune-telling',
  'worst-case',
  'always-never',
  'its-about-me',
  'all-or-nothing',
  'feelings-as-facts',
  'should',
] as const;
export const TOPICS = ['friendship', 'dating', 'something-else'] as const;
export const NEXT_STEPS = ['ask', 'wait', 'express', 'boundary', 'let-go', 'reflect'] as const;
/** How the person likes to be helped. Matches `SupportMode` in the app's src/domain/onboarding/types.ts. */
export const SUPPORT_MODES = ['listen', 'understand', 'decide', 'wording'] as const;
export type SupportMode = (typeof SUPPORT_MODES)[number];
/** What a session uses when the app sends none, as an app from before support modes does. */
export const DEFAULT_SUPPORT_MODE: SupportMode = 'understand';

const feelingId = z.enum(FEELINGS);
const needId = z.enum(NEEDS);
const trapId = z.enum(TRAPS);
const topic = z.enum(TOPICS);
const nextStepKind = z.enum(NEXT_STEPS);
const side = z.enum(['known', 'assumed']);
/** Sent with every request that's part of a session. Anything else is refused, never guessed at. */
const supportMode = z.enum(SUPPORT_MODES).default(DEFAULT_SUPPORT_MODE);

// What the app sends

/**
 * The session's random id, the same on every request in it: a free trial session is counted
 * once, and its replies are counted against it. Without one, each request is a session of its own.
 */
const sessionId = z.uuid().optional();

const words = z.string().trim().min(1).max(12_000);

export const requestSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('follow-ups'), text: words, sessionId }),
  // The conversation so far, oldest first. The app sends at most 30 turns.
  z.object({
    action: z.literal('converse'),
    turns: z
      .array(
        z.object({ from: z.enum(['you', 'guide']), text: z.string().trim().min(1).max(4_000) }),
      )
      .min(1)
      .max(30),
    sessionId,
    supportMode,
  }),
  z.object({
    action: z.literal('clarify'),
    text: words,
    // The talk after what was first shared, as what the guide said and the reply; a skipped
    // follow-up from the earlier guide comes with an empty answer.
    answers: z
      .array(z.object({ question: z.string().max(400), answer: z.string().max(12_000) }))
      .max(12)
      .default([]),
    sessionId,
    supportMode,
  }),
  z.object({
    action: z.literal('draft'),
    style: z.enum(['calm', 'shorter', 'ask', 'boundary']),
    draft: words,
    nextStep: z
      .object({ kind: nextStepKind, note: z.string().max(1_000) })
      .nullable()
      .optional(),
  }),
  z.object({
    action: z.literal('understand'),
    step: z.enum(['feelings', 'sort', 'perspectives', 'next-step']),
    reply: words,
    feelings: z.array(feelingId).max(15).default([]),
    needs: z.array(needId).max(11).default([]),
    perspectives: z.array(z.string().max(400)).max(3).default([]),
    supportMode,
  }),
]);

export type ReflectRequest = z.infer<typeof requestSchema>;
export type RequestOf<Action extends ReflectRequest['action']> = Extract<
  ReflectRequest,
  { action: Action }
>;

// What the AI is asked to fill in. Lengths and counts are asked for in the prompt and enforced
// afterwards, so a line that runs a little long is trimmed instead of failing the whole answer.

const safety = z.enum(['none', 'abuse', 'crisis']);

export const aiConverse = z.object({
  safety,
  reply: z.string(),
  offer_card: z.boolean(),
});

export const aiFollowUps = z.object({
  safety,
  questions: z.array(z.object({ text: z.string(), why: z.string() })),
});

export const aiClarity = z.object({
  safety,
  title: z.string(),
  summary: z.string(),
  topic,
  feelings: z.array(feelingId),
  needs: z.array(needId),
  facts: z.array(z.string()),
  assumptions: z.array(
    z.object({
      text: z.string(),
      trap: z.object({ id: trapId, quote: z.string() }).nullable(),
    }),
  ),
  unknowns: z.array(z.string()),
  perspectives: z.array(z.string()),
  honest_question: z.string(),
  reflection: z.string(),
});

export const aiDraft = z.object({ safety, message: z.string(), tip: z.string() });

export const aiUnderstanding = z.object({
  safety,
  agrees: z.boolean(),
  feelings: z.array(feelingId).nullable(),
  needs: z.array(needId).nullable(),
  add: z.object({ side, text: z.string() }).nullable(),
  perspective: z.number().int().nullable().describe('The number shown beside the perspective'),
  next_step: z.object({ kind: nextStepKind, note: z.string() }).nullable(),
});

// What goes back to the app

export type FollowUpsResponse = { questions: { text: string; why: string }[] };

export type ConverseResponse = { reply: string; offerCard: boolean };

export type ClarityResponse = {
  title: string;
  summary: string;
  topic: (typeof TOPICS)[number];
  feelings: (typeof FEELINGS)[number][];
  needs: (typeof NEEDS)[number][];
  facts: string[];
  assumptions: { text: string; trap: { id: (typeof TRAPS)[number]; quote: string } | null }[];
  unknowns: string[];
  perspectives: string[];
  honestQuestion: string;
  concern: 'abuse' | null;
  reflection: string;
};

export type DraftResponse = { message: string; tip: string };

export type UnderstandResponse = {
  agrees: boolean;
  feelings: (typeof FEELINGS)[number][] | null;
  needs: (typeof NEEDS)[number][] | null;
  add: { side: 'known' | 'assumed'; text: string } | null;
  perspective: number | null;
  nextStep: { kind: (typeof NEXT_STEPS)[number]; note: string } | null;
};
