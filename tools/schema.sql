CREATE TABLE IF NOT EXISTS photo_notes (
  photo_id INTEGER PRIMARY KEY,
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 4000),
  visibility TEXT NOT NULL CHECK(visibility IN ('private','public')),
  revision TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS author_sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
