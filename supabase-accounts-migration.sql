-- ============================================================
-- Migrazione Account & Autenticazione SSN Milano
-- Da eseguire nell'SQL Editor di Supabase (idempotente)
-- ============================================================

-- 1. Tabella utenti applicativi
CREATE TABLE IF NOT EXISTS app_users (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  nome text NOT NULL,
  cognome text NOT NULL,
  nome_normalized text NOT NULL,
  cognome_normalized text NOT NULL,
  password_hash text NOT NULL,
  password_salt text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  active boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT false,
  totp_secret text,
  totp_enabled boolean NOT NULL DEFAULT false,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Aggiunge colonne TOTP se la tabella esiste già da una versione precedente
ALTER TABLE app_users
  ADD COLUMN IF NOT EXISTS totp_secret text,
  ADD COLUMN IF NOT EXISTS totp_enabled boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS app_users_normalized_name_idx
  ON app_users (nome_normalized, cognome_normalized);

-- 2. Tabella sessioni HTTP-only
CREATE TABLE IF NOT EXISTS app_sessions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  ip text,
  user_agent text,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_sessions_user_id ON app_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_app_sessions_expires_at ON app_sessions (expires_at);

-- 3. Tabella audit accessi
CREATE TABLE IF NOT EXISTS app_login_audit (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES app_users(id) ON DELETE SET NULL,
  nome text NOT NULL,
  cognome text NOT NULL,
  ip text,
  user_agent text,
  success boolean NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_login_audit_created_at ON app_login_audit (created_at DESC);

-- 4. Row Level Security: accesso consentito solo alla service role
ALTER TABLE app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_login_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access app_users" ON app_users;
CREATE POLICY "Service role full access app_users"
  ON app_users FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access app_sessions" ON app_sessions;
CREATE POLICY "Service role full access app_sessions"
  ON app_sessions FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access app_login_audit" ON app_login_audit;
CREATE POLICY "Service role full access app_login_audit"
  ON app_login_audit FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- Aggiorna la cache dello schema PostgREST
NOTIFY pgrst, 'reload schema';
