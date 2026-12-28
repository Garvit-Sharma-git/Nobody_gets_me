/**
 * What the Worker deletes by itself, every hour (`triggers` in wrangler.jsonc): counts that no
 * longer decide anything, and, once the owner turns it on, accounts whose email was never
 * confirmed. The two are separate, so one failing never stops the other.
 */
import { kindOf, report } from './log.js';
import { deleteUnconfirmed, GoogleRefused, type UpkeepEnv } from './unconfirmed.js';
import { expireCounts } from './usage.js';

export async function upkeep(env: UpkeepEnv, now = Date.now()): Promise<void> {
  try {
    await expireCounts(env.DB, now);
  } catch (error) {
    failed('counts', error);
  }
  try {
    const found = await deleteUnconfirmed(env, now);
    if (found && found.count > 0) {
      // How many, never whose.
      report(found.deleted ? 'upkeep: accounts deleted' : 'upkeep: accounts to delete', {
        count: found.count,
      });
    }
  } catch (error) {
    failed('accounts', error);
  }
}

/** The kind of problem only, never its message. */
const failed = (part: 'accounts' | 'counts', error: unknown) =>
  report(`upkeep: ${part} failed`, {
    kind: kindOf(error),
    ...(error instanceof GoogleRefused ? { status: error.status } : {}),
  });
