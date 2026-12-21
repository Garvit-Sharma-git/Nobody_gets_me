import { createSavedCards } from '@/application/cards/saved-cards';
import { CALL_TIMING, createCall } from '@/application/calls/call-controller';
import { createDictation } from '@/application/dictation/dictation';
import { createGuide } from '@/application/guide/guide';
import { EngineError, type ReflectionEngine } from '@/application/ports/reflection-engine';
import type { ListenHandlers, SpeechListener, SpeechVoice } from '@/application/ports/speech';
import { sampleReflections } from '@/domain/cards/samples';
import type { Clarity } from '@/domain/clarity/types';
import { addScreenshotWords } from '@/domain/photos/screenshot-text';
import { freeSessionsLeft, withSessionUsed } from '@/domain/plans/plans';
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
  clarify: jest.fn(async () => clarity),
  draft: jest.fn(),
  understand: jest.fn(),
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
  test('never asks the AI anything once crisis words come up', async () => {
    const engine = fakeEngine();
    const { guide, session, recordSession } = guideWith(engine);
    guide.openConversation();
    await guide.reply('I want to die');
    expect(session.getState().stage).toBe('support');
    expect(engine.followUps).not.toHaveBeenCalled();
    expect(engine.clarify).not.toHaveBeenCalled();
    expect(recordSession).not.toHaveBeenCalled();
  });

  test('counts a session once, and leaves perspectives out when there’s abuse', async () => {
    const { guide, session, recordSession } = guideWith(fakeEngine());
    guide.openConversation();
    await guide.reply('He checks my phone every night');
    expect(recordSession).toHaveBeenCalledTimes(1);
    expect(session.getState().clarity).toMatchObject({ concern: 'abuse', perspectives: [] });
  });

  test('says so when the AI can’t be reached, and lets the person send again', async () => {
    const engine = fakeEngine();
    engine.clarify.mockRejectedValueOnce(new Error('offline'));
    const { guide, session, recordSession } = guideWith(engine);
    guide.openConversation();
    const [said] = await guide.reply('They haven’t replied since Tuesday');
    expect(said.text).toMatch(/couldn’t reach the AI/);
    expect(recordSession).not.toHaveBeenCalled();
    expect(session.getState()).toMatchObject({ stage: 'share', busy: false });

    // "Try again" means what they said before; it isn't a new situation.
    await guide.reply('try again');
    expect(engine.clarify).toHaveBeenLastCalledWith({
      text: 'They haven’t replied since Tuesday',
      answers: [],
    });
    expect(session.getState().stage).toBe('feelings');
  });

  /** An AI that answers only when told to. */
  const slowly = () => {
    let answer!: (value: Clarity) => void;
    let fail!: (error: Error) => void;
    const promise = new Promise<Clarity>((resolve, reject) => {
      answer = resolve;
      fail = reject;
    });
    return { promise, answer: () => answer(clarity), fail: () => fail(new Error('offline')) };
  };

  test.each(['answer', 'fail'] as const)(
    'a late %s from the AI never lands in a new chat',
    async (ending) => {
      const engine = fakeEngine();
      const slow = slowly();
      engine.clarify.mockReturnValueOnce(slow.promise);
      const { guide, session, recordSession } = guideWith(engine);
      guide.openConversation();
      const first = guide.reply('Something I decide not to share');
      await new Promise((resolve) => setImmediate(resolve));
      expect(engine.clarify).toHaveBeenCalled();
      session.getState().reset();
      guide.openConversation();
      slow[ending]();
      expect(await first).toEqual([]);
      expect(session.getState()).toMatchObject({ text: '', clarity: null, stage: 'share' });
      expect(session.getState().messages).toHaveLength(1);
      expect(recordSession).not.toHaveBeenCalled();
    },
  );

  test('skipping a question offline says so, and can be tried again', async () => {
    const engine = fakeEngine();
    engine.followUps.mockResolvedValueOnce({ questions: [{ text: 'Who?', why: 'Why' }] } as never);
    engine.clarify.mockRejectedValueOnce(new Error('offline'));
    const { guide, session } = guideWith(engine);
    guide.openConversation();
    await guide.reply('It was weird');
    const [said] = await guide.skipQuestion();
    expect(said.text).toMatch(/couldn’t reach the AI/);
    expect(session.getState()).toMatchObject({ stage: 'follow-up', busy: false });
    await guide.skipQuestion();
    expect(session.getState().stage).toBe('feelings');
  });

  test('names abuse that only comes up later, and stops offering other ways to see it', async () => {
    const engine = fakeEngine();
    engine.understand.mockResolvedValue({
      agrees: false,
      feelings: null,
      needs: null,
      add: null,
      perspective: null,
      nextStep: null,
    });
    const { guide, session } = guideWith(engine);
    guide.openConversation();
    await guide.reply('They haven’t replied since Tuesday');
    const said = await guide.reply('Honestly I’m scared, he hit me last week');
    expect(said[0]).toMatchObject({ step: 'concern' });
    expect(session.getState().clarity).toMatchObject({ concern: 'abuse', perspectives: [] });
    // Named once, and the perspectives step is passed over.
    expect(await guide.reply('he hit me')).not.toContainEqual(
      expect.objectContaining({ step: 'concern' }),
    );
    await guide.goOn();
    await guide.goOn();
    expect(session.getState().stage).toBe('next-step');
  });

  test('checks words typed outside the chat box too', async () => {
    const { guide, session } = guideWith(fakeEngine());
    guide.openConversation();
    await guide.reply('They haven’t replied since Tuesday');
    guide.noticed('I don’t want to be alive');
    expect(session.getState().stage).toBe('support');
  });

  test('brings up help when the server’s own check finds crisis words the phone missed', async () => {
    const engine = fakeEngine();
    engine.followUps.mockRejectedValueOnce(new EngineError('crisis'));
    const { guide, session } = guideWith(engine);
    guide.openConversation();
    await guide.reply('I can’t do this anymore');
    expect(session.getState().stage).toBe('support');
    expect(engine.clarify).not.toHaveBeenCalled();
  });

  test('says calmly when the month’s free sessions are used up, with no plans mid-session', async () => {
    const engine = fakeEngine();
    engine.clarify.mockRejectedValueOnce(new EngineError('free-limit'));
    const { guide, session, recordSession } = guideWith(engine);
    guide.openConversation();
    const [said] = await guide.reply('They haven’t replied since Tuesday');
    expect(said.text).toMatch(/free sessions are used up/);
    expect(recordSession).not.toHaveBeenCalled();
    expect(session.getState().stage).toBe('share');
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
    expect(session.getState().stage).toBe('feelings');

    speak()?.onText('more hurt than');
    call.leave();
    expect(call.view().phase).toBe('ended');
    expect(changed).toHaveBeenCalled();
    const [kept] = useCallsStore.getState().calls;
    expect(kept.endedAt).not.toBeNull();
    expect(kept.pending).toBe('more hurt than');
    expect(session.getState().messages).toEqual([]);
  });

  const callWith = (engine: ReflectionEngine, changes: Partial<SpeechVoice> = {}) => {
    const { listener, speak } = fakeListener();
    const voiceOut: SpeechVoice = {
      speakAs: jest.fn(async (_voice, _text, onDone) => onDone?.()),
      stopSpeaking: jest.fn(),
      ...changes,
    };
    const made = guideWith(engine);
    const call = createCall(
      { guide: made.guide, conversation: made.session, calls: useCallsStore, listener, voiceOut },
      { gender: 'male', style: 'warm' },
    );
    return { ...made, call, listener, speak, voiceOut };
  };

  test('ended while the AI is answering, keeps those words for the chat and counts nothing', async () => {
    const engine = fakeEngine();
    let answer!: () => void;
    engine.clarify.mockReturnValueOnce(new Promise((resolve) => (answer = () => resolve(clarity))));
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

  test('a new month brings the free sessions back', () => {
    const november = withSessionUsed({ month: '2026-11', used: 2 }, new Date(2026, 10, 30));
    expect(freeSessionsLeft(november, new Date(2026, 10, 30))).toBe(0);
    expect(withSessionUsed(november, new Date(2026, 11, 1))).toEqual({ month: '2026-12', used: 1 });
  });

  test('a screenshot’s words go after what’s written, and are cut to fit', () => {
    expect(addScreenshotWords(' Hm. ', 'Sam: k.', 2000)).toEqual({
      text: 'Hm.\n\nFrom my screenshot:\nSam: k.',
      trimmed: false,
    });
    expect(addScreenshotWords('', 'a'.repeat(50), 30)).toMatchObject({ trimmed: true });
  });
});
