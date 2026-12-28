import { listen } from '@/infrastructure/voice/cartesia-listener.web';

/** The web app's side of opening the listening WebSocket, with the browser and Worker stood in. */

const mockCallWorker = jest.fn();
jest.mock('@/infrastructure/ai/remote-engine', () => ({
  callWorker: (...args: unknown[]) => mockCallWorker(...args),
}));
jest.mock('@/infrastructure/backend/env', () => ({ env: { aiUrl: 'https://ai.example' } }));
jest.mock('@/infrastructure/backend/firebase', () => ({
  requireFirebase: () => ({
    auth: { currentUser: { getIdToken: async () => 'account.token.sig' } },
  }),
}));

const TICKET = 'abcdefghijklmnopqrstuvwxyz_0123';

class FakeSocket {
  static OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: unknown[] = [];
  onopen?: () => void;
  onmessage?: ((event: { data: string }) => void) | null;
  onclose?: (() => void) | null;
  constructor(
    readonly url: string,
    readonly protocols: string[],
  ) {
    FakeSocket.all.push(this);
  }
  send(data: unknown) {
    this.sent.push(data);
  }
  close() {}
  opens() {
    this.readyState = 1;
    this.onopen?.();
  }
}

let port: { onmessage?: (event: { data: ArrayBuffer }) => void };
const settle = () => new Promise((resolve) => setImmediate(resolve));
const before = new Map<string, PropertyDescriptor | undefined>();
const stub = (name: string, value: unknown) => {
  if (!before.has(name)) {
    before.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  }
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
};

beforeAll(() => {
  class FakeContext {
    state = 'running';
    audioWorklet = { addModule: async () => {} };
    createMediaStreamSource() {
      return { connect: () => {}, disconnect: () => {} };
    }
  }
  class FakeNode {
    port = (port = {});
  }
  stub('AudioContext', FakeContext);
  stub('AudioWorkletNode', FakeNode);
  stub('WebSocket', FakeSocket);
  stub('window', globalThis);
  stub('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [] }) } });
  jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
  jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});
afterAll(() => {
  before.forEach((descriptor, name) => {
    if (descriptor) {
      Object.defineProperty(globalThis, name, descriptor);
    } else {
      delete (globalThis as Record<string, unknown>)[name];
    }
  });
  jest.restoreAllMocks();
});
beforeEach(() => {
  FakeSocket.all = [];
  mockCallWorker.mockReset();
});

const handlers = () => ({ onText: jest.fn(), onEnd: jest.fn(), onError: jest.fn() });

test('opens with a fresh ticket, never the account’s token, and keeps what was said meanwhile', async () => {
  let give: (value: unknown) => void = () => {};
  mockCallWorker.mockReturnValue(new Promise((resolve) => (give = resolve)));
  const heard = handlers();
  const hearing = await listen(heard);
  expect(mockCallWorker).toHaveBeenCalledWith('/listen/ticket', {});

  // Spoken, and even finished, before the ticket arrives.
  const sound = new ArrayBuffer(4);
  port.onmessage?.({ data: sound });
  hearing?.stop();
  give({ ok: true, json: async () => ({ ticket: TICKET }) });
  await settle();

  const [socket] = FakeSocket.all;
  expect(socket.protocols).toEqual(['nobody-gets-me', `ticket.${TICKET}`]);
  expect(`${socket.url} ${socket.protocols}`).not.toMatch(/account\.token/);
  expect(socket.url).not.toContain(TICKET);
  socket.opens();
  expect(socket.sent).toEqual([sound, 'close']);
  socket.onmessage?.({ data: '{"type":"transcript","text":"Hello","is_final":true}' });
  socket.onmessage?.({ data: '{"type":"done"}' });
  expect(heard.onEnd).toHaveBeenCalledWith('Hello', expect.any(Boolean));
});

test('says so when there’s no ticket, and opens nothing', async () => {
  for (const answer of [
    { ok: false, json: async () => ({}) },
    { ok: true, json: async () => ({ ticket: 'no, thanks' }) },
  ]) {
    mockCallWorker.mockResolvedValue(answer);
    const heard = handlers();
    await listen(heard);
    await settle();
    expect(heard.onError).toHaveBeenCalledWith('network');
    expect(heard.onEnd).toHaveBeenCalledTimes(1);
  }
  expect(FakeSocket.all).toHaveLength(0);
});
