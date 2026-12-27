import { CALL_TIME_UP, CALL_TIME_UP_EARLY } from '@/application/guide/guide-lines';
import type { Guide } from '@/application/guide/guide';
import type { Hearing, SpeechListener, SpeechVoice } from '@/application/ports/speech';
import type { CallsState, Port, SessionState } from '@/application/ports/state';
import type { CallOpening, CallSession, CallVoice } from '@/domain/calls/types';
import type { ChatMessage } from '@/domain/clarity/types';
import { detectSafetyConcern } from '@/domain/safety/detect';
import { type SessionSnapshot, snapshotOf } from '@/domain/session/session';

export type CallPhase =
  /** Checking the microphone. */
  | 'starting'
  /** The guide is talking. */
  | 'speaking'
  /** The person's turn, spoken or typed. */
  | 'listening'
  /** Waiting for the AI. */
  | 'thinking'
  /**
   * Something went wrong: the voice couldn't say a line, or the answer didn't come. The call
   * waits, says so plainly, and offers to try again. No stand-in voice or reply.
   */
  | 'trouble'
  /** Crisis words came up: help is on screen and no more questions are asked. */
  | 'support'
  | 'ended';

/** How a call waits for the person, like a phone call: a pause ends their turn. */
export const CALL_TIMING = {
  /** A pause this long after speaking ends the person's turn. */
  pauseMs: 1800,
  /**
   * This long with nothing said, in a step from the earlier guide: a follow-up is skipped, or a
   * check carries on. In a talk, the call simply keeps listening, with no nudge.
   */
  quietMs: 9000,
  /** How long to wait for the recognizer's last words after stopping it. */
  graceMs: 1500,
  /**
   * The longest a line could take to say. Past it the call carries on, in case the phone never
   * says the voice has finished, such as after Siri cuts in.
   */
  longestLineMs: (text: string) => 10_000 + text.length * 150,
};

/** How quiet the guide gets with the speaker off, where the sound can't move to the earpiece. */
const QUIET_VOLUME = 0.4;

/** Recognizer errors that mean the phone can't listen on this call, so it carries on typed. */
const CANT_LISTEN = new Set([
  'not-allowed',
  'service-not-allowed',
  'audio-capture',
  'language-not-supported',
  'network',
]);

const join = (...parts: string[]) =>
  parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ');

const newCallId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export type CallDeps = {
  guide: Guide;
  /** The call's own conversation, so a chat in progress is never touched. */
  conversation: Port<SessionState>;
  calls: Port<CallsState>;
  listener: SpeechListener;
  voiceOut: SpeechVoice;
  /**
   * How long the call may last, in seconds: a free call's two minutes. Null for no limit. At the
   * limit the turn in progress finishes, then the call says so and lays out what was shared.
   */
  limitSeconds?: number | null;
};

/** What the call screen shows. */
export type CallView = {
  phase: CallPhase;
  guideLine: string;
  heard: string;
  /** False once the phone can't listen, and the person types instead. */
  voiceInput: boolean;
  /** What went wrong, while the phase is 'trouble'. */
  trouble: 'voice' | 'answer' | null;
  muted: boolean;
  speaker: boolean;
  /** How long the call may last, in seconds, or null for no limit. */
  limitSeconds: number | null;
};

/**
 * Runs one call: the guide talks the situation through out loud, a step at a time, as in the
 * chat. It asks what's on the person's mind and at most two follow-ups, reflects feelings and
 * needs, separates what's known from what's assumed, offers other ways to see it, and asks which
 * next step feels right. A pause ends the person's turn, as on a phone call. Every line goes into
 * the call's transcript as it happens, and crisis words bring up help instead of anything else.
 */
export function createCall(deps: CallDeps, voice: CallVoice, opening: CallOpening = 'usual') {
  const { guide, listener, voiceOut } = deps;
  const calls = deps.calls.getState;
  const conversation = deps.conversation.getState;
  const callId = newCallId();

  let view: CallView = {
    phase: 'starting',
    guideLine: '',
    heard: '',
    voiceInput: true,
    muted: false,
    speaker: true,
    trouble: null,
    limitSeconds: deps.limitSeconds ?? null,
  };
  const watchers = new Set<() => void>();
  const show = (changes: Partial<CallView>) => {
    view = { ...view, ...changes };
    watchers.forEach((watcher) => watcher());
  };

  let ended = false;
  let canHear = true;
  let routed = false;
  let hearing: Hearing | null = null;
  // Words heard before a mute, kept when listening starts again.
  let before = '';
  let heardNow = '';
  let settled = true;
  let quickEnds = 0;
  // What "Try again" does while the call is in trouble.
  let retry: (() => void) | null = null;
  let pause: ReturnType<typeof setTimeout> | null = null;
  let quiet: ReturnType<typeof setTimeout> | null = null;
  let grace: ReturnType<typeof setTimeout> | null = null;
  // What the AI is answering right now, and the conversation from just before it.
  let answering: { words: string; before: SessionSnapshot } | null = null;
  // The call's time is up: it wraps up as soon as the turn in progress is done.
  let timeUp = false;
  let limit: ReturnType<typeof setTimeout> | null = null;

  const clearTimers = () => {
    if (pause) {
      clearTimeout(pause);
    }
    if (quiet) {
      clearTimeout(quiet);
    }
    if (grace) {
      clearTimeout(grace);
    }
    pause = null;
    quiet = null;
    grace = null;
  };

  const stopHearing = () => {
    hearing?.abort();
    hearing = null;
  };

  /** The call pauses on a problem, says what it is, and waits for "Try again" or End. */
  const inTrouble = (trouble: 'voice' | 'answer', again: () => void) => {
    if (ended) {
      return;
    }
    clearTimers();
    stopHearing();
    retry = again;
    show({ phase: 'trouble', trouble });
  };

  const say = (text: string, then: () => void, record = true) => {
    if (ended) {
      return;
    }
    clearTimers();
    show({ phase: 'speaking', guideLine: text, trouble: null });
    if (record) {
      calls().addLine(callId, { speaker: 'guide', text });
    }
    const volume = routed || view.speaker ? 1 : QUIET_VOLUME;
    let said = false;
    const done = () => {
      clearTimeout(tooLong);
      if (!said && !ended) {
        said = true;
        then();
      }
    };
    // The voice couldn't say it: the line stays on screen, and the person can hear it again.
    const failed = () => {
      clearTimeout(tooLong);
      if (!said && !ended) {
        said = true;
        inTrouble('voice', () => say(text, then, false));
      }
    };
    const tooLong = setTimeout(() => {
      if (!said && !ended) {
        voiceOut.stopSpeaking();
        done();
      }
    }, CALL_TIMING.longestLineMs(text));
    voiceOut.speakAs(voice, text, done, volume, failed).catch(failed);
  };

  /** Says the guide's new messages in order, then carries on. */
  const speakAll = (messages: ChatMessage[], then: () => void) => {
    const queue = messages.filter((message) => message.from === 'guide');
    const next = () => {
      const message = queue.shift();
      if (!message) {
        then();
        return;
      }
      say(message.spoken ?? message.text, next);
    };
    next();
  };

  /** After the guide has spoken: the person's turn, or the end of the call once the card is ready. */
  const carryOn = () => {
    const stage = conversation().stage;
    if (stage === 'support') {
      show({ phase: 'support' });
      return;
    }
    if (stage === 'card') {
      endCall();
      return;
    }
    if (timeUp) {
      wrapUp();
      return;
    }
    void startTurn();
  };

  /**
   * The call's time is up. With something talked through, the guide says so and lays it out on a
   * card, and the call ends there; otherwise it says so and ends, and the chat can pick it up.
   */
  const wrapUp = () => {
    if (ended) {
      return;
    }
    clearTimers();
    stopHearing();
    settled = true;
    if (conversation().stage !== 'talk') {
      say(CALL_TIME_UP_EARLY.spoken ?? CALL_TIME_UP_EARLY.text, endCall);
      return;
    }
    say(CALL_TIME_UP.spoken ?? CALL_TIME_UP.text, () => {
      show({ phase: 'thinking' });
      guide
        .makeCard()
        .then((said) => speakAll(said, carryOn))
        .catch(() => endCall());
    });
  };

  /**
   * The limit arrives: help on screen and a call already ending are left alone; the person's
   * words, once they pause, still get their answer first; anything else wraps up now.
   */
  const onTimeUp = () => {
    limit = null;
    if (ended || view.phase === 'support') {
      return;
    }
    timeUp = true;
    if (view.phase === 'listening' && (!heardNow || view.muted)) {
      wrapUp();
    }
  };

  const typeFromNowOn = () => {
    stopHearing();
    clearTimers();
    canHear = false;
    show({ voiceInput: false, muted: false });
    calls().update(callId, { input: 'typed' });
    // What was heard before the phone stopped listening still counts.
    void respond(heardNow);
  };

  const armPause = () => {
    if (pause) {
      clearTimeout(pause);
    }
    if (quiet) {
      clearTimeout(quiet);
      quiet = null;
    }
    if (heardNow) {
      pause = setTimeout(endTurn, CALL_TIMING.pauseMs);
    }
  };

  const armQuiet = () => {
    if (quiet) {
      clearTimeout(quiet);
    }
    const stage = conversation().stage;
    // In a talk, quiet is fine: the call keeps listening, with no nudge.
    if (
      stage !== 'follow-up' &&
      stage !== 'feelings' &&
      stage !== 'sort' &&
      stage !== 'perspectives'
    ) {
      quiet = null;
      return;
    }
    quiet = setTimeout(() => {
      quiet = null;
      if (settled || ended || view.muted || heardNow) {
        return;
      }
      settled = true;
      stopHearing();
      // A step from the earlier guide: a follow-up nobody answered is skipped, and a quiet check
      // carries on. Every step can be changed later in the chat.
      const next = stage === 'follow-up' ? guide.skipQuestion() : guide.goOn();
      next
        .then((said) => speakAll(said, carryOn))
        .catch(() => inTrouble('answer', () => void startTurn()));
    }, CALL_TIMING.quietMs);
  };

  const hear = async () => {
    if (ended || settled || view.muted || !canHear || hearing) {
      return;
    }
    const current = await listener.listen({
      onText: (text) => {
        heardNow = join(before, text);
        show({ heard: heardNow });
        armPause();
      },
      onEnd: (text, quick) => heardEnd(join(before, text), quick),
      onError: (code) => {
        if (CANT_LISTEN.has(code)) {
          typeFromNowOn();
        }
      },
    });
    if (!current) {
      if (!ended) {
        typeFromNowOn();
      }
      return;
    }
    if (ended || settled || view.muted) {
      current.abort();
      return;
    }
    hearing = current;
    if (heardNow) {
      // Back from a mute with something already said: time to add to it, then it's answered.
      pause = setTimeout(endTurn, CALL_TIMING.quietMs);
    } else {
      armQuiet();
    }
  };

  const listenAgain = async () => {
    await hear();
    if (!ended) {
      show({ phase: 'listening' });
    }
  };

  const startTurn = async () => {
    if (ended) {
      return;
    }
    before = '';
    heardNow = '';
    show({ heard: '' });
    settled = false;
    quickEnds = 0;
    // "Your turn" shows once the phone is really listening.
    await listenAgain();
  };

  /** The person paused: stop listening, keep their words, and answer. */
  const endTurn = () => {
    clearTimers();
    const current = hearing;
    if (!current) {
      void respond(heardNow);
      return;
    }
    current.stop();
    // Some phones never send their last words after stopping, so don't wait forever.
    grace = setTimeout(() => void respond(heardNow), CALL_TIMING.graceMs);
  };

  const heardEnd = (text: string, quick: boolean) => {
    hearing = null;
    if (ended || settled) {
      return;
    }
    if (view.muted) {
      before = text;
      return;
    }
    if (text) {
      void respond(text);
      return;
    }
    // The phone stopped listening on its own with nothing said: listen again, unless it keeps
    // stopping straight away.
    quickEnds = quick ? quickEnds + 1 : 0;
    if (quickEnds >= 3) {
      typeFromNowOn();
      return;
    }
    void hear();
  };

  const respond = async (text: string) => {
    if (settled || ended) {
      return;
    }
    const words = text.trim();
    if (!words) {
      return;
    }
    settled = true;
    clearTimers();
    stopHearing();
    show({ heard: '' });
    calls().addLine(callId, { speaker: 'you', text: words });
    show({ phase: 'thinking' });
    answering = { words, before: snapshotOf(conversation()) };
    let said: ChatMessage[];
    try {
      said = await guide.reply(words);
    } catch {
      // Not the AI saying it can't be reached (the guide says that itself), but something
      // unexpected. The call says so, and the person can say it again.
      answering = null;
      inTrouble('answer', () => void startTurn());
      return;
    }
    answering = null;
    if (ended) {
      return;
    }
    if (conversation().stage === 'support') {
      calls().update(callId, { concern: 'crisis' });
    }
    speakAll(said, carryOn);
  };

  const toggleMute = () => {
    const next = !view.muted;
    show({ muted: next });
    if (next) {
      clearTimers();
      before = heardNow;
      stopHearing();
    } else {
      void hear();
    }
  };

  const toggleSpeaker = () => {
    const next = !view.speaker;
    show({ speaker: next });
    routed = listener.routeAudio(next);
  };

  const endCall = () => {
    if (ended) {
      return;
    }
    ended = true;
    clearTimers();
    if (limit) {
      clearTimeout(limit);
      limit = null;
    }
    voiceOut.stopSpeaking();
    stopHearing();
    // Words heard before the call was ended still belong in its transcript, and get their
    // answer in the chat.
    const unsaid = settled ? '' : heardNow.trim();
    settled = true;
    if (unsaid) {
      calls().addLine(callId, { speaker: 'you', text: unsaid });
      if (detectSafetyConcern(unsaid) === 'crisis') {
        calls().update(callId, { concern: 'crisis' });
      }
    }
    // Ended while the AI was still answering: those words get their answer in the chat instead.
    const waiting = answering;
    const state = waiting?.before ?? conversation();
    const words: CallSession | null = state.text
      ? {
          text: state.text,
          questions: (state.followUps ?? []).map(({ text, why }) => ({ text, why })),
          answers: (state.followUps ?? []).map((question) => state.answers[question.id] ?? ''),
        }
      : null;
    calls().update(callId, {
      session: words,
      snapshot: waiting?.before ?? snapshotOf(conversation()),
      pending:
        waiting?.words ?? (unsaid && detectSafetyConcern(unsaid) !== 'crisis' ? unsaid : null),
    });
    if (conversation().busy) {
      // Nothing is waiting for that answer now, so it must not count as a session.
      conversation().reset();
    }
    calls().finish(callId);
    listener.releaseAudio();
    if (view.phase !== 'support') {
      show({ phase: 'ended' });
    }
  };

  const start = async () => {
    conversation().begin(callId);
    calls().begin({
      id: callId,
      startedAt: new Date().toISOString(),
      endedAt: null,
      voice: voice.style,
      gender: voice.gender,
      input: 'voice',
      lines: [],
      concern: null,
      session: null,
      snapshot: null,
      pending: null,
      reflectionId: null,
    });
    const ready = (await listener.canListen()) && (await listener.allowListening());
    // Ended while the phone was asking for the microphone.
    if (ended) {
      return;
    }
    canHear = ready;
    show({ voiceInput: ready });
    if (!ready) {
      calls().update(callId, { input: 'typed' });
    }
    routed = listener.routeAudio(view.speaker);
    if (view.limitSeconds) {
      limit = setTimeout(onTimeUp, view.limitSeconds * 1000);
    }
    speakAll([guide.openConversation(opening)], () => void startTurn());
  };

  return {
    callId,
    view: () => view,
    /** Calls back after every change to the view. Returns a way to stop. */
    watch: (watcher: () => void) => {
      watchers.add(watcher);
      return () => {
        watchers.delete(watcher);
      };
    },
    start: () => void start().catch(() => inTrouble('answer', () => void startTurn())),
    /** "Try again" after something went wrong. */
    retry: () => {
      const again = retry;
      retry = null;
      if (again && !ended && view.phase === 'trouble') {
        again();
      }
    },
    /** Typed words, where the phone can't listen. */
    submit: (text: string) => void respond(text),
    toggleMute,
    toggleSpeaker,
    end: endCall,
    /** Ends the call if it's still going, and clears its conversation from memory. */
    leave: () => {
      endCall();
      conversation().reset();
    },
  };
}

export type CallController = ReturnType<typeof createCall>;
