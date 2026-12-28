/**
 * The account record's rules (firestore.rules), field by field, with the field names the app's
 * AccountRecord adapter writes (src/infrastructure/auth/account-setup.ts). Runs against the
 * Firestore emulator only.
 */
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} = require('@firebase/rules-unit-testing');

const compat = require('firebase/compat/app');
require('firebase/compat/firestore');

const { serverTimestamp } = (compat.default ?? compat).firestore.FieldValue;
const now = () => new Date().toISOString();
const thisYear = new Date().getUTCFullYear();

/** A finished setup, as the app writes it. */
const setup = () => ({
  privacyConsent: { version: '2026-12-24.1-draft', acceptedAt: now() },
  safetyAcknowledgedAt: now(),
  onboardingCompletedAt: now(),
  interests: ['dating', 'work'],
  supportMode: 'wording',
});

let env;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-nobody-gets-me',
    firestore: {
      rules: readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

const as = (uid) => env.authenticatedContext(uid).firestore();
const anonymous = () => env.unauthenticatedContext().firestore();
/** A record that's already there, written past the rules, as if by an earlier version. */
const existing = (uid, data) =>
  env.withSecurityRulesDisabled((context) => context.firestore().doc(`users/${uid}`).set(data));

describe('whose record', () => {
  test('1. a signed-in person can read their own record', async () => {
    await existing('alice', { adultConfirmedAt: now() });
    await assertSucceeds(as('alice').doc('users/alice').get());
  });

  test('2. and change the fields it may hold', async () => {
    await existing('alice', { adultConfirmedAt: now() });
    await assertSucceeds(as('alice').doc('users/alice').set(setup(), { merge: true }));
    await assertSucceeds(
      as('alice').doc('users/alice').set({ interests: [], supportMode: null }, { merge: true }),
    );
    await assertSucceeds(
      as('alice').doc('users/alice').set(
        {
          privacyConsent: null,
          safetyAcknowledgedAt: null,
          onboardingCompletedAt: null,
          interests: [],
          supportMode: null,
        },
        { merge: true },
      ),
    );
  });

  test('a new record can start with only the age outcome, as sign-up writes it', async () => {
    await assertSucceeds(as('alice').doc('users/alice').set({ adultConfirmedAt: now() }));
  });

  test('3. nobody can read or write anyone else’s', async () => {
    await existing('bob', { adultConfirmedAt: now() });
    await assertFails(as('alice').doc('users/bob').get());
    await assertFails(as('alice').doc('users/bob').set(setup(), { merge: true }));
    await assertFails(as('alice').doc('users/bob').delete());
    await assertFails(as('alice').doc('users/carol').set({ adultConfirmedAt: now() }));
  });

  test('4. nobody signed out can read or write any', async () => {
    await existing('alice', { adultConfirmedAt: now() });
    await assertFails(anonymous().doc('users/alice').get());
    await assertFails(anonymous().doc('users/alice').set(setup(), { merge: true }));
    await assertFails(anonymous().collection('users').get());
  });

  test('a person may delete their own, with their account', async () => {
    await existing('alice', { adultConfirmedAt: now() });
    await assertSucceeds(as('alice').doc('users/alice').delete());
  });

  test('nothing else in the database can be read or written', async () => {
    await assertFails(as('alice').doc('sessions/alice').set({ text: 'hello' }));
    await assertFails(as('alice').collection('users').get());
  });
});

describe('what a record may hold', () => {
  beforeEach(async () => {
    await existing('alice', { adultConfirmedAt: now() });
  });
  const write = (data) => as('alice').doc('users/alice').set(data, { merge: true });

  test('5. no other fields', async () => {
    await assertFails(write({ plan: 'plus' }));
    await assertFails(write({ birthYear: 2001 }));
    await assertFails(write({ email: 'alice@example.com' }));
  });

  test('6. interests only from the six situations', async () => {
    await assertSucceeds(write({ interests: ['overthinking', 'decisions', 'communication'] }));
    await assertFails(write({ interests: ['astrology'] }));
    await assertFails(write({ interests: 'dating' }));
  });

  test('7. three interests at most', async () => {
    await assertFails(write({ interests: ['dating', 'work', 'decisions', 'friendship'] }));
  });

  test('8. a support mode is listen, understand, decide or wording, or none', async () => {
    for (const supportMode of ['listen', 'understand', 'decide', 'wording', null]) {
      await assertSucceeds(write({ supportMode }));
    }
    for (const supportMode of ['words', 'therapist', '', 3]) {
      await assertFails(write({ supportMode }));
    }
  });

  test('9. consent names a real notice version', async () => {
    await assertSucceeds(
      write({ privacyConsent: { version: '2026-12-24.1-draft', acceptedAt: now() } }),
    );
    await assertSucceeds(write({ privacyConsent: { version: '2027-02-01.2', acceptedAt: now() } }));
    for (const version of ['latest', '', 'x'.repeat(30), 7]) {
      await assertFails(write({ privacyConsent: { version, acceptedAt: now() } }));
    }
    await assertFails(
      write({ privacyConsent: { version: '2026-12-24.1-draft', acceptedAt: now(), note: 'hi' } }),
    );
  });

  test('10. consent, and every other time, is a real timestamp', async () => {
    for (const acceptedAt of ['yesterday', '2026-12-24', '', 1735000000000, 'x'.repeat(40)]) {
      await assertFails(write({ privacyConsent: { version: '2026-12-24.1-draft', acceptedAt } }));
    }
    await assertFails(write({ onboardingCompletedAt: 'done' }));
    await assertFails(write({ safetyAcknowledgedAt: true }));
  });

  test('a request for Plus is only the moment it was asked, or none', async () => {
    await assertSucceeds(write({ plusRequestedAt: now() }));
    await assertSucceeds(write({ plusRequestedAt: null }));
    for (const plusRequestedAt of [true, 'yes', 'Please let me know at sam@example.com', 1]) {
      await assertFails(write({ plusRequestedAt }));
    }
  });

  test('12. no room for anything someone writes in a session', async () => {
    await assertFails(write({ messages: ['They haven’t replied since Tuesday'] }));
    await assertFails(
      write({ onboardingCompletedAt: 'They haven’t replied since Tuesday and I keep checking' }),
    );
    await assertFails(write({ interests: ['They haven’t replied since Tuesday'] }));
  });
});

describe('11. the age outcome', () => {
  test('is the moment it was confirmed, so a birth date can’t be stored in it', async () => {
    await assertFails(
      as('alice').doc('users/alice').set({ adultConfirmedAt: '2001-06-15T00:00:00.000Z' }),
    );
    await assertFails(as('alice').doc('users/alice').set({ adultConfirmedAt: '2001-06' }));
    await assertSucceeds(as('alice').doc('users/alice').set({ adultConfirmedAt: now() }));
  });

  test('can be added once, around New Year too, and never changed or removed', async () => {
    await existing('alice', setup());
    await assertFails(
      as('alice')
        .doc('users/alice')
        .set({ adultConfirmedAt: `${thisYear - 18}-01-01T00:00:00.000Z` }, { merge: true }),
    );
    await assertSucceeds(
      as('alice')
        .doc('users/alice')
        .set({ adultConfirmedAt: `${thisYear - 1}-12-31T23:59:00.000Z` }, { merge: true }),
    );
    await assertFails(
      as('alice').doc('users/alice').set({ adultConfirmedAt: now() }, { merge: true }),
    );
    await assertFails(
      as('alice').doc('users/alice').set({ adultConfirmedAt: null }, { merge: true }),
    );
  });

  test('an older record keeps its outcome while the rest changes', async () => {
    await existing('alice', { adultConfirmedAt: '2024-03-01T10:00:00.000Z' });
    await assertSucceeds(as('alice').doc('users/alice').set(setup(), { merge: true }));
  });
});

describe('settings that follow the account', () => {
  const preferences = () => ({
    revisitReminders: false,
    callVoice: { gender: 'male', style: 'calm' },
    sounds: true,
    pauseAnimal: 'fox',
  });

  test('may hold the four settings, as the app writes them, or none', async () => {
    await existing('alice', setup());
    await assertSucceeds(
      as('alice').doc('users/alice').set({ preferences: preferences() }, { merge: true }),
    );
    await assertSucceeds(
      as('alice')
        .doc('users/alice')
        .set({ preferences: { ...preferences(), callVoice: null } }, { merge: true }),
    );
    await assertSucceeds(
      as('alice').doc('users/alice').set({ preferences: null }, { merge: true }),
    );
  });

  test('only those, each a real choice, and never anything written in a session', async () => {
    await existing('alice', setup());
    const tries = [
      { ...preferences(), note: 'what I wrote' },
      { ...preferences(), sounds: 'yes' },
      { ...preferences(), pauseAnimal: 'dragon' },
      { ...preferences(), callVoice: { gender: 'male', style: 'calm', name: 'Sam' } },
      { ...preferences(), callVoice: { gender: 'other', style: 'calm' } },
      'loud',
    ];
    for (const value of tries) {
      await assertFails(
        as('alice').doc('users/alice').set({ preferences: value }, { merge: true }),
      );
    }
  });
});

describe('the history on every device', () => {
  const name = 'a'.repeat(64);
  const sealedKey = () => ({
    keyId: '0'.repeat(32),
    sealed: 'c2VhbGVk',
    createdAt: serverTimestamp(),
  });
  const entry = (data = 'c2VhbGVk') => ({ data, syncedAt: serverTimestamp() });

  test('only the account itself can read or write its key and entries', async () => {
    await assertSucceeds(as('alice').doc('users/alice/vault/key').set(sealedKey()));
    await assertSucceeds(as('alice').doc(`users/alice/history/${name}`).set(entry()));
    await assertSucceeds(as('alice').doc('users/alice/vault/key').get());
    await assertSucceeds(as('alice').collection('users/alice/history').get());
    await assertFails(as('bob').doc('users/alice/vault/key').get());
    await assertFails(as('bob').collection('users/alice/history').get());
    await assertFails(as('bob').doc(`users/alice/history/${name}`).set(entry()));
    await assertFails(anonymous().doc('users/alice/vault/key').get());
  });

  test('the key is only an id and the sealed key, stamped by the server', async () => {
    await assertFails(
      as('alice')
        .doc('users/alice/vault/key')
        .set({ ...sealedKey(), recoveryKey: 'x' }),
    );
    await assertFails(
      as('alice')
        .doc('users/alice/vault/key')
        .set({ ...sealedKey(), keyId: 'short' }),
    );
    await assertFails(
      as('alice')
        .doc('users/alice/vault/key')
        .set({ ...sealedKey(), sealed: 'x'.repeat(201) }),
    );
    await assertFails(
      as('alice')
        .doc('users/alice/vault/key')
        .set({ ...sealedKey(), createdAt: now() }),
    );
    await assertFails(as('alice').doc('users/alice/vault/other').set(sealedKey()));
  });

  test('an entry is a hashed name with sealed data, or none once deleted', async () => {
    await assertSucceeds(as('alice').doc(`users/alice/history/${name}`).set(entry(null)));
    await assertFails(as('alice').doc('users/alice/history/card-1').set(entry()));
    await assertFails(
      as('alice')
        .doc(`users/alice/history/${name}`)
        .set({ ...entry(), title: 'Waiting on a reply' }),
    );
    await assertFails(
      as('alice').doc(`users/alice/history/${name}`).set({ data: 'x', syncedAt: now() }),
    );
    await assertFails(
      as('alice')
        .doc(`users/alice/history/${name}`)
        .set(entry('x'.repeat(900001))),
    );
  });

  test('the account can delete it all', async () => {
    await assertSucceeds(as('alice').doc('users/alice/vault/key').set(sealedKey()));
    await assertSucceeds(as('alice').doc(`users/alice/history/${name}`).set(entry()));
    await assertSucceeds(as('alice').doc('users/alice/vault/key').delete());
    await assertSucceeds(as('alice').doc(`users/alice/history/${name}`).delete());
  });
});
