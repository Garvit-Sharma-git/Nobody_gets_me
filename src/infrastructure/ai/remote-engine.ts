import type { z } from 'zod';

import type { ReflectionEngine } from '@/application/ports/reflection-engine';
import { maskSensitive } from '@/domain/privacy/mask';
import {
  claritySchema,
  followUpsSchema,
  messageHelpSchema,
  understandingSchema,
} from '@/infrastructure/ai/schemas';
import { requireSupabase } from '@/infrastructure/backend/supabase';

type Action = 'follow-ups' | 'clarify' | 'draft' | 'understand';

/**
 * Talks to the `reflect` Supabase Edge Function, which calls the AI with the API key kept on
 * the server. The function itself is built when the backend is connected.
 */
async function invoke<Schema extends z.ZodType>(
  action: Action,
  payload: object,
  schema: Schema,
): Promise<z.infer<Schema>> {
  const { data, error } = await requireSupabase().functions.invoke('reflect', {
    body: { action, ...payload },
  });
  if (error) {
    throw error;
  }
  return schema.parse(data);
}

// Emails, phone numbers and chat names are removed on the phone, before anything is sent.
export const remoteEngine: ReflectionEngine = {
  kind: 'remote',
  followUps: ({ text }) => invoke('follow-ups', { text: maskSensitive(text) }, followUpsSchema),
  clarify: ({ text, answers }) =>
    invoke(
      'clarify',
      {
        text: maskSensitive(text),
        answers: answers.map(({ question, answer }) => ({
          question,
          answer: maskSensitive(answer),
        })),
      },
      claritySchema,
    ),
  draft: ({ style, draft, nextStep }) =>
    invoke(
      'draft',
      {
        style,
        draft: maskSensitive(draft),
        nextStep: nextStep && { ...nextStep, note: maskSensitive(nextStep.note) },
      },
      messageHelpSchema,
    ),
  understand: (input) =>
    invoke('understand', { ...input, reply: maskSensitive(input.reply) }, understandingSchema),
};
