import { parsePublicEnv } from '@/infrastructure/backend/env';

describe('parsePublicEnv', () => {
  test('accepts a valid URL and key, trimming spaces and trailing slashes', () => {
    expect(
      parsePublicEnv({
        supabaseUrl: ' https://abc.supabase.co/ ',
        supabasePublishableKey: ' sb_publishable_123 ',
      }),
    ).toEqual({
      supabaseUrl: 'https://abc.supabase.co',
      supabasePublishableKey: 'sb_publishable_123',
    });
  });

  test('accepts the local Supabase URL', () => {
    expect(
      parsePublicEnv({ supabaseUrl: 'http://127.0.0.1:54321', supabasePublishableKey: 'key' })
        .supabaseUrl,
    ).toBe('http://127.0.0.1:54321');
  });

  test('treats missing or malformed values as not configured', () => {
    const notConfigured = { supabaseUrl: null, supabasePublishableKey: null };
    expect(parsePublicEnv({})).toEqual(notConfigured);
    expect(
      parsePublicEnv({ supabaseUrl: 'abc.supabase.co', supabasePublishableKey: '   ' }),
    ).toEqual(notConfigured);
  });
});
