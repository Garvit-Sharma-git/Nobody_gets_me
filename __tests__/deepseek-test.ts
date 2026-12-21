import { z } from 'zod';

import { ask, isDeepSeek } from '../worker/src/ai';
import {
  aiClarity,
  aiConverse,
  aiDraft,
  aiFollowUps,
  aiUnderstanding,
} from '../worker/src/contract';

const reply = (content: string, finish = 'stop') =>
  new Response(JSON.stringify({ choices: [{ finish_reason: finish, message: { content } }] }), {
    status: 200,
  });

describe('DeepSeek in the Worker', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  test('every answer the AI gives can be described to it as a JSON Schema', () => {
    for (const shape of [aiConverse, aiFollowUps, aiClarity, aiDraft, aiUnderstanding]) {
      expect(() => JSON.stringify(z.toJSONSchema(shape))).not.toThrow();
    }
  });

  test('picks DeepSeek by the model’s name', () => {
    expect(isDeepSeek('deepseek-flash')).toBe(true);
    expect(isDeepSeek('claude-haiku-4-5')).toBe(false);
  });

  test('sends JSON mode with the shape in the prompt, and checks the answer', async () => {
    const shape = z.object({ safety: z.enum(['none', 'crisis']), message: z.string() });
    const fetchMock = jest.fn(async () => reply('{"safety":"none","message":"Take your time."}'));
    global.fetch = fetchMock as unknown as typeof fetch;
    await expect(ask('key', 'deepseek-flash', 'Task.', 'Hi', shape, 'low')).resolves.toEqual({
      safety: 'none',
      message: 'Take your time.',
    });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.deepseek.com/chat/completions');
    const body = JSON.parse(String(init.body));
    expect(body.response_format).toEqual({ type: 'json_object' });
    expect(body.thinking).toEqual({ type: 'disabled' });
    expect(body.messages[0].content).toMatch(/JSON Schema/);
  });

  test('turns an answer out of shape or cut short into a calm failure', async () => {
    const shape = z.object({ message: z.string() });
    global.fetch = jest.fn(async () => reply('{"other":1}')) as unknown as typeof fetch;
    await expect(ask('key', 'deepseek-flash', 'T', 'Hi', shape, 'low')).rejects.toMatchObject({
      code: 'ai_unavailable',
    });
    global.fetch = jest.fn(async () => reply('{"message":"', 'length')) as unknown as typeof fetch;
    await expect(ask('key', 'deepseek-flash', 'T', 'Hi', shape, 'low')).rejects.toMatchObject({
      code: 'ai_unavailable',
    });
  });

  test('needs its key', async () => {
    await expect(
      ask('', 'deepseek-flash', 'T', 'Hi', z.object({}), 'low'),
    ).rejects.toMatchObject({ code: 'ai_not_configured' });
  });
});
