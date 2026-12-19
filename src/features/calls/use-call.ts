import { useEffect, useRef, useState } from 'react';

import {
  allowListening,
  canListen,
  listen,
  releaseAudio,
  routeAudio,
  type Hearing,
} from '@/features/calls/listen';
import { useCallsStore } from '@/features/calls/store';
import type { CallSession, VoiceStyle } from '@/features/calls/types';
import { speakAs, stopSpeaking } from '@/features/calls/voices';
import { callGuide } from '@/features/reflect/guide';
import { CHECK_QUIET, NEXT_STEP_UNCLEAR, STILL_HERE } from '@/features/reflect/guide-lines';
import { detectSafetyConcern } from '@/features/reflect/safety';
import { callSessionStore, snapshotOf } from '@/features/reflect/session-store';
import type { ChatMessage, Stage } from '@/features/reflect/types';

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

/**
 * Runs one call: the guide talks the situation through out loud, a step at a time, as in the
 * chat. It asks what's on the person's mind and at most two follow-ups, reflects feelings and
 * needs, separates what's known from what's assumed, offers other ways to see it, and asks which
 * next step feels right. A pause ends the person's turn, as on a phone call. Every line goes into
 * the call's transcript as it happens, and crisis words bring up help instead of anything else.
 */
export function useCall(voice: VoiceStyle) {
  const [callId] = useState(newCallId);
  const [phase, setPhase] = useState<CallPhase>('starting');
  const [guideLine, setGuideLine] = useState('');
  const [heard, setHeard] = useState('');
  const [voiceInput, setVoiceInput] = useState(true);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [wrapped, setWrapped] = useState(false);

  const ended = useRef(false);
  const canHear = useRef(true);
  const mutedNow = useRef(false);
  const loud = useRef(true);
  const routed = useRef(false);
  const hearing = useRef<Hearing | null>(null);
  // Words heard before a mute, kept when listening starts again.
  const before = useRef('');
  const heardNow = useRef('');
  const settled = useRef(true);
  const quickEnds = useRef(0);
  // The step the guide last gently prompted on, so a quiet person is prompted once per step.
  const prompted = useRef<Stage | null>(null);
  const pause = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quiet = useRef<ReturnType<typeof setTimeout> | null>(null);

  const calls = useCallsStore.getState;
  const conversation = callSessionStore.getState;

  const clearTimers = () => {
    if (pause.current) {
      clearTimeout(pause.current);
    }
    if (quiet.current) {
      clearTimeout(quiet.current);
    }
    pause.current = null;
    quiet.current = null;
  };

  const stopHearing = () => {
    hearing.current?.abort();
    hearing.current = null;
  };

  const say = (text: string, then: () => void) => {
    if (ended.current) {
      return;
    }
    clearTimers();
    setPhase('speaking');
    setGuideLine(text);
    calls().addLine(callId, { speaker: 'guide', text });
    const volume = routed.current || loud.current ? 1 : QUIET_VOLUME;
    void speakAs(
      voice,
      text,
      () => {
        if (!ended.current) {
          then();
        }
      },
      volume,
    );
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
      setPhase('support');
      return;
    }
    if (stage === 'card') {
      setWrapped(true);
      endCall();
      return;
    }
    void startTurn();
  };

  const typeFromNowOn = () => {
    stopHearing();
    clearTimers();
    canHear.current = false;
    setVoiceInput(false);
    calls().update(callId, { input: 'typed' });
  };

  const armPause = () => {
    if (pause.current) {
      clearTimeout(pause.current);
    }
    if (quiet.current) {
      clearTimeout(quiet.current);
      quiet.current = null;
    }
    if (heardNow.current) {
      pause.current = setTimeout(endTurn, CALL_TIMING.pauseMs);
    }
  };

  const armQuiet = () => {
    if (quiet.current) {
      clearTimeout(quiet.current);
    }
    quiet.current = setTimeout(() => {
      quiet.current = null;
      if (settled.current || ended.current || mutedNow.current || heardNow.current) {
        return;
      }
      const stage = conversation().stage;
      if (stage === 'follow-up') {
        // A follow-up nobody answered is simply skipped.
        settled.current = true;
        stopHearing();
        void callGuide.skipQuestion().then((said) => speakAll(said, carryOn));
        return;
      }
      if (prompted.current !== stage) {
        prompted.current = stage;
        stopHearing();
        const nudge =
          stage === 'share'
            ? STILL_HERE
            : stage === 'next-step'
              ? NEXT_STEP_UNCLEAR.text
              : CHECK_QUIET;
        say(nudge, () => void listenAgain());
        return;
      }
      if (stage === 'feelings' || stage === 'sort' || stage === 'perspectives') {
        // Still quiet after a nudge: carry on. Every step can be changed later in the chat.
        settled.current = true;
        stopHearing();
        void callGuide.goOn().then((said) => speakAll(said, carryOn));
      }
    }, CALL_TIMING.quietMs);
  };

  const hear = async () => {
    if (
      ended.current ||
      settled.current ||
      mutedNow.current ||
      !canHear.current ||
      hearing.current
    ) {
      return;
    }
    const current = await listen({
      onText: (text) => {
        heardNow.current = join(before.current, text);
        setHeard(heardNow.current);
        armPause();
      },
      onEnd: (text, quick) => heardEnd(join(before.current, text), quick),
      onError: (code) => {
        if (CANT_LISTEN.has(code)) {
          typeFromNowOn();
        }
      },
    });
    if (!current) {
      if (!ended.current) {
        typeFromNowOn();
      }
      return;
    }
    if (ended.current || settled.current || mutedNow.current) {
      current.abort();
      return;
    }
    hearing.current = current;
    armQuiet();
  };

  const listenAgain = async () => {
    await hear();
    if (!ended.current) {
      setPhase('listening');
    }
  };

  const startTurn = async () => {
    if (ended.current) {
      return;
    }
    before.current = '';
    heardNow.current = '';
    setHeard('');
    settled.current = false;
    quickEnds.current = 0;
    // "Your turn" shows once the phone is really listening.
    await listenAgain();
  };

  /** The person paused: stop listening, keep their words, and answer. */
  const endTurn = () => {
    clearTimers();
    const current = hearing.current;
    if (!current) {
      void respond(heardNow.current);
      return;
    }
    current.stop();
    // Some phones never send their last words after stopping, so don't wait forever.
    setTimeout(() => void respond(heardNow.current), CALL_TIMING.graceMs);
  };

  const heardEnd = (text: string, quick: boolean) => {
    hearing.current = null;
    if (ended.current || settled.current) {
      return;
    }
    if (mutedNow.current) {
      before.current = text;
      return;
    }
    if (text) {
      void respond(text);
      return;
    }
    // The phone stopped listening on its own with nothing said: listen again, unless it keeps
    // stopping straight away.
    quickEnds.current = quick ? quickEnds.current + 1 : 0;
    if (quickEnds.current >= 3) {
      typeFromNowOn();
      return;
    }
    void hear();
  };

  const respond = async (text: string) => {
    if (settled.current || ended.current) {
      return;
    }
    const words = text.trim();
    if (!words) {
      return;
    }
    settled.current = true;
    clearTimers();
    stopHearing();
    setHeard('');
    calls().addLine(callId, { speaker: 'you', text: words });
    setPhase('thinking');
    const said = await callGuide.reply(words);
    if (conversation().stage === 'support') {
      calls().update(callId, { concern: 'crisis' });
    }
    speakAll(said, carryOn);
  };

  const toggleMute = () => {
    const next = !mutedNow.current;
    mutedNow.current = next;
    setMuted(next);
    if (next) {
      clearTimers();
      before.current = heardNow.current;
      stopHearing();
    } else {
      void hear();
    }
  };

  const toggleSpeaker = () => {
    const next = !loud.current;
    loud.current = next;
    setSpeaker(next);
    routed.current = routeAudio(next);
  };

  const endCall = () => {
    if (ended.current) {
      return;
    }
    ended.current = true;
    clearTimers();
    stopSpeaking();
    stopHearing();
    // Words heard before the call was ended still belong in its transcript, and get their
    // answer in the chat.
    const unsaid = settled.current ? '' : heardNow.current.trim();
    settled.current = true;
    if (unsaid) {
      calls().addLine(callId, { speaker: 'you', text: unsaid });
      if (detectSafetyConcern(unsaid) === 'crisis') {
        calls().update(callId, { concern: 'crisis' });
      }
    }
    const state = conversation();
    const words: CallSession | null = state.text
      ? {
          text: state.text,
          questions: (state.followUps ?? []).map(({ text, why }) => ({ text, why })),
          answers: (state.followUps ?? []).map((question) => state.answers[question.id] ?? ''),
        }
      : null;
    calls().update(callId, {
      session: words,
      snapshot: snapshotOf(state),
      pending: unsaid && detectSafetyConcern(unsaid) !== 'crisis' ? unsaid : null,
    });
    calls().finish(callId);
    releaseAudio();
    setPhase((current) => (current === 'support' ? current : 'ended'));
  };

  useEffect(() => {
    conversation().begin(callId);
    calls().begin({
      id: callId,
      startedAt: new Date().toISOString(),
      endedAt: null,
      voice,
      input: 'voice',
      lines: [],
      concern: null,
      session: null,
      snapshot: null,
      pending: null,
      reflectionId: null,
    });
    void (async () => {
      const ready = (await canListen()) && (await allowListening());
      canHear.current = ready;
      setVoiceInput(ready);
      if (!ready) {
        calls().update(callId, { input: 'typed' });
      }
      routed.current = routeAudio(loud.current);
      speakAll([callGuide.openConversation()], () => void startTurn());
    })();
    // A call that's left in any way, even by the back gesture, still ends and is saved, and
    // its conversation is cleared from memory once the call screen is gone. A chat in
    // progress is never touched: the call has its own conversation.
    return () => {
      endCall();
      conversation().reset();
    };
    // The call starts once, with the voice picked before it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    callId,
    phase,
    guideLine,
    heard,
    voiceInput,
    muted,
    speaker,
    wrapped,
    /** Typed words, where the phone can't listen. */
    submit: (text: string) => void respond(text),
    toggleMute,
    toggleSpeaker,
    end: endCall,
  };
}
