-- Migration 035 — Add v11.0 columns to documents table
-- Adds: recovery_opportunity, decreto_aplicado
-- @since v11.0 — CactosTaxEngine output columns

ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS recovery_opportunity BOOLEAN     NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS decreto_aplicado     VARCHAR(100);

COMMENT ON COLUMN documents.recovery_opportunity IS 'CactosTaxEngine: ICMS_XML > ICMS_Engine && delta > threshold → potential credit recovery';
COMMENT ON COLUMN documents.decreto_aplicado IS 'CactosTaxEngine: legal decree/basis applied in calculation (e.g. Portaria SF/PE nº 188/2023)';

-- Index for AuditDashboard recovery filter
CREATE INDEX IF NOT EXISTS idx_docs_recovery ON documents(recovery_opportunity) WHERE recovery_opportunity = TRUE;
