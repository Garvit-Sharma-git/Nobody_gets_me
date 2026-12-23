/**
 * Where a caller's token is: the authorization header, or, for a browser opening the listening
 * WebSocket, one of its protocols. Kept apart from the check itself so it has no dependencies.
 */

/**
 * The WebSocket protocol a browser asks for when it opens `/listen`. Browsers can't add headers to
 * a WebSocket, so the web app sends its token as a second protocol, `auth.<token>`, alongside this
 * one, and the Worker answers with this one only.
 */
export const LISTEN_PROTOCOL = 'nobody-gets-me';

/** The token from the authorization header, or from a browser WebSocket's protocols. */
export function tokenOf(request: Request): string | undefined {
  const header = request.headers
    .get('authorization')
    ?.replace(/^Bearer\s+/i, '')
    .trim();
  if (header) {
    return header;
  }
  return request.headers
    .get('sec-websocket-protocol')
    ?.split(',')
    .map((protocol) => protocol.trim())
    .find((protocol) => protocol.startsWith('auth.'))
    ?.slice('auth.'.length);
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
