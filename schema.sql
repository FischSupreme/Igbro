CREATE TABLE IF NOT EXISTS invites (
  key_hash TEXT PRIMARY KEY NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  redeemed_at TIMESTAMPTZ,
  member_hash TEXT UNIQUE,
  CHECK ((redeemed_at IS NULL AND member_hash IS NULL) OR (redeemed_at IS NOT NULL AND member_hash IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS munch_usage (
  browser_hash TEXT NOT NULL,
  day DATE NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 0,
  last_minute BIGINT NOT NULL DEFAULT -1,
  PRIMARY KEY(browser_hash, day)
);
