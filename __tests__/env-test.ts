import { parsePublicEnv } from '@/infrastructure/backend/env';

describe('parsePublicEnv', () => {
  const full = {
    apiKey: ' AIza-key ',
    authDomain: 'nobody-gets-me.firebaseapp.com',
    projectId: 'nobody-gets-me',
    appId: '1:123:web:abc',
  };

  test('accepts the Firebase web config, trimming spaces', () => {
    expect(parsePublicEnv(full).firebase).toEqual({
      apiKey: 'AIza-key',
      authDomain: 'nobody-gets-me.firebaseapp.com',
      projectId: 'nobody-gets-me',
      appId: '1:123:web:abc',
      messagingSenderId: undefined,
    });
  });

  test('treats a missing or blank value as not configured', () => {
    expect(parsePublicEnv({}).firebase).toBeNull();
    expect(parsePublicEnv({ ...full, appId: '   ' }).firebase).toBeNull();
  });

  test('takes the AI Worker’s address only when it’s a web address, without a trailing slash', () => {
    expect(parsePublicEnv({ ...full, aiUrl: 'https://ai.example.workers.dev/ ' }).aiUrl).toBe(
      'https://ai.example.workers.dev',
    );
    expect(parsePublicEnv({ ...full, aiUrl: 'ai.example.workers.dev' }).aiUrl).toBeNull();
    expect(parsePublicEnv({ ...full, googleWebClientId: ' 123.apps ' }).googleWebClientId).toBe(
      '123.apps',
    );
  });
});
