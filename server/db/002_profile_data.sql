-- LHKPN: the press usually reports the net figure only, and sometimes rounds it.
ALTER TABLE lhkpn DROP COLUMN net_wealth;
ALTER TABLE lhkpn ALTER COLUMN total_assets DROP NOT NULL, ALTER COLUMN liabilities DROP NOT NULL, ALTER COLUMN liabilities DROP DEFAULT;
ALTER TABLE lhkpn ADD COLUMN net_reported numeric(18,0), ADD COLUMN rounded boolean NOT NULL DEFAULT false;
ALTER TABLE lhkpn ADD COLUMN net_wealth numeric(18,0) GENERATED ALWAYS AS (coalesce(net_reported, total_assets - coalesce(liabilities, 0))) STORED;
ALTER TABLE lhkpn ADD CONSTRAINT lhkpn_has_value CHECK (net_reported IS NOT NULL OR total_assets IS NOT NULL);
ALTER TABLE lhkpn DROP CONSTRAINT lhkpn_official_id_report_year_key;
CREATE UNIQUE INDEX lhkpn_one_report ON lhkpn (official_id, report_year, (coalesce(report_date, '0001-01-01'::date)));
