-- UMYFind database schema (SRS section 6.1)
-- PostgreSQL, hosted on Neon. Safe to run more than once.

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('STUDENT', 'ADMIN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE report_type AS ENUM ('LOST', 'FOUND');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE report_status AS ENUM ('OPEN', 'CLAIMED', 'RETURNED', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE claim_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Student and admin accounts
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  nim           VARCHAR(20)  NULL UNIQUE,
  email         VARCHAR(100) NOT NULL UNIQUE,
  phone         VARCHAR(20)  NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          user_role    NOT NULL DEFAULT 'STUDENT',
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Item categories. custom_fields holds the dynamic form fields:
-- [{ "key": "brand", "label": "Brand", "type": "text", "required": false }]
CREATE TABLE IF NOT EXISTS categories (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          VARCHAR(40) NOT NULL,
  icon          VARCHAR(30) NOT NULL DEFAULT 'other',
  custom_fields JSONB       NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- "Keys" and "keys" count as the same name (CAT-1)
CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_name ON categories (LOWER(name));

-- Lost and found reports
CREATE TABLE IF NOT EXISTS item_reports (
  id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id          INTEGER       NOT NULL REFERENCES users(id)      ON DELETE RESTRICT,
  category_id      INTEGER       NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  type             report_type   NOT NULL,
  title            VARCHAR(100)  NOT NULL,
  description      TEXT          NULL,
  location         VARCHAR(150)  NOT NULL,
  event_date       DATE          NOT NULL,
  storage_location VARCHAR(150)  NULL,
  photo_url        VARCHAR(255)  NULL,
  attributes       JSONB         NULL,
  show_contact     BOOLEAN       NOT NULL DEFAULT FALSE,
  status           report_status NOT NULL DEFAULT 'OPEN',
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_status_type ON item_reports (status, type);
CREATE INDEX IF NOT EXISTS idx_reports_created ON item_reports (created_at);
CREATE INDEX IF NOT EXISTS idx_reports_user ON item_reports (user_id);
CREATE INDEX IF NOT EXISTS idx_reports_category ON item_reports (category_id);

-- Ownership claims on found reports
CREATE TABLE IF NOT EXISTS claim_requests (
  id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  report_id         INTEGER      NOT NULL REFERENCES item_reports(id) ON DELETE CASCADE,
  claimant_id       INTEGER      NOT NULL REFERENCES users(id)        ON DELETE RESTRICT,
  proof_description TEXT         NOT NULL,
  proof_photo_url   VARCHAR(255) NULL,
  contact_phone     VARCHAR(20)  NOT NULL,
  status            claim_status NOT NULL DEFAULT 'PENDING',
  admin_note        VARCHAR(255) NULL,
  reviewed_by       INTEGER      NULL REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at       TIMESTAMPTZ  NULL,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_claims_status ON claim_requests (status);
CREATE INDEX IF NOT EXISTS idx_claims_claimant ON claim_requests (claimant_id);
CREATE INDEX IF NOT EXISTS idx_claims_report ON claim_requests (report_id);

-- CLM-2: the database itself allows only one PENDING claim per student and report
CREATE UNIQUE INDEX IF NOT EXISTS idx_claims_one_pending
  ON claim_requests (report_id, claimant_id) WHERE status = 'PENDING';

-- Refresh tokens (supporting table). Only the SHA-256 hash is stored.
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash CHAR(64)    NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Keeps updated_at current on every UPDATE (DSH-5)
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_users_updated BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_categories_updated BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_reports_updated BEFORE UPDATE ON item_reports
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_claims_updated BEFORE UPDATE ON claim_requests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
