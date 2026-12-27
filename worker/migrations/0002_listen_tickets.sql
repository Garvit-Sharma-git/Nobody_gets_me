-- Tickets that open the listening WebSocket, once, within half a minute. Only a ticket's SHA-256 is
-- kept, so a copy of this table opens nothing.
CREATE TABLE listen_tickets (
  hash TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX listen_tickets_expiry ON listen_tickets (expires_at);
