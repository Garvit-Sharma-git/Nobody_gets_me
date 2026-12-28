/**
 * The AI Worker's support modes: what the app may send, and what the AI is told on every turn of a
 * session. The AI itself and the database are stand-ins, so nothing leaves the computer.
 */
import { DEFAULT_SUPPORT_MODE, requestSchema, SUPPORT_MODES } from '../worker/src/contract';
import {
  CONVERSE,
  SUPPORT_MODE_INSTRUCTIONS,
  SUPPORT_MODE_LIMITS,
  supportModeContext,
  TONE,
} from '../worker/src/prompts';

const mockAsk = jest.fn();
jest.mock('../worker/src/ai', () => ({
  ask: (...args: unknown[]) => mockAsk(...args),
  DEFAULT_MODEL: 'test-model',
}));
jest.mock('../worker/src/usage', () => ({
  limitRequests: jest.fn(async () => undefined),
  checkCanStart: jest.fn(async () => undefined),
  alreadyCounted: jest.fn(async () => true),
  rememberCounted: jest.fn(async () => undefined),
  countSession: jest.fn(async () => '2026-12'),
  giveBack: jest.fn(async () => undefined),
  // A free account on its trial, with room left.
  isPlus: jest.fn(async () => false),
  useFreeRequest: jest.fn(async () => undefined),
  trialTurn: jest.fn(async () => false),
  giveBackTrial: jest.fn(async () => undefined),
}));

/**
 * The Worker's request handler. Loaded without a typed import, because its own types (D1, the
 * Cloudflare runtime) are checked by the Worker's typecheck, not the app's.
 */
type ReflectHandler = { handle: (uid: string, request: unknown) => Promise<unknown> };
const { Reflect } = jest.requireActual<{
  Reflect: new (db: unknown, apiKey: string, model: string) => ReflectHandler;
}>('../worker/src/reflect');

const reflect = () => new Reflect({}, 'test-key', 'test-model');

/** The system prompt's task part, as `ask` received it on its `call`-th call. */
const taskOf = (call = 0) => mockAsk.mock.calls[call][2] as string;
/** What the person said, as `ask` received it. */
const contentOf = (call = 0) => mockAsk.mock.calls[call][3] as string;

beforeEach(() => {
  mockAsk.mockReset();
  mockAsk.mockResolvedValue({
    safety: 'none',
    reply: 'It sounds like that’s been on your mind.',
    offer_card: false,
  });
});

describe('the support mode the app sends', () => {
  test('is one of exactly four, or understand when an older app sends none', () => {
    expect(SUPPORT_MODES).toEqual(['listen', 'understand', 'decide', 'wording']);
    const turns = [{ from: 'you', text: 'Something happened.' }];
    for (const supportMode of SUPPORT_MODES) {
      const parsed = requestSchema.parse({ action: 'converse', turns, supportMode });
      expect(parsed).toMatchObject({ supportMode });
    }
    expect(requestSchema.parse({ action: 'converse', turns })).toMatchObject({
      supportMode: DEFAULT_SUPPORT_MODE,
    });
    expect(DEFAULT_SUPPORT_MODE).toBe('understand');
  });

  test('anything else is refused, never guessed at', () => {
    const turns = [{ from: 'you', text: 'Something happened.' }];
    for (const supportMode of ['words', 'therapist', '', 3, null]) {
      expect(requestSchema.safeParse({ action: 'converse', turns, supportMode }).success).toBe(
        false,
      );
    }
  });

  test('comes with a card being laid out and a reply being understood too', () => {
    expect(
      requestSchema.parse({ action: 'clarify', text: 'It happened.', supportMode: 'decide' }),
    ).toMatchObject({ supportMode: 'decide' });
    expect(
      requestSchema.parse({
        action: 'understand',
        step: 'next-step',
        reply: 'I’ll ask her.',
        supportMode: 'wording',
      }),
    ).toMatchObject({ supportMode: 'wording' });
  });
});

describe('what the AI is told', () => {
  test('each mode’s instruction, word for word', () => {
    expect(SUPPORT_MODE_INSTRUCTIONS).toEqual({
      listen:
        'The user prefers a listening-first approach. Give them room to explain the situation. Acknowledge what they have shared without automatically validating every interpretation. Reflect their feelings and the key details they have described. Ask gentle clarifying questions when necessary. Do not immediately jump into advice, solutions, message drafts or action plans. Offer those only when the user asks or clearly needs them to continue.',
      understand:
        "The user prefers understanding and perspective. Help separate observable facts, feelings, assumptions and unanswered questions. Identify where the available information is incomplete. Offer multiple plausible interpretations without presenting them as certain. Help the user distinguish what they know from what they are inferring. Do not claim to know another person's intentions.",
      decide:
        'The user prefers help considering decisions. Clarify what matters to them and what outcome they are hoping for. Present practical options when appropriate and explain the possible trade-offs. Help them consider what they can control and what they cannot. Keep the final decision entirely with the user. Never pressure them towards one choice.',
      wording:
        "The user prefers help expressing themselves. First understand what they want to communicate and to whom. Help them identify the intended tone and message. Offer natural wording or alternative drafts when appropriate. Keep language authentic and respectful. Do not send a message on the user's behalf.",
    });
  });

  test('the rules and safety always outrank the preference', () => {
    expect(SUPPORT_MODE_LIMITS).toMatch(/Never label or diagnose anyone/);
    expect(SUPPORT_MODE_LIMITS).toMatch(/never present this as therapy/);
    expect(SUPPORT_MODE_LIMITS).toMatch(/Never claim to know what another person thinks/);
    expect(SUPPORT_MODE_LIMITS).toMatch(/Don't simply agree with every assumption/);
    expect(SUPPORT_MODE_LIMITS).toMatch(/Don't encourage the person to rely on you/);
    expect(SUPPORT_MODE_LIMITS).toMatch(/The person makes every choice/);
    expect(SUPPORT_MODE_LIMITS).toMatch(/Safety always comes first/);
    // The tone rules and their safety part stay in every prompt, ahead of the preference.
    expect(TONE).toMatch(/Set `safety` first/);
  });

  test.each(SUPPORT_MODES)(
    '%s is in the system prompt of the first turn and every one after, never in what the person said',
    async (mode) => {
      const worker = reflect();
      const first = [{ from: 'you' as const, text: 'My friend hasn’t replied.' }];
      const second = [
        ...first,
        { from: 'guide' as const, text: 'That sounds hard.' },
        { from: 'you' as const, text: 'I keep checking.' },
      ];
      await worker.handle(
        'u1',
        requestSchema.parse({ action: 'converse', turns: first, supportMode: mode }),
      );
      await worker.handle(
        'u1',
        requestSchema.parse({ action: 'converse', turns: second, supportMode: mode }),
      );

      for (const call of [0, 1]) {
        expect(taskOf(call)).toBe(`${supportModeContext(mode)}\n${CONVERSE}`);
        expect(taskOf(call)).toContain(SUPPORT_MODE_INSTRUCTIONS[mode]);
        expect(contentOf(call)).not.toContain(SUPPORT_MODE_INSTRUCTIONS[mode]);
        for (const other of SUPPORT_MODES.filter((each) => each !== mode)) {
          expect(taskOf(call)).not.toContain(SUPPORT_MODE_INSTRUCTIONS[other]);
        }
      }
    },
  );

  test('laying out the card and understanding a reply carry it as well', async () => {
    mockAsk.mockResolvedValueOnce({
      safety: 'none',
      title: 'Waiting on a reply',
      summary: 'I sent a message.',
      topic: 'friendship',
      feelings: [],
      needs: [],
      facts: ['I sent a message.'],
      assumptions: [],
      unknowns: [],
      perspectives: [],
      honest_question: 'What do you know so far?',
      reflection: 'Waiting can feel long.',
    });
    await reflect().handle(
      'u1',
      requestSchema.parse({ action: 'clarify', text: 'I sent a message.', supportMode: 'decide' }),
    );
    expect(taskOf(0)).toContain(SUPPORT_MODE_INSTRUCTIONS.decide);

    mockAsk.mockResolvedValueOnce({
      safety: 'none',
      agrees: true,
      feelings: null,
      needs: null,
      add: null,
      perspective: null,
      next_step: null,
    });
    await reflect().handle(
      'u1',
      requestSchema.parse({
        action: 'understand',
        step: 'next-step',
        reply: 'I’ll wait.',
        supportMode: 'listen',
      }),
    );
    expect(taskOf(1)).toContain(SUPPORT_MODE_INSTRUCTIONS.listen);
  });

  test.each(SUPPORT_MODES)(
    'with %s, crisis words bring up help before the AI is asked',
    async (mode) => {
      await expect(
        reflect().handle(
          'u1',
          requestSchema.parse({
            action: 'converse',
            turns: [{ from: 'you', text: 'I want to end it all' }],
            supportMode: mode,
          }),
        ),
      ).rejects.toMatchObject({ code: 'crisis' });
      expect(mockAsk).not.toHaveBeenCalled();
    },
  );

  test.each(SUPPORT_MODES)(
    'with %s, the AI finding a crisis wins over the preference',
    async (mode) => {
      mockAsk.mockResolvedValue({
        safety: 'crisis',
        reply: 'Here is some advice.',
        offer_card: false,
      });
      await expect(
        reflect().handle(
          'u1',
          requestSchema.parse({
            action: 'converse',
            turns: [{ from: 'you', text: 'Things are really heavy.' }],
            supportMode: mode,
          }),
        ),
      ).rejects.toMatchObject({ code: 'crisis' });
    },
  );
});
