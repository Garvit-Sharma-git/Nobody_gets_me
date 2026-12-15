import { z } from 'zod';

import { FEELINGS, NEEDS, TOPICS, TRAPS } from '@/features/reflect/taxonomy';
import type { FeelingId, NeedId, Topic, TrapId } from '@/features/reflect/types';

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
const line = z.string().min(1).max(200);

export const followUpsSchema = z.object({
  questions: z
    .array(z.object({ text: z.string().min(1).max(200), why: z.string().max(120) }))
    .max(2),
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
});

export const messageHelpSchema = z.object({
  message: z.string().min(1).max(1000),
  tip: z.string().max(160),
});
