-- Preserve successful evidence independently from the latest collection attempt.
CREATE TABLE IF NOT EXISTS channel_last_good (
 owner TEXT NOT NULL,
 network TEXT NOT NULL,
 payload TEXT NOT NULL,
 checked_at TEXT NOT NULL,
 PRIMARY KEY (owner, network)
);
CREATE TABLE IF NOT EXISTS channel_daily (
 owner TEXT NOT NULL,
 network TEXT NOT NULL,
 day TEXT NOT NULL,
 payload TEXT NOT NULL,
 checked_at TEXT NOT NULL,
 PRIMARY KEY (owner, network, day)
);
-- Seed from existing successful observations without changing live snapshots.
INSERT OR IGNORE INTO channel_last_good(owner,network,payload,checked_at)
 SELECT owner,network,payload,checked_at FROM channel_snapshots
 WHERE json_extract(payload,'$.status')='available';

CREATE INDEX IF NOT EXISTS channel_daily_owner_day ON channel_daily(owner, day DESC, network);
