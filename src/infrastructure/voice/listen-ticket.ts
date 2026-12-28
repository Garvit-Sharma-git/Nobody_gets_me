import { callWorker } from '@/infrastructure/ai/remote-engine';

/**
 * A ticket for opening the listening WebSocket once, within half a minute. The account's own
 * token is only ever sent in an ordinary request, so it never sits in a WebSocket's opening
 * headers. Null when the Worker can't give one.
 */
export async function listenTicket(): Promise<string | null> {
  try {
    const response = await callWorker('/listen/ticket', {});
    if (!response.ok) {
      return null;
    }
    const { ticket } = (await response.json()) as { ticket?: unknown };
    return typeof ticket === 'string' && /^[A-Za-z0-9_-]{20,}$/.test(ticket) ? ticket : null;
  } catch {
    return null;
  }
}
