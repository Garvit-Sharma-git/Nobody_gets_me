import type { z } from 'zod';

import { EngineError, type ReflectionEngine } from '@/application/ports/reflection-engine';
import { maskSensitive } from '@/domain/privacy/mask';
import {
  claritySchema,
  followUpsSchema,
  guideReplySchema,
  messageHelpSchema,
  understandingSchema,
} from '@/infrastructure/ai/schemas';
import { env } from '@/infrastructure/backend/env';
import { requireFirebase } from '@/infrastructure/backend/firebase';

type Action = 'follow-ups' | 'converse' | 'clarify' | 'draft' | 'understand';

/** The codes the AI Worker answers with, as the app's own problems. */
function problemOf(error: { code?: unknown; resetsOn?: unknown } | undefined): EngineError {
  const code = error?.code;
  if (code === 'crisis') {
    return new EngineError('crisis');
  }
  if (code === 'free_replies_reached') {
    return new EngineError('free-replies');
  }
  if (code === 'free_limit_reached') {
    // The server's own date, used only if it's a real one; the app never works one out itself.
    const resetsOn =
      typeof error?.resetsOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(error.resetsOn)
        ? error.resetsOn
        : null;
    return new EngineError('free-limit', { resetsOn });
  }
  return new EngineError('unavailable');
}

/** Calls the AI Worker as the signed-in person. Their Firebase ID token proves who they are. */
export async function callWorker(path: string, body: object): Promise<Response> {
  const user = requireFirebase().auth.currentUser;
  if (!user || !env.aiUrl) {
    throw new EngineError('unavailable');
  }
  return fetch(`${env.aiUrl}${path}`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${await user.getIdToken()}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

/**
 * Talks to the AI Worker (worker/), which calls the AI with the API key kept on the server.
 * Every failure becomes an EngineError, so the guide can answer it calmly.
 */
async function invoke<Schema extends z.ZodType>(
  action: Action,
  payload: object,
  schema: Schema,
): Promise<z.infer<Schema>> {
  let response: Response;
  try {
    response = await callWorker('/reflect', { action, ...payload });
  } catch (error) {
    throw error instanceof EngineError ? error : new EngineError('unavailable');
  }
  const body = (await response.json().catch(() => null)) as {
    error?: { code?: string; resetsOn?: unknown };
  } | null;
  if (!response.ok) {
    throw problemOf(body?.error);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new EngineError('unavailable');
  }
  return parsed.data;
}

// Emails, phone numbers and chat names are removed on the phone, before anything is sent.
export const remoteEngine: ReflectionEngine = {
  kind: 'remote',
  followUps: ({ text, sessionId }) =>
    invoke('follow-ups', { text: maskSensitive(text), sessionId }, followUpsSchema),
  converse: ({ turns, supportMode, sessionId }) =>
    invoke(
      'converse',
      {
        turns: turns.map(({ from, text }) => ({ from, text: maskSensitive(text) })),
        supportMode,
        sessionId,
      },
      guideReplySchema,
    ),
  clarify: ({ text, answers, supportMode, sessionId }) =>
    invoke(
      'clarify',
      {
        supportMode,
        sessionId,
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
