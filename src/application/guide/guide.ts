import * as lines from '@/application/guide/guide-lines';
import { answerFor, clarifySession, type LayOutDeps, MovedOn } from '@/application/guide/lay-out';
import { EngineError } from '@/application/ports/reflection-engine';
import type { CallsState, CardsState, Port } from '@/application/ports/state';
import type { CallOpening } from '@/domain/calls/types';
import { buildReflection } from '@/domain/cards/build-reflection';
import { cardFromSession } from '@/domain/cards/clarity-card';
import type { ChatMessage, ChatStep, CheckStep } from '@/domain/clarity/types';
import { DEFAULT_SUPPORT_MODE, type SupportMode, supportModeOf } from '@/domain/onboarding/types';
import { detectSafetyConcern } from '@/domain/safety/detect';
import { FRESH_AFTER_MS, lastActivity, turnsOf } from '@/domain/session/session';

/**
 * The guide: one conversation that talks a situation through, the same way in the chat and on
 * a call. Each function returns what the guide says next, so the chat can show it and a call can
 * say it aloud.
 *
 * It starts with what's on the person's mind, then talks it through like a person would, one
 * gentle turn at a time: what they might be feeling and needing, what they know and what they
 * might be guessing, other ways to see it, and what they might do. When things seem clear, or
 * after a long talk, it offers to put it all on a Clarity Card; the person decides, and can ask
 * for the card at any point. The card is laid out from the whole conversation, for them to edit.
 *
 * The step-by-step checks further down are from the earlier guide, kept so a conversation saved
 * that way still opens where it left off.
 */

/** Saying one of these to a follow-up question skips it. */
const SKIP = /^(skip|pass|next|i don['’]?t know|no idea|not sure|i['’]?d rather not say)[.!]?$/i;

/** Sent after the AI couldn't be reached, these mean "send what I said", not something new. */
const RETRY =
  /^(ok(ay)?[,.]?\s+)?((please\s+)?(try|send)(\s+(it|that))?(\s+again)?|again|retry|resend|ok(ay)?|hello|hey|hi)[\s.!?]*$/i;

/** After about this many replies, the guide offers the card each time, gently. It never ends the talk. */
export const OFFER_AFTER = 8;

/** Right after the guide offers the card, these mean "yes, make it". */
const YES =
  /^(yes|yeah|yep|yup|sure|ok(ay)?|please|go ahead|do it|let['’]?s (do it|see it)|i['’]?m ready|ready)\b[^?]{0,40}$/i;
/** Asking for the card in so many words, at any point. */
const WANTS_CARD = /\b(make|show|give|create|put)\b[^.!?\n]{0,30}\bcard\b/i;

export type GuideDeps = LayOutDeps & {
  cards: Port<Pick<CardsState, 'add'>>;
  calls: Port<Pick<CallsState, 'update'>>;
  /**
   * What helps the person most, from onboarding or Settings. A new session takes a copy, which
   * every turn of it follows, and which words its first question.
   */
  preferences?: Port<{ supportMode: SupportMode | null }>;
};

/** The guide for one conversation: the chat's, or a call's. */
export function createGuide(deps: GuideDeps) {
  const { cards, calls, engine } = deps;
  const session = deps.session.getState;
  /** What they've picked now, if it's a support mode at all. */
  const preferred = () => supportModeOf(deps.preferences?.getState().supportMode);

  /** A new session's copy of how they like to be helped. Changing it later starts with the next one. */
  function takeSupportMode(): void {
    session().setSupportMode(preferred() ?? DEFAULT_SUPPORT_MODE);
  }

  /**
   * The session's own support mode, for every request to the AI. A session from before support
   * modes takes its copy from the current preference, once, and keeps it.
   */
  function sessionMode(): SupportMode {
    const kept = supportModeOf(session().supportMode);
    if (kept) {
      return kept;
    }
    takeSupportMode();
    return supportModeOf(session().supportMode) ?? DEFAULT_SUPPORT_MODE;
  }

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
        // The server's count is the one that matters; the phone catches up, with its reset date.
        deps.plans.getState().markLimitReached?.(error.resetsOn ?? null);
        return [say(lines.FREE_LIMIT)];
      }
      return [say(lines.OFFLINE)];
    }
  }

  /**
   * Starts the conversation with "What's on your mind?", or the question for their support mode,
   * or, on the evening call, with how the day went.
   */
  function openConversation(opening: CallOpening = 'usual'): ChatMessage {
    session().setStage('share');
    takeSupportMode();
    return say(opening === 'evening' ? lines.EVENING_OPENER : lines.openerFor(preferred()));
  }

  /**
   * Someone opens the chat after a couple of hours without a word. If nothing was written, or the
   * chat was saved or finished, the guide starts afresh with a greeting for the time of day. If an
   * unsaved talk is still open, it asks whether to pick it up or start fresh, and the person
   * decides. Help on screen is never interrupted, and a recent chat is left as it is.
   */
  function welcome(now: Date): ChatMessage[] {
    const state = session();
    const last = lastActivity(state);
    if (
      state.busy ||
      state.stage === 'support' ||
      last === null ||
      now.getTime() - last < FRESH_AFTER_MS ||
      state.messages.at(-1)?.returning === 'ask'
    ) {
      return [];
    }
    const wrote = state.messages.some((message) => message.from === 'you');
    if (!wrote || state.savedId || state.stage === 'done') {
      return startFresh(now);
    }
    return [state.addMessage({ from: 'guide', ...lines.WELCOME_BACK, returning: 'ask' })];
  }

  /** A new conversation, opened with a greeting for the time of day. */
  function startFresh(now: Date): ChatMessage[] {
    session().reset();
    session().setStage('share');
    takeSupportMode();
    return [say(lines.freshOpener(now.getHours(), preferred()))];
  }

  /** The person chose to pick up where they left off. */
  function carryOn(): ChatMessage[] {
    if (session().messages.at(-1)?.returning !== 'ask') {
      return [];
    }
    return [session().addMessage({ from: 'guide', ...lines.CARRY_ON, returning: 'carry-on' })];
  }

  /** The guide's last turn before what the person just said. */
  function previousGuide(): ChatMessage | undefined {
    const { messages } = session();
    for (let index = messages.length - 2; index >= 0; index -= 1) {
      if (messages[index].from === 'guide') {
        return messages[index];
      }
    }
    return undefined;
  }

  /** The conversation as the AI reads it, without the app's own notes about connections. */
  function conversation() {
    const notes = [
      lines.OFFLINE.text,
      lines.FREE_LIMIT.text,
      lines.FREE_REPLIES_DONE.text,
      lines.CALL_TIME_UP.text,
    ];
    return turnsOf(session()).filter((turn) => !notes.includes(turn.text));
  }

  /** One turn of talking it through, and the offer of the card when the time seems right. */
  async function talk(words: string): Promise<ChatMessage[]> {
    const state = session();
    if (!state.text) {
      state.setShared(words);
    }
    if (WANTS_CARD.test(words) || (previousGuide()?.offersCard && YES.test(words))) {
      return makeCard();
    }
    let answer: Awaited<ReturnType<typeof engine.converse>>;
    try {
      answer = await working(() =>
        engine.converse({
          turns: conversation(),
          supportMode: sessionMode(),
          sessionId: session().sessionKey ?? undefined,
        }),
      );
    } catch (error) {
      // A free session has had all its replies: what's been shared goes on the card.
      if (error instanceof EngineError && error.problem === 'free-replies') {
        session().setStage('talk');
        return [say(lines.FREE_REPLIES_DONE), ...(await makeCard())];
      }
      throw error;
    }
    const { reply, offerCard } = answer;
    // Only once the AI has answered, so a first message that couldn't get through can be sent
    // again, or meet the free limit, as the start of a session. The server counts the session
    // here, so the phone does too.
    session().setStage('talk');
    if (!session().counted) {
      deps.plans.getState().recordSession();
      session().markCounted();
    }
    const said = [say({ text: reply })];
    const replies = session().messages.filter((message) => message.from === 'you').length;
    if (offerCard || replies >= OFFER_AFTER) {
      said.push(session().addMessage({ from: 'guide', ...lines.OFFER_CARD, offersCard: true }));
    }
    return said;
  }

  /**
   * Lays the whole conversation out on a Clarity Card. A next step goes on it only if the person
   * said what they'd do; otherwise they choose one on the card, or leave it.
   */
  async function makeCard(): Promise<ChatMessage[]> {
    const state = session();
    if (state.stage !== 'talk' || state.busy) {
      return [];
    }
    // Laid out first, so the request for the card stays the last thing in the conversation.
    sessionMode();
    await working(() => clarifySession(deps));
    const said: ChatMessage[] = [say(lines.MAKING_CARD)];
    const { clarity, feelings, needs, messages } = session();
    if (!clarity) {
      return said;
    }
    if (clarity.concern && !messages.some((message) => message.step === 'concern')) {
      said.push(say(lines.CONCERN, 'concern'));
    }
    // What they said after describing the situation: the first message is what happened, not
    // what they'll do about it.
    const theirs = messages
      .filter((message) => message.from === 'you')
      .slice(1)
      .slice(-4)
      .map((message) => message.text)
      .join('\n')
      .slice(0, 2000);
    if (!session().nextStep && theirs) {
      try {
        const heard = await working(() =>
          engine.understand({
            step: 'next-step',
            reply: theirs,
            feelings,
            needs,
            perspectives: clarity.perspectives,
            supportMode: sessionMode(),
          }),
        );
        if (heard.nextStep) {
          session().setNextStep(heard.nextStep);
        }
      } catch (error) {
        if (error instanceof MovedOn) {
          throw error;
        }
        // Not knowing their next step is fine: they can choose one on the card.
      }
    }
    session().setStage('card');
    const card = cardFromSession(session());
    if (card) {
      said.push(say(lines.cardLine(card), 'card'));
    }
    return said;
  }

  function support(): ChatMessage[] {
    session().setStage('support');
    return [say(lines.SUPPORT, 'support')];
  }

  /** Lays the situation out, then reflects feelings and needs back first. */
  async function layOut(): Promise<ChatMessage[]> {
    sessionMode();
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
        supportMode: sessionMode(),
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
        case 'share':
        case 'talk':
          return talk(words);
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

  /** Names abuse or control plainly, once, as soon as it's described. */
  function nameConcern(words: string): ChatMessage[] {
    const { clarity, messages } = session();
    if (detectSafetyConcern(words) !== 'abuse' || clarity?.concern) {
      return [];
    }
    if (clarity) {
      session().nameConcern();
    } else if (messages.some((message) => message.step === 'concern')) {
      return [];
    }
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
    welcome,
    startFresh,
    carryOn,
    reply,
    /** "Make my card": lays the conversation out now. */
    makeCard: () => attempt(makeCard),
    noticed,
    goOn,
    skipQuestion,
    saveCard,
    finishWithoutSaving,
    resumeFrom,
  };
}

export type Guide = ReturnType<typeof createGuide>;
