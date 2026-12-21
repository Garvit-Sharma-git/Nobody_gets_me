import * as lines from '@/application/guide/guide-lines';
import {
  answerFor,
  clarifySession,
  type LayOutDeps,
  loadFollowUps,
  MovedOn,
} from '@/application/guide/lay-out';
import { EngineError } from '@/application/ports/reflection-engine';
import type { CallsState, CardsState, Port } from '@/application/ports/state';
import { buildReflection } from '@/domain/cards/build-reflection';
import { cardFromSession } from '@/domain/cards/clarity-card';
import type { ChatMessage, ChatStep, CheckStep } from '@/domain/clarity/types';
import { detectSafetyConcern } from '@/domain/safety/detect';

/**
 * The guide: one conversation that talks a situation through, step by step, the same way in
 * the chat and on a call. Each function returns what the guide says next, so the chat can show
 * it and a call can say it aloud.
 *
 * The steps follow the Clarity Session: what's on your mind, at most two follow-up questions,
 * feelings and needs, what you know and what you might be assuming, other ways to see it, and
 * the next step the person chooses. Every check can be answered in their own words, or skipped
 * past with a tap.
 */

/** Saying one of these to a follow-up question skips it. */
const SKIP = /^(skip|pass|next|i don['’]?t know|no idea|not sure|i['’]?d rather not say)[.!]?$/i;

/** Sent after the AI couldn't be reached, these mean "send what I said", not something new. */
const RETRY =
  /^(ok(ay)?[,.]?\s+)?((please\s+)?(try|send)(\s+(it|that))?(\s+again)?|again|retry|resend|ok(ay)?|hello|hey|hi)[\s.!?]*$/i;

export type GuideDeps = LayOutDeps & {
  cards: Port<Pick<CardsState, 'add'>>;
  calls: Port<Pick<CallsState, 'update'>>;
};

/** The guide for one conversation: the chat's, or a call's. */
export function createGuide(deps: GuideDeps) {
  const { cards, calls, engine } = deps;
  const session = deps.session.getState;

  function say(line: lines.GuideLine, step?: ChatStep): ChatMessage {
    return session().addMessage({ from: 'guide', ...line, ...(step ? { step } : {}) });
  }

  async function working<T>(task: () => Promise<T>): Promise<T> {
    const { conversation } = session();
    session().setBusy(true);
    try {
      return await answerFor(deps.session, task);
    } finally {
      // A conversation started since then keeps its own busy state.
      if (session().conversation === conversation) {
        session().setBusy(false);
      }
    }
  }

  /**
   * Says so when the AI can't be reached, and nothing at all in a conversation that's gone. The
   * server's own safety check comes first, as on the phone: crisis words it finds bring up help,
   * and a used-up month says so calmly, without offering plans mid-session.
   */
  async function attempt(task: () => Promise<ChatMessage[]>): Promise<ChatMessage[]> {
    try {
      return await task();
    } catch (error) {
      if (error instanceof MovedOn) {
        return [];
      }
      if (error instanceof EngineError && error.problem === 'crisis') {
        return support();
      }
      if (error instanceof EngineError && error.problem === 'free-limit') {
        return [say(lines.FREE_LIMIT)];
      }
      return [say(lines.OFFLINE)];
    }
  }

  /** Starts the conversation with "What's on your mind?". */
  function openConversation(): ChatMessage {
    session().setStage('share');
    return say(lines.OPENER);
  }

  function support(): ChatMessage[] {
    session().setStage('support');
    return [say(lines.SUPPORT, 'support')];
  }

  /** Lays the situation out, then reflects feelings and needs back first. */
  async function layOut(): Promise<ChatMessage[]> {
    await working(() => clarifySession(deps));
    const { clarity, feelings, needs } = session();
    if (!clarity) {
      return [];
    }
    const said: ChatMessage[] = [];
    if (clarity.concern) {
      said.push(say(lines.CONCERN, 'concern'));
    }
    session().setStage('feelings');
    said.push(say(lines.feelingsLine(clarity.reflection, feelings, needs), 'feelings'));
    return said;
  }

  function toSort(): ChatMessage[] {
    const { lines: sorted, clarity } = session();
    session().setStage('sort');
    return [
      say(lines.sortLine(sorted, clarity?.unknowns ?? [], clarity?.honestQuestion ?? ''), 'sort'),
    ];
  }

  function toNextStep(): ChatMessage[] {
    session().setStage('next-step');
    return [say(lines.NEXT_STEP, 'next-step')];
  }

  function toPerspectives(): ChatMessage[] {
    const perspectives = session().clarity?.perspectives ?? [];
    // Skipped when there are none, as when someone describes abuse or control.
    if (perspectives.length === 0) {
      return toNextStep();
    }
    session().setStage('perspectives');
    return [say(lines.perspectivesLine(perspectives), 'perspectives')];
  }

  function toCard(): ChatMessage[] {
    const state = session();
    if (!state.nextStep) {
      return [];
    }
    state.setStage('card');
    const card = cardFromSession(session());
    return [
      say(lines.chosenLine(state.nextStep)),
      ...(card ? [say(lines.cardLine(card), 'card')] : []),
    ];
  }

  async function askNext(): Promise<ChatMessage[]> {
    const state = session();
    const index = state.stage === 'follow-up' ? state.followUpIndex + 1 : 0;
    const question = state.followUps?.[index];
    if (!question) {
      return layOut();
    }
    state.setFollowUpIndex(index);
    state.setStage('follow-up');
    return [say(lines.followUpLine(question, index))];
  }

  /** "Looks right", "Continue", or a plain yes: on to the next step. */
  async function goOn(): Promise<ChatMessage[]> {
    if (session().busy) {
      return [];
    }
    switch (session().stage) {
      case 'feelings':
        return toSort();
      case 'sort':
        return toPerspectives();
      case 'perspectives':
        return toNextStep();
      case 'next-step':
        return toCard();
      default:
        return [];
    }
  }

  /** Skips the follow-up question being asked. The session works with partial context. */
  async function skipQuestion(): Promise<ChatMessage[]> {
    const state = session();
    if (state.stage !== 'follow-up' || state.busy) {
      return [];
    }
    const question = state.followUps?.[state.followUpIndex];
    if (question) {
      state.answer(question.id, '');
    }
    return attempt(askNext);
  }

  async function check(step: CheckStep, words: string): Promise<ChatMessage[]> {
    const before = session();
    const heard = await working(() =>
      engine.understand({
        step,
        reply: words,
        feelings: before.feelings,
        needs: before.needs,
        perspectives: before.clarity?.perspectives ?? [],
      }),
    );
    const state = session();
    switch (step) {
      case 'feelings':
        if (heard.feelings || heard.needs) {
          state.setFeelings(heard.feelings ?? state.feelings);
          state.setNeeds(heard.needs ?? state.needs);
          return [say(lines.feelingsUpdatedLine(session().feelings, session().needs))];
        }
        return heard.agrees ? toSort() : [say(lines.FEELINGS_UNCLEAR)];
      case 'sort':
        if (heard.add) {
          state.addLine(heard.add.side, heard.add.text);
          return [say(lines.addedLine(heard.add.side))];
        }
        return heard.agrees ? toPerspectives() : [say(lines.SORT_UNCLEAR)];
      case 'perspectives':
        if (heard.perspective !== null && state.clarity?.perspectives[heard.perspective]) {
          state.choosePerspective(heard.perspective);
          return [say(lines.PERSPECTIVE_PICKED), ...toNextStep()];
        }
        return heard.agrees ? toNextStep() : [say(lines.PERSPECTIVE_UNCLEAR)];
      case 'next-step':
        if (heard.nextStep) {
          state.setNextStep(heard.nextStep);
          return toCard();
        }
        if (state.nextStep) {
          // A step was already picked with a tap, so these are the person's words for it.
          state.setNextStep(
            heard.agrees ? state.nextStep : { ...state.nextStep, note: words.slice(0, 140) },
          );
          return toCard();
        }
        return [say(lines.NEXT_STEP_UNCLEAR)];
    }
  }

  /**
   * The person said or typed something. Crisis words are checked on the phone first, and bring
   * up help instead of anything else.
   */
  async function reply(text: string): Promise<ChatMessage[]> {
    const words = text.trim();
    const state = session();
    if (!words || state.busy || ['card', 'done', 'support'].includes(state.stage)) {
      return [];
    }
    state.addMessage({ from: 'you', text: words });
    if (detectSafetyConcern(words) === 'crisis') {
      return support();
    }
    // Named as soon as it's said, even after the situation is laid out.
    const named = nameConcern(words);
    const stage = session().stage;
    const said = await attempt(async () => {
      switch (stage) {
        case 'share': {
          if (!state.text || !RETRY.test(words)) {
            state.setShared(words);
          }
          const count = await working(() => loadFollowUps(deps));
          return count > 0 ? askNext() : layOut();
        }
        case 'follow-up': {
          const question = state.followUps?.[state.followUpIndex];
          // After an answer that didn't get through, "try again" sends that one.
          if (question && !(state.answers[question.id] && RETRY.test(words))) {
            state.answer(question.id, SKIP.test(words) ? '' : words);
          }
          return askNext();
        }
        default:
          // Naming a concern leaves out other ways to see it, so there's nothing to pick there.
          return named.length > 0 && stage === 'perspectives'
            ? toNextStep()
            : check(stage as CheckStep, words);
      }
    });
    return [...named, ...said];
  }

  /** Names abuse or control plainly, once, in a situation that's already laid out. */
  function nameConcern(words: string): ChatMessage[] {
    const { clarity } = session();
    if (!clarity || clarity.concern || detectSafetyConcern(words) !== 'abuse') {
      return [];
    }
    session().nameConcern();
    return [say(lines.CONCERN, 'concern')];
  }

  /**
   * Words the person typed somewhere other than the chat box, such as a reworded line or the
   * card's title. They get the same safety check as everything else.
   */
  function noticed(text: string): ChatMessage[] {
    if (['done', 'support'].includes(session().stage)) {
      return [];
    }
    return detectSafetyConcern(text) === 'crisis' ? support() : nameConcern(text);
  }

  /**
   * Picks up from words kept without a conversation, such as a call from before the guide talked
   * things through: what was shared, and any answers, then on to feelings.
   */
  async function resumeFrom(words: {
    callId: string;
    text: string;
    questions: { text: string; why: string }[];
    answers: string[];
  }): Promise<ChatMessage[]> {
    const state = session();
    state.begin(words.callId);
    openConversation();
    state.addMessage({ from: 'you', text: words.text });
    state.setShared(words.text);
    state.setFollowUps(words.questions);
    const followUps = session().followUps ?? [];
    followUps.forEach((question, index) => {
      say(lines.followUpLine(question, index));
      const answer = words.answers[index] ?? '';
      if (answer) {
        state.addMessage({ from: 'you', text: answer });
      }
      state.answer(question.id, answer);
    });
    if (followUps.length > 0) {
      state.setFollowUpIndex(followUps.length - 1);
      state.setStage('follow-up');
    }
    return attempt(layOut);
  }

  /** Saves the card, links it to the call it came from, and closes gently. */
  function saveCard(): ChatMessage[] {
    const state = session();
    if (state.stage !== 'card') {
      return [];
    }
    if (!state.savedId) {
      const reflection = buildReflection(state);
      if (!reflection) {
        return [];
      }
      cards.getState().add(reflection);
      state.markSaved(reflection.id);
      if (state.callId) {
        calls.getState().update(state.callId, { reflectionId: reflection.id });
      }
    }
    session().setStage('done');
    return [say(lines.DONE, 'done')];
  }

  function finishWithoutSaving(): ChatMessage[] {
    if (session().stage !== 'card') {
      return [];
    }
    session().setStage('done');
    return [say(lines.DONE, 'done')];
  }

  return {
    openConversation,
    reply,
    noticed,
    goOn,
    skipQuestion,
    saveCard,
    finishWithoutSaving,
    resumeFrom,
  };
}

export type Guide = ReturnType<typeof createGuide>;
