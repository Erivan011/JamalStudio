-- Text transport avoids D1's large BLOB-to-number-array JSON conversion.
CREATE TABLE generator_clip_parts (
 clip_id text NOT NULL,
 owner text NOT NULL,
 job_id text NOT NULL,
 total_size integer NOT NULL,
 part_index integer NOT NULL,
 size integer NOT NULL,
 data text NOT NULL,
 PRIMARY KEY (clip_id, owner, part_index)
);
