/**
 * The only way this Worker writes to its logs. Cloudflare keeps them for days, where anyone with
 * the account can read them, so a line can say what kind of thing went wrong and nothing else:
 * never a token, an id, an address, or anything someone wrote or said.
 */

/** Everything that can be logged. Add to this list, never a sentence made from data. */
export type LogEvent =
  | 'AI answer unusable'
  | 'AI request failed'
  | 'AI stopped early'
  | 'admin: accounts failed'
  | 'age: record not readable'
  | 'listen: cartesia refused'
  | 'reflect: request out of shape'
  | 'speak: cartesia refused'
  | 'unexpected failure'
  | 'upkeep: accounts deleted'
  | 'upkeep: accounts failed'
  | 'upkeep: accounts to delete'
  | 'upkeep: counts failed';

export type LogDetails = {
  /** What an error is, such as `APIConnectionError`. Never its message, which can quote people. */
  kind?: string;
  /** The HTTP status another service answered with. */
  status?: number;
  /** Why the AI stopped, such as `max_tokens`. */
  stopReason?: string | null;
  /** Where a request was out of shape, such as `turns.0.text`. Never the value there. */
  paths?: string[];
  /** How many accounts, never whose. */
  count?: number;
};

const MOST_PATHS = 10;

/** A short code name, or `other`: whatever has a space, an @ or any real length never gets in. */
const word = (value: unknown) =>
  typeof value === 'string' && /^[A-Za-z][\w.-]{0,39}$/.test(value) ? value : 'other';

/** Writes one line. Details are rebuilt field by field, so nothing else can ride along. */
export function report(what: LogEvent, details: LogDetails = {}): void {
  const line = {
    what,
    ...(details.kind === undefined ? {} : { kind: word(details.kind) }),
    ...(Number.isInteger(details.status) ? { status: details.status } : {}),
    ...(Number.isInteger(details.count) ? { count: details.count } : {}),
    ...(details.stopReason === undefined ? {} : { stopReason: word(details.stopReason) }),
    ...(details.paths ? { paths: details.paths.slice(0, MOST_PATHS).map(word) } : {}),
  };
  console.warn(JSON.stringify(line));
}

/** What an error is, for `kind`. */
export const kindOf = (error: unknown): string =>
  (error as Error | undefined)?.constructor?.name ?? 'unknown';
