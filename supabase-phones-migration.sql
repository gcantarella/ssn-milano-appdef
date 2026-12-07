-- ============================================================
-- Aggiunta recapiti telefonici SSN e Libera Professione (LP)
-- Da eseguire nell'SQL Editor di Supabase
-- ============================================================

ALTER TABLE strutture
  ADD COLUMN IF NOT EXISTS telefono_ssn text,
  ADD COLUMN IF NOT EXISTS telefono_lp text;

NOTIFY pgrst, 'reload schema';
