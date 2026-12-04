-- Migração de segurança: rate limit combinado IP + email + honeypot
-- Substitui a coluna ip_hash por (id, email_hash) para rate limit mais robusto

ALTER TABLE auth_limits RENAME TO auth_limits_old;

CREATE TABLE auth_limits (
    id text NOT NULL,
    email_hash text NOT NULL,
    attempts integer NOT NULL DEFAULT 1,
    window_at integer NOT NULL,
    PRIMARY KEY (id, email_hash)
);

INSERT INTO auth_limits (id, email_hash, attempts, window_at)
SELECT ip_hash, '', attempts, window_at FROM auth_limits_old;

DROP TABLE auth_limits_old;