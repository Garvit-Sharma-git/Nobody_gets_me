/**
 * The only place that talks to the AI provider. Errors leave here without their message,
 * because it can contain what someone wrote.
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { z } from 'zod';

import { aiNotConfigured, aiUnavailable } from './errors.js';
import { TONE } from './prompts.js';

export type Effort = 'low' | 'medium' | 'high';

/** Claude Haiku 4.5 for now, to keep costs low. Set AI_MODEL in wrangler.jsonc to change it. */
export const DEFAULT_MODEL = 'claude-haiku-4-5';

/** Haiku 4.5 and Sonnet 4.5 reject the effort setting; newer models take it. */
const takesEffort = (model: string) => !/haiku-4-5|sonnet-4-5/.test(model);
/** The server-side refusal fallback is for Claude Opus 5 and newer, and Claude Fable. */
const takesFallbacks = (model: string) => /^claude-(opus-5|fable)/.test(model);

/** Logs the kind of a problem only, never a message, which could repeat what someone wrote. */
const warn = (what: string, details: Record<string, unknown>) =>
  console.warn(JSON.stringify({ what, ...details }));

let client: Anthropic | null = null;

function anthropic(apiKey: string): Anthropic {
  client ??= new Anthropic({ apiKey, timeout: 60_000, maxRetries: 1 });
  return client;
}

/** Asks the AI once, for an answer in `shape`. */
export async function ask<Shape extends z.ZodType>(
  apiKey: string,
  model: string,
  task: string,
  content: string,
  shape: Shape,
  effort: Effort,
): Promise<z.infer<Shape>> {
  if (!apiKey) {
    throw aiNotConfigured();
  }
  try {
    const response = await anthropic(apiKey).beta.messages.parse({
      model,
      max_tokens: 16_000,
      system: `${TONE}\n${task}`,
      messages: [{ role: 'user', content }],
      output_config: {
        format: betaZodOutputFormat(shape),
        ...(takesEffort(model) ? { effort } : {}),
      },
      // If a safety classifier declines, the provider retries on its recommended model.
      ...(takesFallbacks(model)
        ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
        : {}),
    });
    if (response.stop_reason !== 'end_turn' || response.parsed_output === null) {
      warn('AI stopped early', { stopReason: response.stop_reason });
      throw aiUnavailable();
    }
    return response.parsed_output as z.infer<Shape>;
  } catch (error) {
    if (error instanceof Anthropic.APIError) {
      warn('AI request failed', { kind: error.constructor.name, status: error.status });
      throw aiUnavailable();
    }
    if (error instanceof Error && error.name === 'ApiError') {
      throw error;
    }
    // A parse failure or anything else. Only its kind is logged, never its message.
    warn('AI answer unusable', { kind: (error as Error)?.constructor?.name });
    throw aiUnavailable();
  }
}
