-- Migration 005: Persistent Password Reset Tokens & 2FA Backup Code Column Fix
-- Additive / non-destructive migration safe for production databases with existing data.

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMP NOT NULL,
  used_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id ON password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires_at ON password_reset_tokens(expires_at);

-- Non-destructive widening: bcrypt hashes are 60 chars, previous varchar(10) truncated them.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'two_factor_backup_codes'
      AND column_name = 'code'
      AND character_maximum_length IS NOT NULL
      AND character_maximum_length < 255
  ) THEN
    ALTER TABLE two_factor_backup_codes ALTER COLUMN code TYPE VARCHAR(255);
  END IF;
END $$;
