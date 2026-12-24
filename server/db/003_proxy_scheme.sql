-- A period is scored either with the full indicator set ('core') or with proxies available for every institution ('proxy').
ALTER TABLE indicators ADD COLUMN scheme text NOT NULL DEFAULT 'core' CHECK (scheme IN ('core','proxy'));
ALTER TABLE periods ADD COLUMN scheme text NOT NULL DEFAULT 'core' CHECK (scheme IN ('core','proxy'));
-- Whose measurement a value is: the institution itself, the one it was split from, or a reference institution.
ALTER TABLE indicator_values ADD COLUMN basis text NOT NULL DEFAULT 'own' CHECK (basis IN ('own','predecessor','reference'));
ALTER TABLE indicator_values ADD COLUMN basis_id text, ADD COLUMN basis_en text;
ALTER TABLE criteria ADD COLUMN proxy_name_id text, ADD COLUMN proxy_name_en text, ADD COLUMN proxy_desc_id text, ADD COLUMN proxy_desc_en text;
ALTER TABLE assets DROP CONSTRAINT assets_kind_check;
ALTER TABLE assets ADD CONSTRAINT assets_kind_check CHECK (kind IN ('logo','photo','emblem'));
ALTER TABLE institutions ADD COLUMN emblem_asset_id bigint REFERENCES assets, ADD COLUMN emblem_credit text, ADD COLUMN emblem_source_url text;
ALTER TABLE officials ADD COLUMN photo_license text;
