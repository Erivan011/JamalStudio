CREATE TABLE auth_sessions (token_hash text PRIMARY KEY NOT NULL, credential_tag text NOT NULL, expires_at integer NOT NULL);
CREATE TABLE auth_limits (ip_hash text PRIMARY KEY NOT NULL, attempts integer NOT NULL, window_at integer NOT NULL);
