/**
 * Whether an account may use the app: only one that confirmed being 18 or older. The answer comes
 * from the account's own Firestore record, read with the caller's own ID token, so clearing a
 * browser's storage or editing the app changes nothing, and the Worker needs no Google secret. The
 * Firestore rules let the outcome be written once and never changed. Kept apart from the token
 * check so it has no dependencies.
 */
import { ageNotConfirmed, ageUnknown, underAge } from './errors.js';
import { report } from './log.js';

/** How long a yes is remembered in this Worker's memory. A no is never remembered. */
const REMEMBER_MS = 5 * 60_000;
const MOST_REMEMBERED = 5_000;
const READ_WITHIN_MS = 5_000;

const adults = new Map<string, number>();

type StoredText = { stringValue?: unknown } | undefined;
const isSet = (field: StoredText) =>
  typeof field?.stringValue === 'string' && field.stringValue !== '';

/**
 * Lets an adult's account through and refuses any other. If the record can't be read, nobody gets
 * through: the app says it couldn't connect, and the person can try again.
 */
export async function requireAdult(
  uid: string,
  token: string,
  projectId: string,
  now = Date.now(),
): Promise<void> {
  if ((adults.get(uid) ?? 0) > now) {
    return;
  }
  adults.delete(uid);
  let response: Response;
  let fields: { adultConfirmedAt?: StoredText; ageBlockedAt?: StoredText } | undefined;
  try {
    response = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${encodeURIComponent(uid)}` +
        '?mask.fieldPaths=adultConfirmedAt&mask.fieldPaths=ageBlockedAt',
      {
        headers: { authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(READ_WITHIN_MS),
      },
    );
    if (response.ok) {
      ({ fields } = (await response.json()) as { fields?: typeof fields });
    }
  } catch {
    throw ageUnknown();
  }
  if (response.status === 404) {
    throw ageNotConfirmed();
  }
  if (!response.ok) {
    // The status only: nothing about whose record it was.
    report('age: record not readable', { status: response.status });
    throw ageUnknown();
  }
  if (isSet(fields?.ageBlockedAt)) {
    throw underAge();
  }
  if (!isSet(fields?.adultConfirmedAt)) {
    throw ageNotConfirmed();
  }
  if (adults.size >= MOST_REMEMBERED) {
    adults.clear();
  }
  adults.set(uid, now + REMEMBER_MS);
}

/** When an account is deleted, so what's remembered here goes too. */
export function forgetAge(uid: string): void {
  adults.delete(uid);
}
