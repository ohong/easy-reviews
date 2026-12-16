CREATE TABLE IF NOT EXISTS autocomplete_usage (
  month TEXT PRIMARY KEY,
  requests INTEGER NOT NULL CHECK (requests BETWEEN 1 AND 5000)
);
