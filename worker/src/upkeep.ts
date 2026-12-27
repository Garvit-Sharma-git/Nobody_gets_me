/**
 * What the Worker deletes by itself, every hour (`triggers` in wrangler.jsonc): counts that no
 * longer decide anything, and, once the owner turns it on, accounts whose email was never
 * confirmed. The two are separate, so one failing never stops the other.
 */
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
      console.log(
        JSON.stringify({
          what: found.deleted ? 'upkeep: accounts deleted' : 'upkeep: accounts to delete',
          count: found.count,
        }),
      );
    }
  } catch (error) {
    failed('accounts', error);
  }
}

/** The kind of problem only, never its message. */
const failed = (part: string, error: unknown) =>
  console.error(
    JSON.stringify({
      what: `upkeep: ${part} failed`,
      kind: (error as Error)?.constructor?.name,
      ...(error instanceof GoogleRefused ? { status: error.status } : {}),
    }),
  );
