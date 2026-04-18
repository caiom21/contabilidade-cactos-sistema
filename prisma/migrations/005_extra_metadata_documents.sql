-- ============================================================
-- Migration 005: Extra Metadata e Archival em Documents
-- SDD v5.0
-- ============================================================

-- Metadata JSONB extensível por categoria
ALTER TABLE documents ADD COLUMN IF NOT EXISTS extra_metadata JSONB DEFAULT '{}';

-- Campos de arquivamento automático
ALTER TABLE documents ADD COLUMN IF NOT EXISTS archived BOOLEAN DEFAULT false;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_documents_archived ON documents(archived) WHERE archived = false;

-- Adicionar resource_id em audit_logs para rastreamento direto
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS resource_id UUID;
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resource, resource_id);
