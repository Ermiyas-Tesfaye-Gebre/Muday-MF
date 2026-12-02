-- MUDAY SAVING AND CREDIT COOPERATIVE (Muday SACCO)
-- Migration 001: Core Relational Schema (MySQL 8.0 InnoDB, utf8mb4)

CREATE TABLE IF NOT EXISTS regional_categories (
  id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_code VARCHAR(16) NOT NULL UNIQUE,
  member_prefix VARCHAR(12) NOT NULL UNIQUE,
  name_en VARCHAR(120) NOT NULL,
  name_am VARCHAR(120) NOT NULL,
  jurisdiction_type ENUM('CHARTERED_CITY', 'REGIONAL_STATE', 'SPECIAL_CATEGORY') NOT NULL,
  capital_hub VARCHAR(80) NULL,
  display_order TINYINT UNSIGNED NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS partner_banks (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  bank_code VARCHAR(24) NOT NULL UNIQUE,
  bank_name_en VARCHAR(140) NOT NULL,
  bank_name_am VARCHAR(140) NOT NULL,
  muday_account_number VARCHAR(64) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  member_code VARCHAR(32) NOT NULL UNIQUE,
  region_category_id TINYINT UNSIGNED NOT NULL,
  role ENUM('MEMBER', 'REGIONAL_ADMIN', 'FINANCE_ADMIN', 'SUPER_ADMIN') NOT NULL DEFAULT 'MEMBER',
  assigned_region_id TINYINT UNSIGNED NULL,
  account_status ENUM('PENDING_INITIAL_SHARE', 'ACTIVE_MEMBER', 'SUSPENDED', 'CLOSED') NOT NULL DEFAULT 'PENDING_INITIAL_SHARE',
  phone_number VARCHAR(24) NOT NULL UNIQUE,
  email VARCHAR(160) NOT NULL UNIQUE,
  telegram_username VARCHAR(80) NULL,
  telegram_chat_id VARCHAR(64) NULL,
  telegram_verified_at DATETIME NULL,
  password_hash VARCHAR(255) NOT NULL,
  preferred_language ENUM('am', 'en') NOT NULL DEFAULT 'am',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_region FOREIGN KEY (region_category_id) REFERENCES regional_categories(id),
  CONSTRAINT fk_users_assigned_region FOREIGN KEY (assigned_region_id) REFERENCES regional_categories(id),
  INDEX idx_users_region_status (region_category_id, account_status),
  INDEX idx_users_role (role),
  INDEX idx_users_tg_chat (telegram_chat_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS member_profiles (
  user_id BIGINT UNSIGNED PRIMARY KEY,
  first_name_en VARCHAR(60) NOT NULL,
  father_name_en VARCHAR(60) NOT NULL,
  grandfather_name_en VARCHAR(60) NOT NULL,
  full_name_en VARCHAR(180) NOT NULL,
  full_name_am VARCHAR(180) NOT NULL,
  gender ENUM('MALE', 'FEMALE', 'OTHER') NOT NULL DEFAULT 'MALE',
  national_kebele_id VARCHAR(64) NOT NULL UNIQUE,
  sub_city_or_zone VARCHAR(120) NOT NULL,
  woreda_kebele VARCHAR(120) NULL,
  residential_address VARCHAR(255) NULL,
  subscribed_share_count INT UNSIGNED NOT NULL DEFAULT 10,
  approved_share_count INT UNSIGNED NOT NULL DEFAULT 0,
  approved_share_amount_etb DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  approved_savings_amount_etb DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  monthly_saving_commitment_etb DECIMAL(15,2) NOT NULL DEFAULT 1000.00,
  initial_share_paid BOOLEAN NOT NULL DEFAULT FALSE,
  initial_share_paid_at DATETIME NULL,
  last_paid_billing_period CHAR(7) NULL,
  last_notified_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_member_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_mp_initial_paid (initial_share_paid),
  INDEX idx_mp_last_period (last_paid_billing_period)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS member_code_sequences (
  region_category_id TINYINT UNSIGNED NOT NULL,
  reg_year SMALLINT UNSIGNED NOT NULL,
  last_seq INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (region_category_id, reg_year),
  CONSTRAINT fk_seq_region FOREIGN KEY (region_category_id) REFERENCES regional_categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  user_agent VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_refresh_user_exp (user_id, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_otps (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  otp_hash CHAR(64) NOT NULL,
  channel ENUM('EMAIL', 'SMS', 'TELEGRAM') NOT NULL DEFAULT 'EMAIL',
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_otp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_otp_user_exp (user_id, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS telegram_link_tokens (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  token VARCHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  consumed_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tg_token_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_tracking_no VARCHAR(32) NOT NULL UNIQUE,
  user_id BIGINT UNSIGNED NOT NULL,
  member_region_id TINYINT UNSIGNED NOT NULL,
  payment_type ENUM('INITIAL_SHARE', 'ADDITIONAL_SHARE', 'MONTHLY_SAVING', 'COMBINED_SHARE_AND_SAVING') NOT NULL,
  billing_period CHAR(7) NOT NULL,
  amount_paid_etb DECIMAL(15,2) NOT NULL,
  share_component_etb DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  saving_component_etb DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  payment_date DATETIME NOT NULL,
  payment_location_city VARCHAR(140) NOT NULL,
  bank_id INT UNSIGNED NOT NULL,
  bank_branch_name VARCHAR(160) NOT NULL,
  bank_reference_no VARCHAR(100) NOT NULL,
  receipt_file_path VARCHAR(512) NOT NULL,
  receipt_original_name VARCHAR(255) NOT NULL,
  receipt_mime_type VARCHAR(64) NOT NULL,
  receipt_file_hash CHAR(64) NOT NULL,
  member_note VARCHAR(500) NULL,
  verification_status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  verified_by_admin_id BIGINT UNSIGNED NULL,
  verified_at DATETIME NULL,
  admin_review_note VARCHAR(500) NULL,
  resubmitted_from_payment_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_payments_region FOREIGN KEY (member_region_id) REFERENCES regional_categories(id),
  CONSTRAINT fk_payments_bank FOREIGN KEY (bank_id) REFERENCES partner_banks(id),
  CONSTRAINT fk_payments_verifier FOREIGN KEY (verified_by_admin_id) REFERENCES users(id),
  CONSTRAINT fk_payments_resubmit FOREIGN KEY (resubmitted_from_payment_id) REFERENCES payments(id),
  INDEX idx_region_status_period (member_region_id, verification_status, billing_period),
  INDEX idx_bank_ref_lookup (bank_id, bank_reference_no),
  INDEX idx_user_type_period (user_id, payment_type, billing_period),
  INDEX idx_location_city (payment_location_city)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_allocations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_id BIGINT UNSIGNED NOT NULL,
  allocation_category ENUM('INITIAL_SHARE', 'ADDITIONAL_SHARE', 'MONTHLY_SAVING') NOT NULL,
  allocated_amount_etb DECIMAL(15,2) NOT NULL,
  allocated_share_count INT UNSIGNED NOT NULL DEFAULT 0,
  billing_period CHAR(7) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_alloc_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE,
  INDEX idx_alloc_payment (payment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_templates (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  template_code VARCHAR(64) NOT NULL UNIQUE,
  obligation_type ENUM('UNPAID_INITIAL_SHARE', 'OVERDUE_MONTHLY_SAVING', 'RECEIPT_APPROVED', 'RECEIPT_REJECTED', 'GENERAL_NOTICE') NOT NULL,
  title_en VARCHAR(160) NOT NULL,
  title_am VARCHAR(160) NOT NULL,
  subject_en VARCHAR(200) NOT NULL,
  subject_am VARCHAR(200) NOT NULL,
  body_en TEXT NOT NULL,
  body_am TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  batch_id CHAR(36) NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  region_category_id TINYINT UNSIGNED NOT NULL,
  obligation_type ENUM('UNPAID_INITIAL_SHARE', 'OVERDUE_MONTHLY_SAVING', 'RECEIPT_APPROVED', 'RECEIPT_REJECTED', 'GENERAL_NOTICE') NOT NULL,
  billing_period CHAR(7) NULL,
  channel ENUM('SMS', 'EMAIL', 'TELEGRAM', 'VOICE_CALL_LOG') NOT NULL,
  recipient_address VARCHAR(180) NOT NULL,
  language_sent ENUM('am', 'en', 'bilingual') NOT NULL DEFAULT 'bilingual',
  template_code VARCHAR(64) NULL,
  message_body TEXT NOT NULL,
  delivery_status ENUM('QUEUED', 'SENT', 'DELIVERED', 'FAILED') NOT NULL DEFAULT 'QUEUED',
  provider_message_id VARCHAR(128) NULL,
  provider_error VARCHAR(500) NULL,
  call_outcome_note VARCHAR(500) NULL,
  triggered_by_admin_id BIGINT UNSIGNED NULL,
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_region FOREIGN KEY (region_category_id) REFERENCES regional_categories(id),
  CONSTRAINT fk_notif_admin FOREIGN KEY (triggered_by_admin_id) REFERENCES users(id),
  INDEX idx_notif_batch (batch_id),
  INDEX idx_notif_user_obl_sent (user_id, obligation_type, sent_at),
  INDEX idx_notif_status_chan (delivery_status, channel),
  INDEX idx_notif_region (region_category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contact_inquiries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(160) NOT NULL,
  phone VARCHAR(32) NOT NULL,
  email VARCHAR(160) NULL,
  region_category_id TINYINT UNSIGNED NULL,
  subject VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('NEW', 'IN_REVIEW', 'RESOLVED') NOT NULL DEFAULT 'NEW',
  admin_note VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_inquiry_region FOREIGN KEY (region_category_id) REFERENCES regional_categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS system_settings (
  setting_key VARCHAR(80) PRIMARY KEY,
  setting_value VARCHAR(500) NOT NULL,
  value_type ENUM('STRING', 'NUMBER', 'BOOLEAN', 'JSON') NOT NULL DEFAULT 'STRING',
  description_en VARCHAR(255) NOT NULL,
  description_am VARCHAR(255) NOT NULL,
  updated_by_admin_id BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_user_id BIGINT UNSIGNED NULL,
  action_type VARCHAR(80) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  summary_en VARCHAR(300) NOT NULL,
  summary_am VARCHAR(300) NOT NULL,
  metadata_json JSON NULL,
  ip_address VARCHAR(64) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_audit_entity (entity_type, entity_id),
  INDEX idx_audit_actor (actor_user_id),
  INDEX idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
