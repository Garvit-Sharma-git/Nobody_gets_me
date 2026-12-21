import type { Guide } from '@/application/guide/guide';
import { CHECK_QUIET, NEXT_STEP_UNCLEAR, STILL_HERE } from '@/application/guide/guide-lines';
import type { Hearing, SpeechListener, SpeechVoice } from '@/application/ports/speech';
import type { CallsState, Port, SessionState } from '@/application/ports/state';
import type { CallOpening, CallSession, CallVoice } from '@/domain/calls/types';
import type { ChatMessage, Stage } from '@/domain/clarity/types';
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
  /** Crisis words came up: help is on screen and no more questions are asked. */
  | 'support'
  | 'ended';

/** How a call waits for the person, like a phone call: a pause ends their turn. */
export const CALL_TIMING = {
  /** A pause this long after speaking ends the person's turn. */
  pauseMs: 1800,
  /** This long with nothing said: a follow-up is skipped, or the person gently nudged once. */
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
};

/** What the call screen shows. */
export type CallView = {
  phase: CallPhase;
  guideLine: string;
  heard: string;
  /** False once the phone can't listen, and the person types instead. */
  voiceInput: boolean;
  muted: boolean;
  speaker: boolean;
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
  // The step the guide last gently prompted on, so a quiet person is prompted once per step.
  let prompted: Stage | null = null;
  let pause: ReturnType<typeof setTimeout> | null = null;
  let quiet: ReturnType<typeof setTimeout> | null = null;
  let grace: ReturnType<typeof setTimeout> | null = null;
  // What the AI is answering right now, and the conversation from just before it.
  let answering: { words: string; before: SessionSnapshot } | null = null;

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

  const say = (text: string, then: () => void) => {
    if (ended) {
      return;
    }
    clearTimers();
    show({ phase: 'speaking', guideLine: text });
    calls().addLine(callId, { speaker: 'guide', text });
    const volume = routed || view.speaker ? 1 : QUIET_VOLUME;
    let said = false;
    const done = () => {
      clearTimeout(tooLong);
      if (!said && !ended) {
        said = true;
        then();
      }
    };
    const tooLong = setTimeout(() => {
      if (!said && !ended) {
        voiceOut.stopSpeaking();
        done();
      }
    }, CALL_TIMING.longestLineMs(text));
    void voiceOut.speakAs(voice, text, done, volume);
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
    void startTurn();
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
    quiet = setTimeout(() => {
      quiet = null;
      if (settled || ended || view.muted || heardNow) {
        return;
      }
      const stage = conversation().stage;
      if (stage === 'follow-up') {
        // A follow-up nobody answered is simply skipped.
        settled = true;
        stopHearing();
        void guide.skipQuestion().then((said) => speakAll(said, carryOn));
        return;
      }
      if (prompted !== stage) {
        prompted = stage;
        stopHearing();
        const nudge =
          stage === 'share' || stage === 'talk'
            ? STILL_HERE
            : stage === 'next-step'
              ? NEXT_STEP_UNCLEAR.text
              : CHECK_QUIET;
        say(nudge, () => void listenAgain());
        return;
      }
      if (stage === 'feelings' || stage === 'sort' || stage === 'perspectives') {
        // Still quiet after a nudge: carry on. Every step can be changed later in the chat.
        settled = true;
        stopHearing();
        void guide.goOn().then((said) => speakAll(said, carryOn));
      }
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
    const said = await guide.reply(words);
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
    start: () => void start(),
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
