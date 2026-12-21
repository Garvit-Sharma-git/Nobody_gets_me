/** How long the app can sit in the background before it locks again. */
export const RELOCK_AFTER_MS = 60_000;

/** Wrong PINs allowed before each further one has to wait. Four digits are quick to guess. */
const FREE_TRIES = 5;
const FIRST_WAIT_MS = 30_000;
const LONGEST_WAIT_MS = 15 * 60_000;

/** How long to wait after this many wrong PINs in a row: nothing at first, then longer each time. */
export function waitAfter(wrongTries: number): number {
  return wrongTries < FREE_TRIES
    ? 0
    : Math.min(FIRST_WAIT_MS * 2 ** (wrongTries - FREE_TRIES), LONGEST_WAIT_MS);
}
