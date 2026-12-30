CREATE TABLE reader_login (
  username TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL,
  kdf_version INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE reader_session (
  token_hash TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL REFERENCES reader_login(owner) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX reader_session_expiry ON reader_session(expires);
--> statement-breakpoint
CREATE INDEX reader_session_owner ON reader_session(owner);
--> statement-breakpoint
CREATE TABLE request_budget (
  bucket TEXT PRIMARY KEY NOT NULL,
  hits INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX request_budget_expiry ON request_budget(expires);
