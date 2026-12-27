/**
 * Single-use tickets for the listening WebSocket. A WebSocket's opening headers are easier to leak
 * than an ordinary request's, through a proxy's log say, so the account's token never goes in them:
 * a ticket does, and it's worth nothing once used or after half a minute.
 */
import { notSignedIn } from './errors.js';

export const TICKET_SECONDS = 30;

async function hashOf(ticket: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ticket));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** A new ticket for this person: 256 random bits, safe to send as a WebSocket protocol. */
export async function issueTicket(db: D1Database, uid: string): Promise<string> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const ticket = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const now = Date.now();
  await db.batch([
    // Tickets nobody used go as new ones are made.
    db.prepare('DELETE FROM listen_tickets WHERE expires_at <= ?1').bind(now),
    db
      .prepare('INSERT INTO listen_tickets (hash, uid, expires_at) VALUES (?1, ?2, ?3)')
      .bind(await hashOf(ticket), uid, now + TICKET_SECONDS * 1000),
  ]);
  return ticket;
}

/**
 * Uses a ticket up and returns whose it was, or throws. It's one statement, so two WebSockets
 * opened with the same ticket at the same moment can't both get in.
 */
export async function useTicket(db: D1Database, ticket: string | undefined): Promise<string> {
  const used = ticket
    ? await db
        .prepare('DELETE FROM listen_tickets WHERE hash = ?1 RETURNING uid, expires_at')
        .bind(await hashOf(ticket))
        .first<{ uid: string; expires_at: number }>()
    : null;
  if (!used || used.expires_at <= Date.now()) {
    throw notSignedIn();
  }
  return used.uid;
}
