CREATE TABLE generator_clip_chunks (
 clip_id text NOT NULL,
 owner text NOT NULL,
 chunk_index integer NOT NULL,
 data blob NOT NULL,
 PRIMARY KEY (clip_id, owner, chunk_index)
);
CREATE INDEX generator_clip_chunks_owner_clip ON generator_clip_chunks(owner, clip_id);
