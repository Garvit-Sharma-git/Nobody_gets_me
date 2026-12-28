-- Where the hourly upkeep got to in the list of accounts, so each run carries on from the last.
-- `next` is Firebase's own page token. The row goes when the end of the list is reached.
CREATE TABLE upkeep (
  job TEXT PRIMARY KEY,
  next TEXT NOT NULL
);

-- So expiring old rows reads only those rows.
CREATE INDEX usage_month ON usage (month);
CREATE INDEX counted_sessions_at ON counted_sessions (at);
