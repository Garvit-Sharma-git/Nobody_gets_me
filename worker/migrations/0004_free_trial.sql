-- The free trial: two Clarity Sessions per account, once, never renewed (the owner's decision).
-- Ids and numbers only: nothing anyone writes.

-- How many trial sessions the account has started, and, as a backstop on cost, how many AI and
-- voice requests a free account has made in all.
ALTER TABLE usage ADD COLUMN trial_used INTEGER NOT NULL DEFAULT 0;
ALTER TABLE usage ADD COLUMN ai_used INTEGER NOT NULL DEFAULT 0;
ALTER TABLE usage ADD COLUMN voice_used INTEGER NOT NULL DEFAULT 0;

-- Each trial session, by the random id the app gives it, and how many replies it has had.
CREATE TABLE trial_sessions (
  uid TEXT NOT NULL,
  session_id TEXT NOT NULL,
  replies INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL,
  PRIMARY KEY (uid, session_id)
);
