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
