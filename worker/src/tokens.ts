/**
 * Where a caller's proof is: the account's token in an ordinary request's authorization header, or
 * a single-use ticket when opening the listening WebSocket. Kept apart from the check itself so it has no dependencies.
 */

/**
 * The WebSocket protocol a browser asks for when it opens `/listen`. Browsers can't add headers to
 * a WebSocket, so the web app sends its ticket as a second protocol, `ticket.<ticket>`, beside this
 * one, and the Worker answers with this one only.
 */
export const LISTEN_PROTOCOL = 'nobody-gets-me';

/** The account's token, from the authorization header and nowhere else. */
export function tokenOf(request: Request): string | undefined {
  return /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization')?.trim() ?? '')?.[1];
}

/**
 * The ticket a WebSocket was opened with: a phone's authorization header, `Ticket <ticket>`, or a
 * browser's protocols. An account's token is never accepted here.
 */
export function ticketOf(request: Request): string | undefined {
  const header = /^Ticket\s+(\S+)$/i.exec(request.headers.get('authorization')?.trim() ?? '')?.[1];
  return (
    header ??
    request.headers
      .get('sec-websocket-protocol')
      ?.split(',')
      .map((protocol) => protocol.trim())
      .find((protocol) => protocol.startsWith('ticket.'))
      ?.slice('ticket.'.length)
  );
}

/** Whether a browser opened this WebSocket the web app's way, and so expects the answer. */
export function offersListenProtocol(request: Request): boolean {
  return (
    request.headers
      .get('sec-websocket-protocol')
      ?.split(',')
      .some((protocol) => protocol.trim() === LISTEN_PROTOCOL) ?? false
  );
}
