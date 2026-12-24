-- Several years on one scheme: the year a figure belongs to, and a short note for each period.
ALTER TABLE indicator_values ADD COLUMN data_year smallint;
ALTER TABLE periods ADD COLUMN note_id text;
ALTER TABLE periods ADD COLUMN note_en text;
