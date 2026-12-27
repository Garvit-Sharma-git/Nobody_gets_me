import { z } from 'zod';

import { FEELINGS, NEEDS, NEXT_STEPS, TOPICS, TRAPS } from '@/domain/clarity/taxonomy';
import type { FeelingId, NeedId, NextStepKind, Topic, TrapId } from '@/domain/clarity/types';

// Zod tries `new Function` to speed itself up. The web app's Content-Security-Policy refuses that,
// so it isn't tried.
z.config({ jitless: true });

/**
 * The contract between the app and the AI backend. Every response is validated before the UI
 * sees it, so a malformed answer becomes a friendly retry instead of a broken screen.
 */

const keysOf = <Key extends string>(record: Record<Key, unknown>) =>
  Object.keys(record) as [Key, ...Key[]];

const feelingId = z.enum(keysOf<FeelingId>(FEELINGS));
const needId = z.enum(keysOf<NeedId>(NEEDS));
const trapId = z.enum(keysOf<TrapId>(TRAPS));
const topic = z.enum(keysOf<Topic>(TOPICS));
const nextStepKind = z.enum(keysOf<NextStepKind>(NEXT_STEPS));
const line = z.string().min(1).max(200);

export const followUpsSchema = z.object({
  questions: z
    .array(z.object({ text: z.string().min(1).max(200), why: z.string().max(120) }))
    .max(2),
});

export const guideReplySchema = z.object({
  reply: z.string().min(1).max(600),
  offerCard: z.boolean(),
});

export const claritySchema = z.object({
  title: z.string().min(1).max(60),
  summary: z.string().min(1).max(240),
  topic,
  feelings: z.array(feelingId).max(3),
  needs: z.array(needId).max(3),
  facts: z.array(line).max(6),
  assumptions: z
    .array(z.object({ text: line, trap: z.object({ id: trapId, quote: z.string() }).nullable() }))
    .max(6),
  unknowns: z.array(line).max(4),
  perspectives: z.array(line).max(3),
  honestQuestion: z.string().min(1).max(200),
  concern: z.enum(['abuse']).nullable(),
  reflection: z.string().max(200),
});

export const understandingSchema = z.object({
  agrees: z.boolean(),
  feelings: z.array(feelingId).max(3).nullable(),
  needs: z.array(needId).max(3).nullable(),
  add: z.object({ side: z.enum(['known', 'assumed']), text: line }).nullable(),
  perspective: z.number().int().min(0).max(2).nullable(),
  nextStep: z.object({ kind: nextStepKind, note: z.string().max(140) }).nullable(),
});

export const messageHelpSchema = z.object({
  message: z.string().min(1).max(1000),
  tip: z.string().max(160),
});
