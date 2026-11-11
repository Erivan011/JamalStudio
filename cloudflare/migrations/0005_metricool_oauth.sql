CREATE TABLE metricool_private (id text PRIMARY KEY NOT NULL,payload text NOT NULL);
CREATE TABLE metricool_states (state_hash text PRIMARY KEY NOT NULL,payload text NOT NULL,expires_at integer NOT NULL);
CREATE TABLE metricool_status (id integer PRIMARY KEY NOT NULL,last_attempt text,last_success text,error text,lease_until integer NOT NULL DEFAULT 0);
INSERT INTO metricool_status(id,lease_until) VALUES(1,0);
