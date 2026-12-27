import { createSavedCards } from '@/application/cards/saved-cards';
import { CALL_TIMING, createCall } from '@/application/calls/call-controller';
import { createDictation } from '@/application/dictation/dictation';
import { createEveningCall } from '@/application/reminders/evening-call';
import { createGuide, OFFER_AFTER } from '@/application/guide/guide';
import {
  CALL_TIME_UP,
  CALL_TIME_UP_EARLY,
  FREE_REPLIES_DONE,
} from '@/application/guide/guide-lines';
import {
  type ConverseInput,
  EngineError,
  type ReflectionEngine,
  type UnderstandInput,
} from '@/application/ports/reflection-engine';
import type { ListenHandlers, SpeechListener, SpeechVoice } from '@/application/ports/speech';
import { sampleReflections } from '@/domain/cards/samples';
import type { ChatMessage, Clarity, Understanding } from '@/domain/clarity/types';
import { addScreenshotWords } from '@/domain/photos/screenshot-text';
import { FREE_CALL_SECONDS, freeSessionsLeft, withSessionUsed } from '@/domain/plans/plans';
import {
  EVENING_TIMES,
  type EveningTime,
  eveningLabel,
  parseEveningTime,
} from '@/domain/reminders/evening';
import { reviseLine } from '@/domain/session/session';
import { useCallsStore } from '@/infrastructure/stores/calls-store';
import { useReflectionsStore } from '@/infrastructure/stores/reflections-store';
import { createSessionStore } from '@/infrastructure/stores/session-store';

/** The use cases on their own, with stand-ins for the AI, the microphone and the phone. */

const clarity: Clarity = {
  title: 'Waiting on a reply',
  summary: 'No reply yet.',
  topic: 'dating',
  feelings: ['anxious'],
  needs: ['clarity'],
  facts: ['I texted on Tuesday'],
  assumptions: [],
  unknowns: [],
  perspectives: ['They may be busy.'],
  honestQuestion: 'What do you know for sure?',
  concern: null,
  reflection: '',
};

const fakeEngine = () => ({
  kind: 'demo' as const,
  followUps: jest.fn(async () => ({ questions: [] })),
  converse: jest.fn(async (_input: ConverseInput) => ({
    reply: 'It sounds like that’s weighing on you. What stays with you most?',
    offerCard: false,
  })),
  clarify: jest.fn(async () => clarity),
  draft: jest.fn(),
  understand: jest.fn(async (_input: UnderstandInput) => ({
    agrees: false,
    feelings: null,
    needs: null,
    add: null,
    perspective: null,
    nextStep: null,
  })) as jest.Mock<Promise<Understanding>, [UnderstandInput]>,
});

function guideWith(engine: ReflectionEngine) {
  const session = createSessionStore();
  const recordSession = jest.fn();
  const add = jest.fn();
  const update = jest.fn();
  const guide = createGuide({
    session,
    engine,
    plans: { getState: () => ({ recordSession }) },
    cards: { getState: () => ({ add }) },
    calls: { getState: () => ({ update }) },
  });
  return { guide, session, recordSession, add, update };
}

describe('the guide', () => {
  /** Talks one turn through, with the AI answering as told. */
  const talking = (reply = 'It sounds like that’s weighing on you. What stays with you most?') => ({
    reply,
    offerCard: false,
  });

  test('never asks the AI anything once crisis words come up', async () => {
    const engine = fakeEngine();
    const { guide, session, recordSession } = guideWith(engine);
    guide.openConversation();
    await guide.reply('I want to die');
    expect(session.getState().stage).toBe('support');
    expect(engine.converse).not.toHaveBeenCalled();
    expect(engine.clarify).not.toHaveBeenCalled();
    expect(recordSession).not.toHaveBeenCalled();
  });

  test('talks it through, and makes no card until the person wants one', async () => {
    const engine = fakeEngine();
    const { guide, session, recordSession } = guideWith(engine);
    guide.openConversation();
    const [said] = await guide.reply('They haven’t replied since Tuesday');
    expect(said.text).toMatch(/weighing on you/);
    expect(engine.converse).toHaveBeenLastCalledWith({
      // Nothing picked, so the session takes the default.
      supportMode: 'understand',
      turns: [
        { from: 'guide', text: expect.stringMatching(/What’s on your mind/) },
        { from: 'you', text: 'They haven’t replied since Tuesday' },
      ],
      // The session's own id, so the server counts it once.
      sessionId: session.getState().sessionKey,
    });
    expect(session.getState().sessionKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(session.getState()).toMatchObject({
      stage: 'talk',
      text: 'They haven’t replied since Tuesday',
    });
    await guide.reply('I keep checking my phone');
    expect(engine.converse).toHaveBeenCalledTimes(2);
    expect(engine.converse.mock.calls[1][0].sessionId).toBe(session.getState().sessionKey);
    expect(engine.clarify).not.toHaveBeenCalled();
    // The session counts the first time the AI answers in it, as the server counts it, and once.
    expect(recordSession).toHaveBeenCalledTimes(1);
  });

  test('offers the card when things seem clear, and “yes” makes it from the whole talk', async () => {
    const engine = fakeEngine();
    engine.converse.mockResolvedValueOnce(talking('What part stays with you most?'));
    engine.converse.mockResolvedValueOnce({ reply: 'That makes sense.', offerCard: true });
    const { guide, session, recordSession } = guideWith(engine);
    guide.openConversation();
    await guide.reply('They haven’t replied since Tuesday');
    const offered = await guide.reply('That they’ve lost interest');
    expect(offered.at(-1)).toMatchObject({ offersCard: true });

    const said = await guide.reply('yes please');
    expect(engine.clarify).toHaveBeenCalledWith({
      supportMode: 'understand',
      text: 'They haven’t replied since Tuesday',
      answers: [
        { question: 'What part stays with you most?', answer: 'That they’ve lost interest' },
      ],
      sessionId: session.getState().sessionKey,
    });
    expect(said.at(-1)).toMatchObject({ step: 'card' });
    expect(session.getState().stage).toBe('card');
    expect(recordSession).toHaveBeenCalledTimes(1);
  });

  test('a free session that has had all its replies goes on to its card', async () => {
    const engine = fakeEngine();
    engine.converse.mockResolvedValueOnce(talking('What part stays with you most?'));
    engine.converse.mockRejectedValueOnce(new EngineError('free-replies'));
    const { guide, session } = guideWith(engine);
    guide.openConversation();
    await guide.reply('They haven’t replied since Tuesday');
    const said = await guide.reply('That they’ve lost interest');
    expect(said[0].text).toBe(FREE_REPLIES_DONE.text);
    expect(engine.clarify).toHaveBeenCalledTimes(1);
    expect(said.at(-1)).toMatchObject({ step: 'card' });
    expect(session.getState().stage).toBe('card');
  });

  test('offers the card after a long talk even if the AI doesn’t, and never ends it', async () => {
    const engine = fakeEngine();
    const { guide, session } = guideWith(engine);
    guide.openConversation();
    let said: ChatMessage[] = [];
    for (let turn = 1; turn <= OFFER_AFTER; turn += 1) {
      said = await guide.reply(`Something more, ${turn}`);
    }
    expect(said.at(-1)).toMatchObject({ offersCard: true });
    expect(session.getState().stage).toBe('talk');
    await guide.reply('Actually, one more thing');
    expect(session.getState().stage).toBe('talk');
  });

  test('“Make my card” works at any point, and the next step comes only from their words', async () => {
    const engine = fakeEngine();
    engine.understand.mockResolvedValueOnce({
      agrees: true,
      feelings: null,
      needs: null,
      add: null,
      perspective: null,
      nextStep: { kind: 'ask', note: 'Ask if we’re still on' },
    });
    const { guide, session } = guideWith(engine);
    guide.openConversation();
    await guide.reply('They haven’t replied since Tuesday');
    await guide.reply('I think I’ll ask if we’re still on');
    await guide.makeCard();
    expect(engine.understand).toHaveBeenCalledWith(
      expect.objectContaining({ step: 'next-step', reply: expect.stringMatching(/still on/) }),
    );
    expect(session.getState()).toMatchObject({
      stage: 'card',
      nextStep: { kind: 'ask', note: 'Ask if we’re still on' },
    });
  });

  test('a card without a next step leaves it for the person to choose', async () => {
    const engine = fakeEngine();
    engine.understand.mockResolvedValueOnce({
      agrees: false,
      feelings: null,
      needs: null,
      add: null,
      perspective: null,
      nextStep: null,
    });
    const { guide, session, recordSession } = guideWith(engine);
    guide.openConversation();
    await guide.reply('They haven’t replied since Tuesday');
    await guide.makeCard();
    await guide.makeCard();
    expect(session.getState()).toMatchObject({ stage: 'card', nextStep: null });
    expect(recordSession).toHaveBeenCalledTimes(1);
  });

  test('names abuse plainly, once, and the card leaves out other ways to see it', async () => {
    const engine = fakeEngine();
    const { guide, session } = guideWith(engine);
    guide.openConversation();
    await guide.reply('They haven’t replied since Tuesday');
    const said = await guide.reply('Honestly I’m scared, he hit me last week');
    expect(said[0]).toMatchObject({ step: 'concern' });
    expect(await guide.reply('he hit me')).not.toContainEqual(
      expect.objectContaining({ step: 'concern' }),
    );
    await guide.makeCard();
    expect(session.getState().clarity).toMatchObject({ concern: 'abuse', perspectives: [] });
    expect(
      session.getState().messages.filter((message) => message.step === 'concern'),
    ).toHaveLength(1);
  });

  test('says so when the AI can’t be reached, and the person can send it again', async () => {
    const engine = fakeEngine();
    engine.converse.mockRejectedValueOnce(new Error('offline'));
    const { guide, session, recordSession } = guideWith(engine);
    guide.openConversation();
    const [said] = await guide.reply('They haven’t replied since Tuesday');
    expect(said.text).toMatch(/couldn’t reach the AI/);
    expect(recordSession).not.toHaveBeenCalled();
    expect(session.getState()).toMatchObject({ stage: 'share', busy: false });

    await guide.reply('try again');
    expect(session.getState()).toMatchObject({
      stage: 'talk',
      text: 'They haven’t replied since Tuesday',
    });
    // The app's note about the connection isn't part of the conversation.
    expect(engine.converse.mock.calls.at(-1)?.[0].turns).not.toContainEqual(
      expect.objectContaining({ text: expect.stringMatching(/couldn’t reach the AI/) }),
    );
  });

  /** An AI that answers only when told to. */
  const slowly = () => {
    let answer!: (value: { reply: string; offerCard: boolean }) => void;
    let fail!: (error: Error) => void;
    const promise = new Promise<{ reply: string; offerCard: boolean }>((resolve, reject) => {
      answer = resolve;
      fail = reject;
    });
    return { promise, answer: () => answer(talking()), fail: () => fail(new Error('offline')) };
  };

  test.each(['answer', 'fail'] as const)(
    'a late %s from the AI never lands in a new chat',
    async (ending) => {
      const engine = fakeEngine();
      const slow = slowly();
      engine.converse.mockReturnValueOnce(slow.promise);
      const { guide, session, recordSession } = guideWith(engine);
      guide.openConversation();
      const first = guide.reply('Something I decide not to share');
      await new Promise((resolve) => setImmediate(resolve));
      expect(engine.converse).toHaveBeenCalled();
      session.getState().reset();
      guide.openConversation();
      slow[ending]();
      expect(await first).toEqual([]);
      expect(session.getState()).toMatchObject({ text: '', clarity: null, stage: 'share' });
      expect(session.getState().messages).toHaveLength(1);
      expect(recordSession).not.toHaveBeenCalled();
    },
  );

  test('checks words typed outside the chat box too', async () => {
    const { guide, session } = guideWith(fakeEngine());
    guide.openConversation();
    await guide.reply('They haven’t replied since Tuesday');
    guide.noticed('I don’t want to be alive');
    expect(session.getState().stage).toBe('support');
  });

  test('brings up help when the server’s own check finds crisis words the phone missed', async () => {
    const engine = fakeEngine();
    engine.converse.mockRejectedValueOnce(new EngineError('crisis'));
    const { guide, session } = guideWith(engine);
    guide.openConversation();
    await guide.reply('I can’t do this anymore');
    expect(session.getState().stage).toBe('support');
    expect(engine.clarify).not.toHaveBeenCalled();
  });

  test('says calmly when the month’s free sessions are used up, with no plans mid-session', async () => {
    const engine = fakeEngine();
    engine.converse.mockRejectedValueOnce(new EngineError('free-limit'));
    const { guide, session, recordSession } = guideWith(engine);
    guide.openConversation();
    const [said] = await guide.reply('They haven’t replied since Tuesday');
    expect(said.text).toMatch(/free sessions are used up/);
    expect(recordSession).not.toHaveBeenCalled();
    expect(session.getState().stage).toBe('share');
  });
});

describe('coming back to the chat', () => {
  const HOURS = 60 * 60 * 1000;
  /** Moves everything said back in time, as if the person had been away. */
  const away = (session: ReturnType<typeof guideWith>['session'], hours: number) =>
    session.setState({
      messages: session.getState().messages.map((message) => ({
        ...message,
        at: (message.at ?? Date.now()) - hours * HOURS,
      })),
    });
  // An evening, so the greeting is known; the late-night test moves the clock itself.
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 11, 21, 19, 30) }));
  afterEach(() => jest.useRealTimers());
  const evening = () => new Date();

  test('after two hours with nothing written, the guide starts afresh for the time of day', () => {
    const { guide, session } = guideWith(fakeEngine());
    guide.openConversation();
    away(session, 1);
    expect(guide.welcome(evening())).toEqual([]);
    away(session, 2);
    const [said] = guide.welcome(evening());
    expect(said.text).toMatch(/^Good evening\. What’s on your mind\?/);
    expect(session.getState().messages).toHaveLength(1);
  });

  test('an unsaved talk is never thrown away: the person picks it up or starts fresh', async () => {
    const engine = fakeEngine();
    const { guide, session } = guideWith(engine);
    guide.openConversation();
    await guide.reply('They haven’t replied since Tuesday');
    away(session, 3);
    const [asked] = guide.welcome(evening());
    expect(asked).toMatchObject({ returning: 'ask', text: expect.stringMatching(/^Welcome back/) });
    // Asked once, not again on every visit.
    expect(guide.welcome(evening())).toEqual([]);

    guide.carryOn();
    await guide.reply('Still nothing from them');
    // The welcome lines are the app's, so the AI never reads them.
    expect(engine.converse.mock.calls.at(-1)?.[0].turns).not.toContainEqual(
      expect.objectContaining({ text: expect.stringMatching(/Welcome back|Carry on/) }),
    );
    expect(session.getState().text).toBe('They haven’t replied since Tuesday');

    away(session, 3);
    guide.welcome(evening());
    guide.startFresh(evening());
    expect(session.getState()).toMatchObject({ text: '', stage: 'share' });
    expect(session.getState().messages.map((message) => message.from)).toEqual(['guide']);
  });

  test('help on screen is never interrupted, late at night is a plain hello', async () => {
    const { guide, session } = guideWith(fakeEngine());
    guide.openConversation();
    await guide.reply('I want to die');
    away(session, 5);
    expect(guide.welcome(evening())).toEqual([]);
    expect(session.getState().stage).toBe('support');

    jest.setSystemTime(new Date(2026, 11, 22, 2, 0));
    const late = new Date();
    const fresh = guideWith(fakeEngine());
    fresh.guide.openConversation();
    away(fresh.session, 3);
    expect(fresh.guide.welcome(late)[0].text).toMatch(/^Hi\. What’s on your mind/);
  });
});

describe('saved cards and their reminders', () => {
  const setUp = (allowed: boolean) => {
    const scheduler = {
      allowReminders: jest.fn(async () => allowed),
      scheduleRevisit: jest.fn(async () => 'new-reminder'),
      cancelRevisit: jest.fn(async () => undefined),
    };
    const [card, other] = sampleReflections();
    useReflectionsStore.setState({
      reflections: [
        { ...card, id: 'a', reminder: { at: card.savedAt, notificationId: 'old-reminder' } },
        { ...other, id: 'b' },
      ],
    });
    const reminder = () => useReflectionsStore.getState().reflections[0]?.reminder;
    return {
      scheduler,
      reminder,
      saved: createSavedCards({ cards: useReflectionsStore, scheduler }),
    };
  };
  afterEach(() => useReflectionsStore.setState({ reflections: [] }));

  test('a new reminder replaces the earlier one', async () => {
    const { saved, scheduler, reminder } = setUp(true);
    expect(await saved.remind('a', 'tomorrow')).toBe(true);
    expect(scheduler.cancelRevisit).toHaveBeenCalledWith('old-reminder');
    expect(reminder()?.notificationId).toBe('new-reminder');
  });

  test('with notifications off, the reminder still waits on the card', async () => {
    const { saved, scheduler, reminder } = setUp(false);
    expect(await saved.remind('a', 'tomorrow')).toBe(false);
    expect(scheduler.scheduleRevisit).not.toHaveBeenCalled();
    expect(reminder()).toMatchObject({ notificationId: null });
  });

  test('turning reminders off keeps the cards', () => {
    const { saved, scheduler, reminder } = setUp(true);
    saved.cancelAllReminders();
    expect(scheduler.cancelRevisit).toHaveBeenCalledWith('old-reminder');
    expect(reminder()).toBeNull();
    expect(useReflectionsStore.getState().reflections).toHaveLength(2);
  });

  test('deleting a card cancels its reminder first', () => {
    const { saved, scheduler } = setUp(true);
    saved.remove('a');
    expect(scheduler.cancelRevisit).toHaveBeenCalledWith('old-reminder');
    expect(useReflectionsStore.getState().reflections.map(({ id }) => id)).toEqual(['b']);
  });
});

/** A microphone the test speaks into. */
function fakeListener() {
  let handlers: ListenHandlers | null = null;
  const listener: SpeechListener = {
    canListen: async () => true,
    allowListening: async () => true,
    listen: async (given) => {
      handlers = given;
      return { stop: () => given.onEnd('', false), abort: jest.fn() };
    },
    routeAudio: () => true,
    releaseAudio: jest.fn(),
  };
  return { listener, speak: () => handlers };
}

describe('voice typing', () => {
  test('adds words after what’s written, and explains what went wrong', async () => {
    const { listener, speak } = fakeListener();
    const onListening = jest.fn();
    const onChange = jest.fn();
    const onProblem = jest.fn();
    const dictation = createDictation(listener, onListening);
    await dictation.start({ written: 'So ', onChange, onProblem });
    speak()?.onText('she left');
    expect(onChange).toHaveBeenLastCalledWith('So she left');
    speak()?.onError('no-speech');
    speak()?.onError('not-allowed');
    expect(onProblem.mock.calls).toEqual([['not-heard'], ['no-permission']]);
    dictation.cancel();
    expect(onListening).toHaveBeenLastCalledWith(false);
    expect(listener.releaseAudio).toHaveBeenCalled();
  });

  test('never turns the mic on once it’s been cancelled while asking for permission', async () => {
    const { listener } = fakeListener();
    let allow!: (allowed: boolean) => void;
    listener.allowListening = () => new Promise((resolve) => (allow = resolve));
    const listen = jest.spyOn(listener, 'listen');
    const onListening = jest.fn();
    const onProblem = jest.fn();
    const dictation = createDictation(listener, onListening);
    const starting = dictation.start({ written: '', onChange: jest.fn(), onProblem });
    await Promise.resolve();
    dictation.cancel();
    allow(true);
    await starting;
    expect(listen).not.toHaveBeenCalled();
    expect(onListening).not.toHaveBeenCalledWith(true);
    expect(onProblem).not.toHaveBeenCalled();
  });
});

describe('a call', () => {
  const timing = { ...CALL_TIMING };
  beforeEach(() => {
    jest.useFakeTimers();
    Object.assign(CALL_TIMING, { pauseMs: 100, graceMs: 50, quietMs: 60_000 });
  });
  afterEach(() => {
    jest.useRealTimers();
    Object.assign(CALL_TIMING, timing);
    useCallsStore.setState({ calls: [] });
  });

  test('takes a pause as the end of a turn, and keeps the words when it’s left part-way', async () => {
    const { listener, speak } = fakeListener();
    const voiceOut: SpeechVoice = {
      speakAs: async (_voice, _text, onDone) => onDone?.(),
      stopSpeaking: jest.fn(),
    };
    const { guide, session } = guideWith(fakeEngine());
    const call = createCall(
      { guide, conversation: session, calls: useCallsStore, listener, voiceOut },
      { gender: 'male', style: 'warm' },
    );
    const changed = jest.fn();
    call.watch(changed);
    call.start();
    await jest.advanceTimersByTimeAsync(0);
    expect(call.view().phase).toBe('listening');

    speak()?.onText('I texted on Tuesday and nothing since');
    expect(call.view().heard).toBe('I texted on Tuesday and nothing since');
    await jest.advanceTimersByTimeAsync(200);
    expect(session.getState().stage).toBe('talk');

    speak()?.onText('more hurt than');
    call.leave();
    expect(call.view().phase).toBe('ended');
    expect(changed).toHaveBeenCalled();
    const [kept] = useCallsStore.getState().calls;
    expect(kept.endedAt).not.toBeNull();
    expect(kept.pending).toBe('more hurt than');
    expect(session.getState().messages).toEqual([]);
  });

  const callWith = (
    engine: ReflectionEngine,
    changes: Partial<SpeechVoice> = {},
    limitSeconds: number | null = null,
  ) => {
    const { listener, speak } = fakeListener();
    const voiceOut: SpeechVoice = {
      speakAs: jest.fn(async (_voice, _text, onDone) => onDone?.()),
      stopSpeaking: jest.fn(),
      ...changes,
    };
    const made = guideWith(engine);
    const call = createCall(
      {
        guide: made.guide,
        conversation: made.session,
        calls: useCallsStore,
        listener,
        voiceOut,
        limitSeconds,
      },
      { gender: 'male', style: 'warm' },
    );
    return { ...made, call, listener, speak, voiceOut };
  };

  const spoken = (voiceOut: SpeechVoice) =>
    (voiceOut.speakAs as jest.Mock).mock.calls.map((args) => args[1] as string);

  test('a free call wraps up at its two minutes: it says so, lays out the card and ends', async () => {
    const engine = fakeEngine();
    const { call, speak, session, voiceOut } = callWith(engine, {}, FREE_CALL_SECONDS);
    expect(call.view().limitSeconds).toBe(120);
    call.start();
    await jest.advanceTimersByTimeAsync(0);
    speak()?.onText('I texted on Tuesday and nothing since');
    await jest.advanceTimersByTimeAsync(200);
    expect(session.getState().stage).toBe('talk');
    expect(call.view().phase).toBe('listening');

    await jest.advanceTimersByTimeAsync(120_000);
    expect(spoken(voiceOut)).toContain(CALL_TIME_UP.text);
    expect(engine.clarify).toHaveBeenCalledTimes(1);
    expect(session.getState().stage).toBe('card');
    expect(call.view().phase).toBe('ended');
  });

  test('at the limit, words still being said get their answer first', async () => {
    const engine = fakeEngine();
    const { call, speak, voiceOut } = callWith(engine, {}, FREE_CALL_SECONDS);
    call.start();
    await jest.advanceTimersByTimeAsync(0);
    speak()?.onText('She left early');
    await jest.advanceTimersByTimeAsync(200);
    speak()?.onText('and I keep thinking');
    await jest.advanceTimersByTimeAsync(119_700);
    // Mid-sentence at two minutes: nothing is cut off until the pause.
    expect(spoken(voiceOut)).not.toContain(CALL_TIME_UP.text);
    await jest.advanceTimersByTimeAsync(300);
    expect(engine.converse).toHaveBeenCalledTimes(2);
    expect(spoken(voiceOut)).toContain(CALL_TIME_UP.text);
    expect(call.view().phase).toBe('ended');
  });

  test('a free call that reaches its limit with nothing shared just ends, with no card', async () => {
    const engine = fakeEngine();
    const { call, voiceOut } = callWith(engine, {}, FREE_CALL_SECONDS);
    call.start();
    await jest.advanceTimersByTimeAsync(120_000);
    expect(spoken(voiceOut)).toContain(CALL_TIME_UP_EARLY.text);
    expect(engine.clarify).not.toHaveBeenCalled();
    expect(call.view().phase).toBe('ended');
  });

  test('a call with no limit carries on past two minutes', async () => {
    const { call } = callWith(fakeEngine());
    call.start();
    await jest.advanceTimersByTimeAsync(180_000);
    expect(call.view()).toMatchObject({ phase: 'listening', limitSeconds: null });
  });

  test('when the voice can’t say a line, the call pauses and Try again says it, never another voice', async () => {
    let fail = true;
    const speakAs = jest.fn(async (_voice, _text, onDone, _volume, onFail) => {
      if (fail) {
        onFail?.();
      } else {
        onDone?.();
      }
    });
    const { call } = callWith(fakeEngine(), { speakAs });
    call.start();
    await jest.advanceTimersByTimeAsync(0);
    expect(call.view()).toMatchObject({ phase: 'trouble', trouble: 'voice' });
    const [first] = useCallsStore.getState().calls;
    // The line is in the transcript once, however many tries it takes.
    expect(first.lines.filter((line) => line.speaker === 'guide')).toHaveLength(1);

    fail = false;
    call.retry();
    await jest.advanceTimersByTimeAsync(0);
    expect(call.view().phase).toBe('listening');
    expect(speakAs).toHaveBeenCalledTimes(2);
    expect(speakAs.mock.calls[1][1]).toBe(speakAs.mock.calls[0][1]);
    expect(useCallsStore.getState().calls[0].lines).toHaveLength(1);
  });

  test('an answer that fails unexpectedly pauses the call, and Try again lets them say it again', async () => {
    const engine = fakeEngine();
    const { call, speak, guide } = callWith(engine);
    jest.spyOn(guide, 'reply').mockRejectedValueOnce(new Error('something odd'));
    call.start();
    await jest.advanceTimersByTimeAsync(0);
    speak()?.onText('She left early');
    await jest.advanceTimersByTimeAsync(200);
    expect(call.view()).toMatchObject({ phase: 'trouble', trouble: 'answer' });

    call.retry();
    await jest.advanceTimersByTimeAsync(0);
    expect(call.view().phase).toBe('listening');
  });

  test('ended while the AI is answering, keeps those words for the chat and counts nothing', async () => {
    const engine = fakeEngine();
    let answer!: () => void;
    engine.converse.mockReturnValueOnce(
      new Promise(
        (resolve) => (answer = () => resolve({ reply: 'I hear you.', offerCard: false })),
      ),
    );
    const { call, speak, recordSession, voiceOut } = callWith(engine);
    call.start();
    await jest.advanceTimersByTimeAsync(0);
    speak()?.onText('She left early');
    await jest.advanceTimersByTimeAsync(200);
    expect(call.view().phase).toBe('thinking');
    call.end();
    answer();
    await jest.advanceTimersByTimeAsync(0);
    const [kept] = useCallsStore.getState().calls;
    expect(kept.pending).toBe('She left early');
    expect(kept.snapshot).toMatchObject({ stage: 'share', clarity: null, counted: false });
    expect(kept.snapshot?.messages.some((message) => message.from === 'you')).toBe(false);
    expect(recordSession).not.toHaveBeenCalled();
    expect(voiceOut.speakAs).toHaveBeenCalledTimes(1);
  });

  test('ended while the phone asks for the microphone, never starts talking', async () => {
    const { call, listener, session, voiceOut } = callWith(fakeEngine());
    let allow!: (allowed: boolean) => void;
    listener.allowListening = () => new Promise((resolve) => (allow = resolve));
    call.start();
    await jest.advanceTimersByTimeAsync(0);
    call.leave();
    allow(true);
    await jest.advanceTimersByTimeAsync(0);
    expect(voiceOut.speakAs).not.toHaveBeenCalled();
    expect(session.getState().messages).toEqual([]);
    expect(call.view().phase).toBe('ended');
  });

  test('carries on when the phone never says the voice has finished', async () => {
    const { call } = callWith(fakeEngine(), { speakAs: jest.fn(async () => undefined) });
    call.start();
    await jest.advanceTimersByTimeAsync(0);
    expect(call.view().phase).toBe('speaking');
    await jest.advanceTimersByTimeAsync(60_000);
    expect(call.view().phase).toBe('listening');
  });

  test('a mute keeps what was said, and it’s still answered after', async () => {
    Object.assign(CALL_TIMING, { quietMs: 500 });
    const { call, speak, session } = callWith(fakeEngine());
    call.start();
    await jest.advanceTimersByTimeAsync(0);
    speak()?.onText('She left early');
    call.toggleMute();
    await jest.advanceTimersByTimeAsync(1000);
    expect(session.getState().text).toBe('');
    call.toggleMute();
    await jest.advanceTimersByTimeAsync(600);
    expect(session.getState().text).toBe('She left early');
  });
});

describe('domain rules', () => {
  test('a reworded line, or one called a fact, no longer quotes a thinking habit', () => {
    const line = {
      id: 'l1',
      side: 'assumed' as const,
      text: 'She’s bored of me',
      trap: { id: 'mind-reading' as const, quote: 'She’s bored of me' },
    };
    expect(reviseLine(line, { text: line.text }).trap).toEqual(line.trap);
    expect(reviseLine(line, { text: 'She seems distant' }).trap).toBeNull();
    expect(reviseLine(line, { side: 'known' }).trap).toBeNull();
  });

  test('the free trial is two sessions, once: a new month doesn’t bring them back', () => {
    const november = withSessionUsed({ month: '2026-11', used: 1 }, new Date(2026, 10, 30));
    expect(freeSessionsLeft(november)).toBe(0);
    const december = withSessionUsed(november, new Date(2026, 11, 1));
    expect(december).toEqual({ month: '2026-12', used: 3, resetsOn: null });
    expect(freeSessionsLeft(december)).toBe(0);
  });

  test('a screenshot’s words go after what’s written, and are cut to fit', () => {
    expect(addScreenshotWords(' Hm. ', 'Sam: k.', 2000)).toEqual({
      text: 'Hm.\n\nFrom my screenshot:\nSam: k.',
      trimmed: false,
    });
    expect(addScreenshotWords('', 'a'.repeat(50), 30)).toMatchObject({ trimmed: true });
  });
});

describe('no stand-in replies', () => {
  test('a real build without the AI set up says it couldn’t reach it, never the scripted demo', async () => {
    const before = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'production';
      let engine!: ReflectionEngine;
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        engine = require('@/composition/backend').reflectionEngine;
      });
      await expect(
        engine.converse({ turns: [{ from: 'you', text: 'hi' }], supportMode: 'understand' }),
      ).rejects.toEqual(new EngineError('unavailable'));
    } finally {
      process.env.NODE_ENV = before;
    }
  });
});

/** A small stand-in for the preferences store. */
function createPreferences() {
  let state: { eveningCall: EveningTime | null } = { eveningCall: null };
  return {
    getState: () => ({
      ...state,
      setEveningCall: (eveningCall: EveningTime | null) => {
        state = { eveningCall };
      },
    }),
  };
}

describe('the evening call', () => {
  const setUp = (allowed: boolean) => {
    const scheduler = {
      allowReminders: jest.fn(async () => allowed),
      scheduleEveningCall: jest.fn(async () => true),
      cancelEveningCall: jest.fn(async () => undefined),
    };
    const preferences = createPreferences();
    return { scheduler, preferences, evening: createEveningCall({ scheduler, preferences }) };
  };

  test('rings only at a time the person picked, and never in the quiet hours', async () => {
    const { evening, scheduler, preferences } = setUp(true);
    expect(await evening.turnOn({ hour: 21, minute: 30 })).toBe(true);
    expect(scheduler.scheduleEveningCall).toHaveBeenCalledWith({ hour: 21, minute: 30 });
    expect(preferences.getState().eveningCall).toEqual({ hour: 21, minute: 30 });
    expect(
      EVENING_TIMES.every(({ hour, minute }) => hour >= 18 && hour * 60 + minute < 22 * 60),
    ).toBe(true);
    expect(parseEveningTime({ hour: 23, minute: 0 })).toBeNull();
    expect(eveningLabel({ hour: 18, minute: 30 })).toBe('6:30 pm');

    evening.turnOff();
    expect(preferences.getState().eveningCall).toBeNull();
    expect(scheduler.cancelEveningCall).toHaveBeenCalled();
  });

  test('with notifications off, it stays off', async () => {
    const { evening, scheduler, preferences } = setUp(false);
    expect(await evening.turnOn({ hour: 20, minute: 0 })).toBe(false);
    expect(scheduler.scheduleEveningCall).not.toHaveBeenCalled();
    expect(preferences.getState().eveningCall).toBeNull();
  });
});
