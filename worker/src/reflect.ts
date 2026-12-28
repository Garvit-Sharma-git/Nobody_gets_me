/**
 * The `reflect` function's four actions. Each one checks the person's words for a crisis before
 * anything else, then asks the AI, then holds the answer to the app's contract and tone rules.
 * Ported from the FastAPI server's server/app/reflect.py; runs on Cloudflare Workers.
 */
import type { z } from 'zod';

import { ask, type Effort } from './ai.js';
import {
  aiClarity,
  aiConverse,
  aiDraft,
  aiFollowUps,
  aiUnderstanding,
  type ClarityResponse,
  type ConverseResponse,
  type DraftResponse,
  type FollowUpsResponse,
  type ReflectRequest,
  type RequestOf,
  type SupportMode,
  type UnderstandResponse,
} from './contract.js';
import { aiUnavailable, crisis } from './errors.js';
import * as prompts from './prompts.js';
import { createMasker, type Masker } from './shared/mask.js';
import { detectSafetyConcern } from './shared/safety.js';
import { breaksTone } from './shared/tone.js';
import * as usage from './usage.js';

/** Added to the request when an answer broke the tone rules. Exported for `evals/`. */
export const TRY_AGAIN =
  '\n\nAn earlier answer labeled someone, judged them or told them what to do. Follow the tone rules exactly this time.';

/** Everything in a request that the person wrote. */
function personsWords(request: ReflectRequest): string[] {
  switch (request.action) {
    case 'follow-ups':
      return [request.text];
    case 'converse':
      return request.turns.filter((turn) => turn.from === 'you').map((turn) => turn.text);
    case 'clarify':
      return [request.text, ...request.answers.map((pair) => pair.answer)].filter(Boolean);
    case 'draft':
      return [request.draft, ...(request.nextStep?.note ? [request.nextStep.note] : [])];
    case 'understand':
      return [request.reply];
  }
}

/** Answers with the support screen, before anything else, when the person's words show a crisis. */
export function stopForCrisis(request: ReflectRequest): void {
  const words = personsWords(request);
  if ([...words, words.join('\n')].some((text) => detectSafetyConcern(text) === 'crisis')) {
    throw crisis();
  }
}

/** Everything in a request that could name someone: the person's words, and the guide's. */
function textsIn(request: ReflectRequest): string[] {
  switch (request.action) {
    case 'converse':
      return request.turns.map((turn) => turn.text);
    case 'clarify':
      return [request.text, ...request.answers.flatMap((pair) => [pair.question, pair.answer])];
    case 'understand':
      return [...request.perspectives, request.reply];
    default:
      return personsWords(request);
  }
}

/** Length as the app counts it, in UTF-16 code units, so an emoji is two or more. */
function shorten(text: string, limit: number): string {
  let trimmed = text.trim();
  if (trimmed.length <= limit) {
    return trimmed;
  }
  trimmed = trimmed.slice(0, limit - 1);
  // Never cut an emoji in half.
  if (/[\uD800-\uDBFF]$/.test(trimmed)) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trimEnd()}…`;
}

const lines = (texts: string[], count: number) =>
  texts
    .filter((text) => text.trim())
    .map((text) => shorten(text, 200))
    .slice(0, count);

const unique = <T>(items: T[], count: number) => [...new Set(items)].slice(0, count);

const escapeTag = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * The person's words, with personal details hidden, in a tag they can't close themselves.
 * Exported for `evals/`.
 */
export const tag = (masker: Masker, name: string, text: string) =>
  `<${name}>\n${escapeTag(masker.mask(text))}\n</${name}>`;

const plain = (text: string) =>
  text
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/^[\s.!?…"“”]+|[\s.!?…"“”]+$/g, '')
    .toLowerCase();

export class Reflect {
  constructor(
    private readonly db: D1Database,
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  async handle(uid: string, request: ReflectRequest): Promise<unknown> {
    // First, so help is never held back by a limit, a plan or an outage.
    stopForCrisis(request);
    await usage.limitRequests(this.db, uid);
    // The app has already done this, so there's usually nothing left to find.
    const masker = createMasker(textsIn(request));
    if (!(await usage.isPlus(this.db, uid))) {
      return this.onTrial(uid, request, masker);
    }
    switch (request.action) {
      case 'follow-ups':
        await usage.checkCanStart(this.db, uid);
        return this.followUps(request, masker);
      case 'converse':
        // A new conversation can't start once the month's free sessions are used.
        if (request.turns.filter((turn) => turn.from === 'you').length === 1) {
          await usage.checkCanStart(this.db, uid);
        }
        return this.converse(request, masker);
      case 'clarify':
        return this.countedClarify(uid, request, masker);
      case 'draft':
        return this.draft(request, masker);
      case 'understand':
        return this.understand(request, masker);
    }
  }

  /**
   * A free account's request, within its trial: a session starts the first time the AI answers
   * in it, and takes one of the trial's sessions; each has up to eight replies, then its card.
   * Every request also counts toward the account's ceiling. A session whose first turn the AI
   * couldn't answer is given back.
   */
  private async onTrial(uid: string, request: ReflectRequest, masker: Masker): Promise<unknown> {
    await usage.useFreeRequest(this.db, uid);
    const inSession =
      request.action === 'converse' ||
      request.action === 'clarify' ||
      request.action === 'follow-ups';
    if (!inSession) {
      return request.action === 'draft'
        ? this.draft(request, masker)
        : this.understand(request, masker);
    }
    const sessionId = request.sessionId ?? crypto.randomUUID();
    const started = await usage.trialTurn(
      this.db,
      uid,
      sessionId,
      request.action === 'clarify' ? 'card' : 'reply',
    );
    try {
      switch (request.action) {
        case 'converse':
          return await this.converse(request, masker);
        case 'clarify':
          return await this.clarify(request, masker);
        case 'follow-ups':
          return await this.followUps(request, masker);
      }
    } catch (error) {
      if (started) {
        await usage.giveBackTrial(this.db, uid, sessionId);
      }
      throw error;
    }
  }

  /**
   * Asks, and asks once more if the answer breaks the tone rules. For a request that's part of a
   * session, `mode` puts how the person likes to be helped into the system prompt, ahead of the
   * task; the tone and safety rules come before it and always win. The answer comes back with names restored.
   */
  private async ask<Shape extends z.ZodType<{ safety: string }>>(
    masker: Masker,
    task: string,
    content: string,
    shape: Shape,
    breaks: (answer: z.infer<Shape>) => boolean,
    effort: Effort = 'low',
    mode?: SupportMode,
  ): Promise<z.infer<Shape>> {
    const system = mode ? `${prompts.supportModeContext(mode)}\n${task}` : task;
    for (const attempt of [content, content + TRY_AGAIN]) {
      const result = await ask(this.apiKey, this.model, system, attempt, shape, effort);
      if (result.safety === 'crisis') {
        throw crisis();
      }
      if (!breaks(result)) {
        return masker.restore(result);
      }
    }
    throw aiUnavailable();
  }

  private async followUps(
    request: RequestOf<'follow-ups'>,
    masker: Masker,
  ): Promise<FollowUpsResponse> {
    const result = await this.ask(
      masker,
      prompts.FOLLOW_UPS,
      tag(masker, 'shared', request.text),
      aiFollowUps,
      (it) =>
        breaksTone(
          it.questions.flatMap((q) => [q.text, q.why]),
          [],
          '',
        ),
    );
    return {
      questions: result.questions
        .filter((q) => q.text.trim())
        .map((q) => ({ text: shorten(q.text, 200), why: shorten(q.why, 120) }))
        .slice(0, 2),
    };
  }

  /** The guide's next turn while talking it through, and whether to offer the card. */
  private async converse(
    request: RequestOf<'converse'>,
    masker: Masker,
  ): Promise<ConverseResponse> {
    const content = request.turns.map((turn) => tag(masker, turn.from, turn.text)).join('\n');
    const result = await this.ask(
      masker,
      prompts.CONVERSE,
      content,
      aiConverse,
      // The guide's turn is the app speaking, so labels and verdicts never pass.
      (it) => breaksTone([it.reply], [], ''),
      'low',
      request.supportMode,
    );
    const reply = shorten(result.reply, 600);
    if (!reply) {
      throw aiUnavailable();
    }
    return { reply, offerCard: result.offer_card };
  }

  private async countedClarify(uid: string, request: RequestOf<'clarify'>, masker: Masker) {
    let month: string | null = null;
    if (!(await usage.alreadyCounted(this.db, uid, request.sessionId))) {
      month = await usage.countSession(this.db, uid);
    }
    try {
      const clarity = await this.clarify(request, masker);
      await usage.rememberCounted(this.db, uid, request.sessionId);
      return clarity;
    } catch (error) {
      if (month) {
        await usage.giveBack(this.db, uid, month);
      }
      throw error;
    }
  }

  private async clarify(request: RequestOf<'clarify'>, masker: Masker): Promise<ClarityResponse> {
    const words = personsWords(request).join('\n');
    const answers = request.answers
      .filter((pair) => pair.answer.trim())
      .map(
        (pair) =>
          `${tag(masker, 'question', pair.question)}\n${tag(masker, 'answer', pair.answer)}`,
      );
    const result = await this.ask(
      masker,
      prompts.CLARIFY,
      [tag(masker, 'shared', request.text), ...answers].join('\n'),
      aiClarity,
      (it) =>
        breaksTone(
          [it.title, ...it.unknowns, ...it.perspectives, it.honest_question, it.reflection],
          [it.summary, ...it.facts, ...it.assumptions.map((a) => a.text)],
          words,
        ),
      'medium',
      request.supportMode,
    );
    // The patterns have the last word: the AI can add a concern but never remove one.
    const abuse = result.safety === 'abuse' || detectSafetyConcern(words) === 'abuse';
    const title = result.title.trim();
    const summary = result.summary.trim();
    const question = result.honest_question.trim();
    if (!title || !summary || !question) {
      throw aiUnavailable();
    }
    return {
      title: shorten(title, 60),
      summary: shorten(summary, 240),
      topic: result.topic,
      feelings: unique(result.feelings, 3),
      needs: unique(result.needs, 3),
      facts: lines(result.facts, 6),
      assumptions: result.assumptions
        .filter((a) => a.text.trim())
        .map((a) => ({ text: shorten(a.text, 200), trap: this.trap(a.trap, words, masker) }))
        .slice(0, 6),
      unknowns: lines(result.unknowns, 4),
      perspectives: abuse ? [] : lines(result.perspectives, 3),
      honestQuestion: shorten(question, 200),
      concern: abuse ? 'abuse' : null,
      reflection: shorten(result.reflection, 200),
    };
  }

  /** A thinking habit must quote the person. If the quote isn't theirs, it's dropped. */
  private trap(
    trap: z.infer<typeof aiClarity>['assumptions'][number]['trap'],
    words: string,
    masker: Masker,
  ): ClarityResponse['assumptions'][number]['trap'] {
    if (!trap || !plain(trap.quote)) {
      return null;
    }
    // Compared as the AI saw it too, because a full name comes back as a first name.
    const theirs = [words, masker.mask(words)].map(plain);
    const quotes = [trap.quote, masker.mask(trap.quote)].map(plain);
    return theirs.some((text, index) => text.includes(quotes[index]))
      ? { id: trap.id, quote: trap.quote.trim() }
      : null;
  }

  private async draft(request: RequestOf<'draft'>, masker: Masker): Promise<DraftResponse> {
    let content = `Style: ${request.style}\n${tag(masker, 'draft', request.draft)}`;
    if (request.nextStep) {
      content += `\nTheir chosen next step: ${request.nextStep.kind}`;
      if (request.nextStep.note.trim()) {
        content += `\n${tag(masker, 'note', request.nextStep.note)}`;
      }
    }
    // The message is the person speaking; only the tip is the app.
    const result = await this.ask(masker, prompts.DRAFT, content, aiDraft, (it) =>
      breaksTone([it.tip], [it.message], request.draft),
    );
    if (!result.message.trim()) {
      throw aiUnavailable();
    }
    return { message: shorten(result.message, 1000), tip: shorten(result.tip, 160) };
  }

  private async understand(
    request: RequestOf<'understand'>,
    masker: Masker,
  ): Promise<UnderstandResponse> {
    const content = [`Step: ${request.step}`];
    if (request.step === 'feelings') {
      content.push(`Feelings shown: ${request.feelings.join(', ') || 'none'}`);
      content.push(`Needs shown: ${request.needs.join(', ') || 'none'}`);
    }
    if (request.step === 'perspectives') {
      content.push(
        tag(
          masker,
          'perspectives',
          request.perspectives.map((text, index) => `${index + 1}. ${text}`).join('\n'),
        ),
      );
    }
    content.push(tag(masker, 'reply', request.reply));
    const heard = await this.ask(
      masker,
      prompts.UNDERSTAND,
      content.join('\n'),
      aiUnderstanding,
      (it) => breaksTone([], it.add ? [it.add.text] : [], request.reply),
      'low',
      request.supportMode,
    );

    // Only what this step asked about counts, so a stray field can't change something else.
    const answer: UnderstandResponse = {
      agrees: heard.agrees,
      feelings: null,
      needs: null,
      add: null,
      perspective: null,
      nextStep: null,
    };
    switch (request.step) {
      case 'feelings':
        answer.feelings = heard.feelings ? unique(heard.feelings, 3) : null;
        answer.needs = heard.needs ? unique(heard.needs, 3) : null;
        break;
      case 'sort':
        if (heard.add?.text.trim()) {
          answer.add = { side: heard.add.side, text: shorten(heard.add.text, 200) };
        }
        break;
      case 'perspectives':
        if (
          heard.perspective &&
          heard.perspective >= 1 &&
          heard.perspective <= request.perspectives.length
        ) {
          answer.perspective = heard.perspective - 1;
        }
        break;
      case 'next-step':
        if (heard.next_step) {
          answer.nextStep = {
            kind: heard.next_step.kind,
            note: shorten(heard.next_step.note, 140),
          };
        }
        break;
    }
    return answer;
  }
}
