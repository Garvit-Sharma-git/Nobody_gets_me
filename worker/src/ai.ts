/**
 * The only place that talks to the AI provider. Errors leave here without their message,
 * because it can contain what someone wrote.
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

import { aiNotConfigured, aiUnavailable } from './errors.js';
import { TONE } from './prompts.js';

export type Effort = 'low' | 'medium' | 'high';

/** DeepSeek's fast model, by the owner's choice. Set AI_MODEL in wrangler.jsonc to change it. */
export const DEFAULT_MODEL = 'deepseek-flash';

/** Models whose name starts with `deepseek` go to DeepSeek; the rest to Anthropic. */
export const isDeepSeek = (model: string) => model.startsWith('deepseek');

const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';
/** How hard DeepSeek thinks. Off for quick turns, so a call doesn't wait. */
const DEEPSEEK_THINKING: Record<Effort, object> = {
  low: { thinking: { type: 'disabled' } },
  medium: { reasoning_effort: 'low' },
  high: { reasoning_effort: 'high' },
};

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

/**
 * DeepSeek has no structured output, only JSON mode, so the shape is described in the prompt and
 * the answer is checked against it here.
 */
async function askDeepSeek<Shape extends z.ZodType>(
  apiKey: string,
  model: string,
  task: string,
  content: string,
  shape: Shape,
  effort: Effort,
): Promise<z.infer<Shape>> {
  const schema = JSON.stringify(z.toJSONSchema(shape));
  let response: Response;
  try {
    response = await fetch(DEEPSEEK_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        max_tokens: 8000,
        ...DEEPSEEK_THINKING[effort],
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `${TONE}\n${task}\n\nAnswer with one JSON object only, matching this JSON Schema:\n${schema}`,
          },
          { role: 'user', content },
        ],
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (error) {
    warn('AI request failed', { kind: (error as Error)?.constructor?.name });
    throw aiUnavailable();
  }
  if (!response.ok) {
    warn('AI request failed', { status: response.status });
    throw aiUnavailable();
  }
  const body = (await response.json().catch(() => null)) as {
    choices?: { finish_reason?: string; message?: { content?: string } }[];
  } | null;
  const choice = body?.choices?.[0];
  if (choice?.finish_reason !== 'stop' || !choice.message?.content?.trim()) {
    warn('AI stopped early', { stopReason: choice?.finish_reason ?? null });
    throw aiUnavailable();
  }
  let json: unknown;
  try {
    json = JSON.parse(choice.message.content);
  } catch {
    warn('AI answer unusable', { kind: 'json' });
    throw aiUnavailable();
  }
  const parsed = shape.safeParse(json);
  if (!parsed.success) {
    // The paths only, never the values.
    warn('AI answer unusable', {
      kind: 'shape',
      paths: parsed.error.issues.map((issue) => issue.path.join('.')),
    });
    throw aiUnavailable();
  }
  return parsed.data;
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
  if (isDeepSeek(model)) {
    return askDeepSeek(apiKey, model, task, content, shape, effort);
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
