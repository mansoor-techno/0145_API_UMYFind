-- UMYFind database schema (SRS section 6.1)
-- MySQL 8.0

CREATE DATABASE IF NOT EXISTS umyfind
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE umyfind;

-- Student and admin accounts
CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  nim           VARCHAR(20)  NULL UNIQUE,
  email         VARCHAR(100) NOT NULL UNIQUE,
  phone         VARCHAR(20)  NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('STUDENT', 'ADMIN') NOT NULL DEFAULT 'STUDENT',
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Item categories. custom_fields holds the dynamic form fields:
-- [{ "key": "brand", "label": "Brand", "type": "text", "required": false }]
CREATE TABLE IF NOT EXISTS categories (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(40) NOT NULL UNIQUE,
  icon          VARCHAR(30) NOT NULL DEFAULT 'other',
  custom_fields JSON NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Lost and found reports
CREATE TABLE IF NOT EXISTS item_reports (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  user_id          INT NOT NULL,
  category_id      INT NOT NULL,
  type             ENUM('LOST', 'FOUND') NOT NULL,
  title            VARCHAR(100) NOT NULL,
  description      TEXT NULL,
  location         VARCHAR(150) NOT NULL,
  event_date       DATE NOT NULL,
  storage_location VARCHAR(150) NULL,
  photo_url        VARCHAR(255) NULL,
  attributes       JSON NULL,
  show_contact     BOOLEAN NOT NULL DEFAULT FALSE,
  status           ENUM('OPEN', 'CLAIMED', 'RETURNED', 'CLOSED') NOT NULL DEFAULT 'OPEN',
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_reports_user     FOREIGN KEY (user_id)     REFERENCES users(id)      ON DELETE RESTRICT,
  CONSTRAINT fk_reports_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
  INDEX idx_reports_status_type (status, type),
  INDEX idx_reports_created (created_at)
);

-- Ownership claims on found reports
CREATE TABLE IF NOT EXISTS claim_requests (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  report_id         INT NOT NULL,
  claimant_id       INT NOT NULL,
  proof_description TEXT NOT NULL,
  proof_photo_url   VARCHAR(255) NULL,
  contact_phone     VARCHAR(20) NOT NULL,
  status            ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  admin_note        VARCHAR(255) NULL,
  reviewed_by       INT NULL,
  reviewed_at       DATETIME NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_claims_report   FOREIGN KEY (report_id)   REFERENCES item_reports(id) ON DELETE CASCADE,
  CONSTRAINT fk_claims_claimant FOREIGN KEY (claimant_id) REFERENCES users(id)        ON DELETE RESTRICT,
  CONSTRAINT fk_claims_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id)        ON DELETE SET NULL,
  INDEX idx_claims_status (status)
);

-- Refresh tokens (supporting table). Only the SHA-256 hash is stored.
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
