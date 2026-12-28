import AsyncStorage from '@react-native-async-storage/async-storage';

import { SealedSession } from '@/infrastructure/backend/sealed-session';
import { secureStorage } from '@/infrastructure/storage/secure-json-storage';

/** Firebase's session in a browser, kept through the encrypted storage. */
const KEY = 'firebase:authUser:api-key:[DEFAULT]';
const session = { uid: 'u1', stsTokenManager: { refreshToken: 'very-secret' } };

/** Two tabs of one browser: what one posts, the others hear. */
class FakeChannel {
  static open: FakeChannel[] = [];
  listener: ((event: { data: unknown }) => void) | null = null;
  constructor() {
    FakeChannel.open.push(this);
  }
  addEventListener(_kind: string, listener: (event: { data: unknown }) => void) {
    this.listener = listener;
  }
  postMessage(data: unknown) {
    posted.push(data);
    FakeChannel.open.filter((tab) => tab !== this).forEach((tab) => tab.listener?.({ data }));
  }
}
const posted: unknown[] = [];
const realChannel = globalThis.BroadcastChannel;

beforeEach(() => {
  posted.length = 0;
  FakeChannel.open = [];
  globalThis.BroadcastChannel = FakeChannel as unknown as typeof BroadcastChannel;
});
afterEach(() => {
  globalThis.BroadcastChannel = realChannel;
  jest.restoreAllMocks();
});

test('the session comes back as it was, and isn’t readable where it’s kept', async () => {
  const kept = new SealedSession();
  expect(await kept._isAvailable()).toBe(true);
  expect(await kept._get(KEY)).toBeNull();
  await kept._set(KEY, session);
  expect(await kept._get(KEY)).toEqual(session);
  expect(await AsyncStorage.getItem(KEY)).not.toContain('very-secret');
  await kept._remove(KEY);
  expect(await AsyncStorage.getItem(KEY)).toBeNull();
});

test('other tabs hear that it changed, by its name only', async () => {
  const [here, there] = [new SealedSession(), new SealedSession()];
  const [mine, theirs] = [jest.fn(), jest.fn()];
  here._addListener(KEY, mine);
  there._addListener(KEY, theirs);
  await here._set(KEY, session);
  await here._remove(KEY);
  expect(theirs).toHaveBeenCalledTimes(2);
  expect(mine).not.toHaveBeenCalled();
  expect(posted).toEqual([KEY, KEY]);
  there._removeListener(KEY, theirs);
  await here._remove(KEY);
  expect(theirs).toHaveBeenCalledTimes(2);
});

test('a browser that refuses the storage is reported as such, so nothing is written', async () => {
  jest.spyOn(secureStorage, 'setItem').mockRejectedValue(new Error('refused'));
  expect(await new SealedSession()._isAvailable()).toBe(false);
});
