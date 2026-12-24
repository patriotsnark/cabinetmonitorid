-- ICPM schema. Every publishable fact carries a source and a verification status.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TYPE verification AS ENUM ('draft','pending','verified','rejected');
CREATE TYPE dataset AS ENUM ('official','sample');
CREATE TYPE post_category AS ENUM ('coordinating','minister','deputy','cabinet_level');

CREATE TABLE settings (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE users (
  id bigserial PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin','analyst','verifier')),
  password_hash text NOT NULL,
  must_change_password boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  last_login timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  csrf text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE assets (
  id bigserial PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('logo','photo')),
  mime text NOT NULL,
  data bytea NOT NULL,
  width int, height int,
  sha256 text NOT NULL,
  original_name text,
  created_by bigint REFERENCES users,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE documents (
  id bigserial PRIMARY KEY,
  filename text NOT NULL,
  mime text NOT NULL,
  size int NOT NULL,
  sha256 text NOT NULL,
  data bytea NOT NULL,
  pages jsonb NOT NULL DEFAULT '[]',
  dataset dataset NOT NULL DEFAULT 'official',
  uploaded_by bigint REFERENCES users,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sha256, dataset)
);

CREATE TABLE sources (
  id bigserial PRIMARY KEY,
  title text NOT NULL,
  publisher text,
  url text CHECK (url IS NULL OR url ~* '^https?://'),
  document_id bigint REFERENCES documents,
  kind text NOT NULL CHECK (kind IN ('official','media','reference','sample')),
  published_at date,
  accessed_at date,
  dataset dataset NOT NULL DEFAULT 'official'
);

CREATE TABLE institutions (
  id bigserial PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name_id text NOT NULL, name_en text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('coordinating','ministry','agency')),
  sector text NOT NULL,
  dataset dataset NOT NULL DEFAULT 'official',
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE officials (
  id bigserial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  full_name text NOT NULL,
  dataset dataset NOT NULL DEFAULT 'official',
  bio_id text, bio_en text, bio_source_id bigint REFERENCES sources, bio_status verification NOT NULL DEFAULT 'draft',
  party text, party_source_id bigint REFERENCES sources, party_status verification NOT NULL DEFAULT 'draft',
  photo_asset_id bigint REFERENCES assets,
  photo_credit text, photo_source_url text, photo_verified boolean NOT NULL DEFAULT false,
  roster_note_id text, roster_note_en text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX officials_name_trgm ON officials USING gin (full_name gin_trgm_ops);

CREATE TABLE cabinet_events (
  id bigserial PRIMARY KEY,
  event_date date NOT NULL,
  title_id text NOT NULL, title_en text NOT NULL,
  detail_id text, detail_en text,
  decree text,
  source_id bigint REFERENCES sources,
  dataset dataset NOT NULL DEFAULT 'official'
);

CREATE TABLE appointments (
  id bigserial PRIMARY KEY,
  official_id bigint NOT NULL REFERENCES officials ON DELETE CASCADE,
  institution_id bigint NOT NULL REFERENCES institutions,
  category post_category NOT NULL,
  title_id text NOT NULL, title_en text NOT NULL,
  is_primary boolean NOT NULL DEFAULT true,
  start_date date, end_date date,
  end_reason_id text, end_reason_en text,
  decree text,
  source_id bigint REFERENCES sources,
  status verification NOT NULL DEFAULT 'pending',
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);
CREATE INDEX ON appointments (official_id);
CREATE INDEX ON appointments (institution_id) WHERE end_date IS NULL;

CREATE TABLE vacancies (
  id bigserial PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES institutions,
  category post_category NOT NULL,
  title_id text NOT NULL, title_en text NOT NULL,
  since date NOT NULL, filled_at date,
  note_id text, note_en text,
  source_id bigint REFERENCES sources
);

-- Descriptive profile facts. Never read by the scoring engine.
CREATE TABLE official_facts (
  id bigserial PRIMARY KEY,
  official_id bigint NOT NULL REFERENCES officials ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('education','career','public_position','political','business')),
  title_id text NOT NULL, title_en text NOT NULL,
  organization text, degree text, field text,
  year_start text, year_end text,
  source_id bigint REFERENCES sources,
  status verification NOT NULL DEFAULT 'pending',
  created_by bigint REFERENCES users, verified_by bigint REFERENCES users
);
CREATE INDEX ON official_facts (official_id, kind);

CREATE TABLE lhkpn (
  id bigserial PRIMARY KEY,
  official_id bigint NOT NULL REFERENCES officials ON DELETE CASCADE,
  report_year int NOT NULL, report_date date, report_type text,
  land_buildings numeric(18,0), vehicles numeric(18,0), other_movable numeric(18,0),
  securities numeric(18,0), cash numeric(18,0), other_assets numeric(18,0),
  total_assets numeric(18,0) NOT NULL, liabilities numeric(18,0) NOT NULL DEFAULT 0,
  net_wealth numeric(18,0) GENERATED ALWAYS AS (total_assets - liabilities) STORED,
  source_id bigint NOT NULL REFERENCES sources,
  status verification NOT NULL DEFAULT 'pending',
  created_by bigint REFERENCES users, verified_by bigint REFERENCES users,
  UNIQUE (official_id, report_year)
);

CREATE TABLE criteria (
  code text PRIMARY KEY, position int NOT NULL, weight numeric(5,2) NOT NULL CHECK (weight > 0),
  name_id text NOT NULL, name_en text NOT NULL, desc_id text NOT NULL, desc_en text NOT NULL
);
CREATE TABLE dimensions (
  code text PRIMARY KEY, position int NOT NULL,
  name_id text NOT NULL, name_en text NOT NULL, desc_id text NOT NULL, desc_en text NOT NULL
);
-- The common indicator frame. weight is the share within its criterion and must total 100.
-- Each indicator belongs to exactly one diagnostic dimension, so no evidence is counted twice there.
CREATE TABLE indicators (
  id bigserial PRIMARY KEY,
  code text NOT NULL UNIQUE,
  criterion_code text NOT NULL REFERENCES criteria,
  dimension_code text NOT NULL REFERENCES dimensions,
  weight numeric(5,2) NOT NULL CHECK (weight > 0),
  method text NOT NULL CHECK (method IN ('higher','lower','band','scale')),
  params jsonb NOT NULL DEFAULT '{}',
  unit_id text NOT NULL, unit_en text NOT NULL,
  name_id text NOT NULL, name_en text NOT NULL,
  guide_id text NOT NULL, guide_en text NOT NULL,
  ministry_specific boolean NOT NULL DEFAULT false
);
-- Adapts a common indicator slot to an institution's mandate. Weights cannot change here.
CREATE TABLE institution_indicators (
  institution_id bigint NOT NULL REFERENCES institutions ON DELETE CASCADE,
  indicator_id bigint NOT NULL REFERENCES indicators,
  name_id text NOT NULL, name_en text NOT NULL,
  unit_id text NOT NULL, unit_en text NOT NULL,
  method text NOT NULL CHECK (method IN ('higher','lower','band','scale')),
  params jsonb NOT NULL DEFAULT '{}',
  source_hint text,
  PRIMARY KEY (institution_id, indicator_id)
);

CREATE TABLE periods (
  id bigserial PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name_id text NOT NULL, name_en text NOT NULL,
  start_date date NOT NULL, end_date date NOT NULL CHECK (end_date > start_date),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  dataset dataset NOT NULL DEFAULT 'official'
);

CREATE TABLE ai_items (
  id bigserial PRIMARY KEY,
  document_id bigint NOT NULL REFERENCES documents ON DELETE CASCADE,
  institution_id bigint REFERENCES institutions,
  period_id bigint REFERENCES periods,
  engine text NOT NULL, model text,
  kind text NOT NULL CHECK (kind IN ('indicator','budget','commitment','finding','inconsistency','missing','summary')),
  payload jsonb NOT NULL,
  page int, quote text,
  quote_verified boolean NOT NULL DEFAULT false,
  status verification NOT NULL DEFAULT 'pending',
  reviewed_by bigint REFERENCES users, reviewed_at timestamptz,
  created_by bigint REFERENCES users, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON ai_items (document_id, status);

-- official_id NULL means institutional evidence. scope says who it is attributed to.
CREATE TABLE indicator_values (
  id bigserial PRIMARY KEY,
  indicator_id bigint NOT NULL REFERENCES indicators,
  institution_id bigint NOT NULL REFERENCES institutions,
  official_id bigint REFERENCES officials ON DELETE CASCADE,
  scope text NOT NULL DEFAULT 'all' CHECK (scope IN ('all','head','individual')),
  period_id bigint NOT NULL REFERENCES periods,
  baseline numeric, target numeric, actual numeric NOT NULL,
  source_id bigint NOT NULL REFERENCES sources,
  page int, quote text, note_id text, note_en text,
  origin text NOT NULL DEFAULT 'manual' CHECK (origin IN ('manual','import','ai','seed')),
  ai_item_id bigint REFERENCES ai_items,
  status verification NOT NULL DEFAULT 'pending',
  created_by bigint REFERENCES users, created_at timestamptz NOT NULL DEFAULT now(),
  verified_by bigint REFERENCES users, verified_at timestamptz, review_note text,
  CHECK ((scope = 'individual') = (official_id IS NOT NULL))
);
CREATE INDEX ON indicator_values (institution_id, period_id, status);
-- One verified value per slot, so evidence cannot be double counted.
CREATE UNIQUE INDEX one_verified_value ON indicator_values
  (indicator_id, institution_id, period_id, scope, coalesce(official_id, 0)) WHERE status = 'verified';

CREATE TABLE commitments (
  id bigserial PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES institutions,
  official_id bigint REFERENCES officials ON DELETE CASCADE,
  title_id text NOT NULL, title_en text NOT NULL,
  made_on date, due_on date,
  progress text NOT NULL DEFAULT 'not_started' CHECK (progress IN ('not_started','in_progress','delivered','overdue','cancelled')),
  source_id bigint NOT NULL REFERENCES sources,
  ai_item_id bigint REFERENCES ai_items,
  status verification NOT NULL DEFAULT 'pending',
  created_by bigint REFERENCES users, verified_by bigint REFERENCES users
);
CREATE TABLE findings (
  id bigserial PRIMARY KEY,
  official_id bigint REFERENCES officials ON DELETE CASCADE,
  institution_id bigint NOT NULL REFERENCES institutions,
  period_id bigint NOT NULL REFERENCES periods,
  kind text NOT NULL CHECK (kind IN ('achievement','weakness')),
  text_id text NOT NULL, text_en text NOT NULL,
  source_id bigint NOT NULL REFERENCES sources,
  ai_item_id bigint REFERENCES ai_items,
  status verification NOT NULL DEFAULT 'pending',
  created_by bigint REFERENCES users, verified_by bigint REFERENCES users
);

CREATE TABLE assessments (
  id bigserial PRIMARY KEY,
  official_id bigint NOT NULL REFERENCES officials ON DELETE CASCADE,
  period_id bigint NOT NULL REFERENCES periods,
  revision int NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','approved','published','returned','superseded')),
  overall numeric(5,2), classification text NOT NULL,
  completeness numeric(5,2) NOT NULL,
  result jsonb NOT NULL,
  explanation_id text NOT NULL, explanation_en text NOT NULL,
  explanation_engine text NOT NULL DEFAULT 'template',
  methodology_version text NOT NULL,
  created_by bigint REFERENCES users, created_at timestamptz NOT NULL DEFAULT now(),
  submitted_by bigint REFERENCES users, submitted_at timestamptz,
  approved_by bigint REFERENCES users, approved_at timestamptz,
  published_by bigint REFERENCES users, published_at timestamptz,
  review_note text,
  UNIQUE (official_id, period_id, revision),
  CHECK ((classification = 'insufficient') = (overall IS NULL))
);
CREATE UNIQUE INDEX one_published ON assessments (official_id, period_id) WHERE status = 'published';

CREATE TABLE notifications (
  id bigserial PRIMARY KEY, role text NOT NULL, key text NOT NULL, params jsonb NOT NULL DEFAULT '{}',
  link text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE notification_reads (notification_id bigint REFERENCES notifications ON DELETE CASCADE, user_id bigint REFERENCES users ON DELETE CASCADE, PRIMARY KEY (notification_id, user_id));

-- Append only, hash chained.
CREATE TABLE audit_log (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  user_id bigint, user_email text,
  action text NOT NULL, entity text NOT NULL, entity_id text,
  before jsonb, after jsonb, ip text,
  prev_hash text NOT NULL, hash text NOT NULL
);
CREATE FUNCTION audit_immutable() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit_log is append only'; END $$;
CREATE TRIGGER audit_no_change BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION audit_immutable();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON audit_log EXECUTE FUNCTION audit_immutable();
