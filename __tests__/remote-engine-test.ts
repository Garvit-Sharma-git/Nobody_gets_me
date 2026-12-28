import { EngineError } from '@/application/ports/reflection-engine';
import { SUPPORT_MODES } from '@/domain/onboarding/types';
import { remoteEngine } from '@/infrastructure/ai/remote-engine';

/** What the app sends the AI Worker, with Firebase and the network replaced. */
jest.mock('@/infrastructure/backend/firebase', () => ({
  requireFirebase: () => ({
    auth: { currentUser: { getIdToken: async () => 'token' } },
    db: {},
  }),
}));
jest.mock('@/infrastructure/backend/env', () => ({
  ...jest.requireActual('@/infrastructure/backend/env'),
  env: { ...jest.requireActual('@/infrastructure/backend/env').env, aiUrl: 'https://worker.test' },
}));

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

const answer = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;
const sent = (call = 0) => JSON.parse(fetchMock.mock.calls[call][1].body as string);

describe('the support mode, as the app sends it', () => {
  test.each(SUPPORT_MODES)('%s goes with each turn, as its own field', async (supportMode) => {
    fetchMock.mockResolvedValue(answer({ reply: 'I hear you.', offerCard: false }));
    await remoteEngine.converse({ turns: [{ from: 'you', text: 'Hi' }], supportMode });
    await remoteEngine.converse({
      turns: [
        { from: 'you', text: 'Hi' },
        { from: 'guide', text: 'I hear you.' },
        { from: 'you', text: 'More' },
      ],
      supportMode,
    });
    for (const call of [0, 1]) {
      expect(sent(call)).toMatchObject({ action: 'converse', supportMode });
      // Never inside what the person said.
      expect(JSON.stringify(sent(call).turns)).not.toContain(supportMode);
    }
  });

  test('goes with laying out the card and understanding a reply', async () => {
    fetchMock.mockResolvedValue(answer({}));
    await remoteEngine
      .clarify({ text: 'Something happened', answers: [], supportMode: 'decide' })
      .catch(() => null);
    expect(sent(0)).toMatchObject({ action: 'clarify', supportMode: 'decide' });
    await remoteEngine
      .understand({
        step: 'next-step',
        reply: 'I’ll ask',
        feelings: [],
        needs: [],
        perspectives: [],
        supportMode: 'wording',
      })
      .catch(() => null);
    expect(sent(1)).toMatchObject({ action: 'understand', supportMode: 'wording' });
  });

  test('a used-up month brings the server’s own reset date, and only a real one', async () => {
    fetchMock.mockResolvedValueOnce(
      answer({ error: { code: 'free_limit_reached', resetsOn: '2027-01-01' } }, 402),
    );
    await expect(
      remoteEngine.converse({ turns: [{ from: 'you', text: 'Hi' }], supportMode: 'listen' }),
    ).rejects.toMatchObject({ problem: 'free-limit', resetsOn: '2027-01-01' });

    fetchMock.mockResolvedValueOnce(
      answer({ error: { code: 'free_limit_reached', resetsOn: 'soon' } }, 402),
    );
    const error = await remoteEngine
      .converse({ turns: [{ from: 'you', text: 'Hi' }], supportMode: 'listen' })
      .catch((caught: EngineError) => caught);
    expect(error).toMatchObject({ problem: 'free-limit', resetsOn: null });
  });
});

describe('who people are stays on the phone', () => {
  const turns = [
    { from: 'you' as const, text: 'Kaitlyn told Dev I like him. I’m on 415 555 0134.' },
    { from: 'guide' as const, text: 'What did Dev say to Kaitlyn?' },
    { from: 'you' as const, text: 'kaitlyn won’t tell me, and Zorin said to drop it' },
  ];

  test('the AI sees one stand-in per person, and the reply comes back with their names', async () => {
    fetchMock.mockResolvedValue(
      answer({ reply: 'What would you ask [Person 1], or Person 2?', offerCard: false }),
    );
    const { reply } = await remoteEngine.converse({ turns, supportMode: 'listen' });
    expect(sent().turns.map(({ text }: { text: string }) => text)).toEqual([
      '[Person 1] told [Person 2] I like him. I’m on [number].',
      'What did [Person 2] say to [Person 1]?',
      '[Person 1] won’t tell me, and [Person 3] said to drop it',
    ]);
    expect(reply).toBe('What would you ask Kaitlyn, or Dev?');
  });

  test('every part of the card gets the names back, and nothing sent has them', async () => {
    fetchMock.mockResolvedValue(
      answer({
        title: 'Waiting on [Person 1]',
        summary: 'I texted [Person 1] and haven’t heard back.',
        topic: 'friendship',
        feelings: [],
        needs: [],
        facts: ['[Person 1] left me on read'],
        assumptions: [
          {
            text: '[Person 1] hates me',
            trap: { id: 'mind-reading', quote: '[Person 1] hates me' },
          },
        ],
        unknowns: [],
        perspectives: ['One possibility is [Person 1]’s phone died.'],
        honestQuestion: 'What else could it mean?',
        concern: null,
        reflection: '',
      }),
    );
    const clarity = await remoteEngine.clarify({
      text: 'Riley left me on read. Riley hates me.',
      answers: [{ question: 'When did you text Riley?', answer: 'Tuesday, at 12 Oak Street' }],
      supportMode: 'understand',
    });
    expect(fetchMock.mock.calls[0][1].body).not.toMatch(/riley|oak/i);
    expect(clarity).toMatchObject({
      title: 'Waiting on Riley',
      facts: ['Riley left me on read'],
      assumptions: [{ text: 'Riley hates me', trap: { quote: 'Riley hates me' } }],
      perspectives: ['One possibility is Riley’s phone died.'],
    });
    expect(JSON.stringify(clarity)).not.toContain('Person');
  });

  test('a reworded message keeps the name and address the person wrote', async () => {
    fetchMock.mockResolvedValue(
      answer({ message: 'Hi [Person 1], can we meet at [address]?', tip: '' }),
    );
    const { message } = await remoteEngine.draft({
      style: 'calm',
      draft: 'Priya you never listen. meet me at 12 oak street',
      nextStep: null,
    });
    expect(sent().draft).toBe('[Person 1] you never listen. meet me at [address]');
    expect(message).toBe('Hi Priya, can we meet at 12 oak street?');
  });

  test('a long line full of short names still fits what the Worker takes', async () => {
    fetchMock.mockResolvedValue(answer({}));
    const question = 'Sam and Jo said so. '.repeat(20).slice(0, 400);
    await remoteEngine
      .clarify({ text: 'Hi', answers: [{ question, answer: 'Yes' }], supportMode: 'listen' })
      .catch(() => null);
    expect(sent().answers[0].question.length).toBeLessThanOrEqual(400);
  });
});
