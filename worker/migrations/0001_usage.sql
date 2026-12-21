-- Free sessions and request limits. Ids, months and numbers only: nothing anyone writes.

-- Each account's plan, and how many sessions it used in which month (UTC, "2026-12").
CREATE TABLE usage (
  uid TEXT PRIMARY KEY,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'plus')),
  month TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0
);

-- Sessions already counted, so laying one out again after an edit doesn't count twice.
CREATE TABLE counted_sessions (
  uid TEXT NOT NULL,
  session_id TEXT NOT NULL,
  readings INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL,
  PRIMARY KEY (uid, session_id)
);

-- Requests in the current minute and day, for each account.
CREATE TABLE request_counts (
  uid TEXT NOT NULL,
  bucket TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (uid, bucket)
);
