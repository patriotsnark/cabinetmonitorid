-- Number of civil servants at each institution. Shown for context, never scored.
ALTER TABLE institutions ADD COLUMN staff integer CHECK (staff > 0);
ALTER TABLE institutions ADD COLUMN staff_as_of date;
ALTER TABLE institutions ADD COLUMN staff_note_id text;
ALTER TABLE institutions ADD COLUMN staff_note_en text;
ALTER TABLE institutions ADD COLUMN staff_source_id bigint REFERENCES sources;
