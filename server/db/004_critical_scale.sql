-- Scoring against published thresholds and against the other institutions.
ALTER TABLE indicators DROP CONSTRAINT indicators_method_check;
ALTER TABLE indicators ADD CONSTRAINT indicators_method_check CHECK (method IN ('higher','lower','band','scale','points'));
ALTER TABLE institution_indicators DROP CONSTRAINT institution_indicators_method_check;
ALTER TABLE institution_indicators ADD CONSTRAINT institution_indicators_method_check CHECK (method IN ('higher','lower','band','scale','points'));
ALTER TABLE institutions ADD COLUMN emblem_license text;
