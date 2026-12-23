/**
 * Reading what Cartesia's speech to text sends back, the same on a phone and in a browser.
 */

/** What Cartesia sends back, read without trusting its shape. */
export type Heard =
  | { kind: 'words'; text: string; final: boolean }
  | { kind: 'done' }
  | { kind: 'error' }
  | { kind: 'other' };

export function readMessage(data: unknown): Heard {
  if (typeof data !== 'string') {
    return { kind: 'other' };
  }
  let message: { type?: unknown; text?: unknown; is_final?: unknown };
  try {
    message = JSON.parse(data);
  } catch {
    return { kind: 'other' };
  }
  if (message.type === 'transcript' && typeof message.text === 'string') {
    return { kind: 'words', text: message.text, final: message.is_final === true };
  }
  if (message.type === 'done') {
    return { kind: 'done' };
  }
  return message.type === 'error' ? { kind: 'error' } : { kind: 'other' };
}

/**
 * Keeps the words as they arrive: the final pieces joined just as Cartesia sends them, and the
 * piece still being heard after them.
 */
export function transcriptOf() {
  let committed = '';
  let interim = '';
  return {
    add(text: string, final: boolean) {
      if (final) {
        committed += text;
        interim = '';
      } else {
        interim = text;
      }
    },
    get text() {
      return `${committed}${interim}`.replace(/\s+/g, ' ').trim();
    },
  };
}
