import { useReflectionsStore, useSessionStore } from '@/composition/stores';
import { buildReflection } from '@/domain/cards/build-reflection';
import { cardFromReflection, cardText } from '@/domain/cards/clarity-card';
import { dueRevisits, progressOf } from '@/domain/cards/progress';
import type { Reflection } from '@/domain/cards/types';
import { GENERAL_STARTERS, STARTER_PROMPTS, startersFor } from '@/domain/clarity/starters';
import { answersOf } from '@/domain/session/session';
import { BREATH_PULSES, pauseAt, pauseLength } from '@/domain/wellbeing/pause';
import { pickQuote, QUOTES } from '@/domain/wellbeing/quotes';
import { buildDemoClarity } from '@/infrastructure/ai/demo-engine';
import { migrateV1, migrateV2 } from '@/infrastructure/stores/reflection-migrations';

const TEXT =
  'My friends made plans for the weekend without me. I saw it on Instagram. They always do this.';

function startSession() {
  const store = useSessionStore.getState();
  store.start(TEXT);
  store.setFollowUps([{ text: 'Who is this with?', why: 'So it fits' }]);
  store.setClarity(buildDemoClarity({ text: TEXT, answers: [] }));
}

const card = (id: string, changes: Partial<Reflection> = {}): Reflection => ({
  id,
  savedAt: '2026-12-10T10:00:00.000Z',
  topic: 'friendship',
  title: 'Left out of plans',
  summary: 'Plans were made without me.',
  feelings: ['left-out'],
  needs: ['belonging'],
  lines: [],
  unknowns: [],
  perspectives: [],
  honestQuestion: '',
  concern: null,
  nextStep: { kind: 'ask', note: 'Ask Maya' },
  words: { text: 'They went bowling without me.', answers: [] },
  reminder: null,
  revisits: [],
  resolved: false,
  ...changes,
});

beforeEach(() => {
  useSessionStore.getState().reset();
  useReflectionsStore.setState({ reflections: [] });
});

describe('the session in memory', () => {
  test('starts the editable lines as copies of the AI’s reading, facts first', () => {
    startSession();
    const { lines, feelings, nextStep } = useSessionStore.getState();
    expect(lines.map((line) => [line.side, line.text])).toEqual([
      ['known', 'My friends made plans for the weekend without me'],
      ['known', 'I saw it on Instagram'],
      ['assumed', 'They always do this'],
    ]);
    expect(feelings).toEqual(['left-out', 'hurt']);
    // The app never chooses the next step.
    expect(nextStep).toBeNull();
  });

  test('a line the person calls a fact loses its thinking habit', () => {
    startSession();
    const assumed = useSessionStore.getState().lines.find((line) => line.side === 'assumed');
    expect(assumed?.trap?.id).toBe('always-never');
    useSessionStore.getState().updateLine(assumed!.id, { side: 'known' });
    const moved = useSessionStore.getState().lines.find((line) => line.id === assumed!.id);
    expect(moved).toMatchObject({ side: 'known', trap: null });
  });

  test('rewording the situation clears the questions and reading, but not the free-session count', () => {
    startSession();
    useSessionStore.getState().markCounted();
    useSessionStore.getState().setShared(`${TEXT} Again.`);
    const state = useSessionStore.getState();
    expect(state.followUps).toBeNull();
    expect(state.clarity).toBeNull();
    expect(state.counted).toBe(true);
  });

  test('skipped questions drop out of the answers', () => {
    startSession();
    const [question] = useSessionStore.getState().followUps ?? [];
    expect(answersOf(useSessionStore.getState())).toEqual([]);
    useSessionStore.getState().answer(question.id, '  My two closest friends  ');
    expect(answersOf(useSessionStore.getState())).toEqual([
      { question: 'Who is this with?', answer: 'My two closest friends' },
    ]);
  });

  test('a saved card keeps the person’s words and puts their chosen perspective first', () => {
    startSession();
    useSessionStore.getState().choosePerspective(2);
    useSessionStore.getState().setNextStep({ kind: 'ask', note: 'Ask Maya about it' });
    const reflection = buildReflection(useSessionStore.getState(), new Date(2026, 11, 14));
    expect(reflection?.perspectives[0]).toMatch(/shifted in the friendship/);
    expect(reflection?.perspectives).toHaveLength(3);
    expect(reflection?.words.text).toBe(TEXT);
    expect(reflection?.nextStep).toEqual({ kind: 'ask', note: 'Ask Maya about it' });
    expect(reflection?.reminder).toBeNull();
  });

  test('reset forgets everything', () => {
    startSession();
    useSessionStore.getState().reset();
    expect(useSessionStore.getState()).toMatchObject({ text: '', clarity: null, lines: [] });
  });
});

describe('saved cards', () => {
  test('cards from before the Clarity Session keep their content', () => {
    const migrated = migrateV2({
      id: 'old',
      savedAt: '2026-12-01T10:00:00.000Z',
      topic: 'dating',
      title: 'Left on read',
      happened: 'She read it on Sunday',
      feelings: ['anxious', 'numb'],
      lines: [{ id: 'k', side: 'known', text: 'It shows as seen', trap: null }],
      unknowns: ['Her day'],
      possibilities: ['She was busy.'],
      honestQuestion: 'Do you know?',
      concern: null,
      nextStep: { kind: 'wait', note: 'Give it a day' },
      checkIn: {
        dueAt: '2026-12-03T10:00:00.000Z',
        notificationId: null,
        answeredAt: '2026-12-03T12:00:00.000Z',
        outcome: 'went-well',
        note: 'Asked her. All good.',
      },
      messages: [
        { role: 'user', text: 'She left me on read' },
        { role: 'guide', text: 'What happened?' },
        { role: 'user', text: 'Since Sunday' },
      ],
    });
    expect(migrated).toMatchObject({
      summary: 'She read it on Sunday',
      feelings: ['anxious'],
      perspectives: ['She was busy.'],
      words: { text: 'She left me on read\n\nSince Sunday', answers: [] },
      reminder: null,
      resolved: false,
    });
    expect(migrated.revisits).toEqual([
      {
        at: '2026-12-03T12:00:00.000Z',
        stepTaken: 'yes',
        happened: 'Asked her. All good.',
        seeNow: '',
      },
    ]);
  });

  test('a check-in that hadn’t happened yet becomes a reminder', () => {
    const migrated = migrateV2(
      migrateV1({
        id: 'v1',
        savedAt: '2026-12-01T10:00:00.000Z',
        unpack: { title: 'Goa trip', happened: ['A trip happened without me'] },
      }),
    );
    expect(migrated).toMatchObject({ title: 'Goa trip', summary: 'A trip happened without me' });
    expect(migrated.lines[0]).toMatchObject({ side: 'known', text: 'A trip happened without me' });

    const pending = migrateV2({
      id: 'p',
      savedAt: '2026-12-01T10:00:00.000Z',
      checkIn: {
        dueAt: '2026-12-03T10:00:00.000Z',
        notificationId: 'n1',
        answeredAt: null,
        outcome: null,
        note: '',
      },
    });
    expect(pending.reminder).toEqual({ at: '2026-12-03T10:00:00.000Z', notificationId: 'n1' });
  });

  test('a revisit is due once its day comes, and answering it settles the reminder', () => {
    const now = new Date('2026-12-14T12:00:00.000Z');
    const reminder = { at: '2026-12-14T10:00:00.000Z', notificationId: 'n1' };
    useReflectionsStore.setState({
      reflections: [
        card('due', { reminder }),
        card('later', { reminder: { at: '2026-12-20T10:00:00.000Z', notificationId: null } }),
        card('settled', { reminder, resolved: true }),
      ],
    });
    expect(dueRevisits(useReflectionsStore.getState().reflections, now).map((r) => r.id)).toEqual([
      'due',
    ]);

    useReflectionsStore
      .getState()
      .addRevisit(
        'due',
        { at: now.toISOString(), stepTaken: 'yes', happened: 'We talked', seeNow: '' },
        true,
      );
    const answered = useReflectionsStore.getState().reflections[0];
    expect(answered).toMatchObject({ reminder: null, resolved: true });
    expect(dueRevisits(useReflectionsStore.getState().reflections, now)).toEqual([]);
  });

  test('progress is plain counts, never a score', () => {
    const took = { at: 'x', stepTaken: 'yes' as const, happened: '', seeNow: '' };
    expect(
      progressOf([
        card('a', { revisits: [took], resolved: true }),
        card('b', { nextStep: { kind: 'boundary', note: '' }, revisits: [took] }),
        card('c', { nextStep: { kind: 'wait', note: '' }, revisits: [took] }),
        card('d'),
      ]),
    ).toEqual({ saved: 4, revisited: 3, conversations: 1, boundaries: 1, resolved: 1 });
  });

  test('a card can be shared as plain text', () => {
    const text = cardText(
      cardFromReflection(
        card('a', {
          lines: [{ id: 'k', side: 'known', text: 'They went bowling', trap: null }],
          perspectives: ['It came together fast.'],
        }),
      ),
    );
    expect(text).toBe(
      [
        'Left out of plans',
        'What happened\nPlans were made without me.',
        'What I feel\nLeft out',
        'What I know\n• They went bowling',
        'Another perspective\nIt came together fast.',
        'What matters to me\nFeeling included',
        'My next step\nAsk: Ask Maya',
      ].join('\n\n'),
    );
  });
});

describe('the quote on Home', () => {
  test('any random number gives one of the quotes', () => {
    expect(pickQuote(() => 0)).toBe(QUOTES[0]);
    expect(pickQuote(() => 0.9999)).toBe(QUOTES.at(-1));
    expect(pickQuote(() => 1)).toBe(QUOTES.at(-1));
  });

  test('every quote is short, and none labels anyone', () => {
    for (const quote of QUOTES) {
      expect(quote.length).toBeLessThanOrEqual(70);
      expect(quote).not.toMatch(/toxic|narcissist|avoidant|overreact|crazy/i);
    }
  });
});

describe('the one-minute pause', () => {
  test('six slow breaths, in for five seconds and out for five', () => {
    expect(pauseLength()).toBe(60_000);
    expect(pauseAt(0)).toEqual({ phase: 'in', secondsLeft: 60 });
    expect(pauseAt(4_999).phase).toBe('in');
    expect(pauseAt(5_000)).toEqual({ phase: 'out', secondsLeft: 55 });
    expect(pauseAt(10_000).phase).toBe('in');
    expect(pauseAt(59_999)).toEqual({ phase: 'out', secondsLeft: 1 });
    expect(pauseAt(60_000)).toEqual({ phase: 'done', secondsLeft: 0 });
  });

  test('the taps gather while breathing in and spread out while breathing out', () => {
    const gaps = (phase: 'in' | 'out') =>
      BREATH_PULSES[phase].slice(1).map(({ at }, index) => at - BREATH_PULSES[phase][index].at);
    const sorted = (values: number[]) => [...values].sort((a, b) => a - b);
    expect(gaps('in')).toEqual(sorted(gaps('in')).reverse());
    expect(gaps('out')).toEqual(sorted(gaps('out')));
  });
});

describe('starter prompts', () => {
  test('one for each interest, in the order picked, then general ones, three at most', () => {
    expect(startersFor(['work'])).toEqual([
      STARTER_PROMPTS.work,
      GENERAL_STARTERS[0],
      GENERAL_STARTERS[1],
    ]);
    expect(startersFor(['dating', 'overthinking', 'communication', 'work'])).toEqual([
      STARTER_PROMPTS.dating,
      STARTER_PROMPTS.overthinking,
      STARTER_PROMPTS.communication,
    ]);
    // Replaying a conversation is also a general one, and isn't shown twice.
    expect(startersFor(['overthinking'])).toEqual(GENERAL_STARTERS);
    expect(startersFor([])).toEqual(GENERAL_STARTERS);
  });

  test('each interest has its own prompt', () => {
    expect(STARTER_PROMPTS).toEqual({
      overthinking: 'I can’t stop replaying a conversation.',
      decisions: 'I’m stuck between two choices.',
      work: 'Something happened at work or school and I’m not sure how to respond.',
      dating: 'I’m getting mixed signals and don’t know what to make of them.',
      friendship: 'I feel like someone close to me has been distant lately.',
      communication: 'There’s something I want to say, but I don’t know how to put it into words.',
    });
    expect(GENERAL_STARTERS).toEqual([
      'I can’t stop replaying a conversation.',
      'I’m not sure how to interpret something that happened.',
      'I need help figuring out what to say next.',
    ]);
  });
});

test('a call cut off when the app was closed ends at its last line, and can become a card', async () => {
  const { useCallsStore: store } = jest.requireActual<
    typeof import('@/infrastructure/stores/calls-store')
  >('@/infrastructure/stores/calls-store');
  store.setState({
    calls: [
      {
        id: 'c1',
        startedAt: '2026-12-13T10:00:00.000Z',
        endedAt: null,
        voice: 'warm',
        input: 'voice',
        lines: [
          { id: 't1', at: '2026-12-13T10:00:02.000Z', speaker: 'guide', text: 'Hi.' },
          { id: 't2', at: '2026-12-13T10:00:30.000Z', speaker: 'you', text: 'She left early' },
        ],
        concern: null,
        session: null,
        reflectionId: null,
      },
    ],
  });
  await store.persist.rehydrate();
  expect(store.getState().calls[0]).toMatchObject({
    endedAt: '2026-12-13T10:00:30.000Z',
    pending: 'She left early',
  });
  store.setState({ calls: [] });
});
