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
