-- ============================================================
-- Migration 007: Lifecycle Triggers (Imutabilidade + Archival)
-- SDD v5.0
-- ============================================================

-- ============================================================
-- trg_calc_immutability: Impede alteração de campos financeiros
-- em cálculos aprovados (APPROVED)
-- ============================================================
CREATE OR REPLACE FUNCTION enforce_calc_immutability()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status = 'APPROVED' THEN
    -- Campos financeiros são imutáveis após aprovação
    IF NEW.base_value IS DISTINCT FROM OLD.base_value
       OR NEW.calculated_tax IS DISTINCT FROM OLD.calculated_tax
       OR NEW.applied_formula IS DISTINCT FROM OLD.applied_formula
       OR NEW.tax_rule_version_id IS DISTINCT FROM OLD.tax_rule_version_id
       OR NEW.competencia IS DISTINCT FROM OLD.competencia
    THEN
      RAISE EXCEPTION 'Não é permitido alterar campos financeiros de um cálculo aprovado (ID: %)', OLD.id;
    END IF;

    -- Só permite mudar status de APPROVED → CANCELLED (estorno)
    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status != 'CANCELLED' THEN
      RAISE EXCEPTION 'Um cálculo aprovado só pode ser cancelado, não revertido para rascunho (ID: %)', OLD.id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_calc_immutability
  BEFORE UPDATE ON calculation_sheets
  FOR EACH ROW EXECUTE FUNCTION enforce_calc_immutability();

-- ============================================================
-- auto_archive_documents: Arquiva documentos além do período de
-- retenção (baseado em retention_years da categoria)
-- ============================================================
CREATE OR REPLACE FUNCTION auto_archive_documents()
RETURNS void AS $$
DECLARE
  v_count INT;
BEGIN
  WITH archivable AS (
    SELECT d.id
    FROM documents d
    JOIN document_categories dc ON dc.id = d.category_id
    WHERE d.archived = false
      AND d.due_date IS NOT NULL
      AND d.due_date + (dc.retention_years || ' years')::interval < now()
  )
  UPDATE documents SET
    archived = true,
    archived_at = now()
  FROM archivable
  WHERE documents.id = archivable.id;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  
  IF v_count > 0 THEN
    INSERT INTO audit_logs (id, user_id, action, resource, details, hash, previous_hash, created_at)
    VALUES (
      gen_random_uuid(),
      '00000000-0000-0000-0000-000000000000', -- system user
      'AUTO_ARCHIVE',
      'DOCUMENT',
      jsonb_build_object('count', v_count, 'timestamp', now()),
      encode(sha256(('auto_archive_' || now()::text)::bytea), 'hex'),
      NULL,
      now()
    );
  END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- detect_duplicate_document: Detecta documentos duplicados
-- Baseado em: client_id + category_id + competencia + version
-- ============================================================
CREATE OR REPLACE FUNCTION detect_duplicate_document(
  p_client_id UUID,
  p_category_id UUID,
  p_competencia DATE,
  p_version_number INT DEFAULT 1
) RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS(
    SELECT 1 FROM documents
    WHERE client_id = p_client_id
      AND category_id = p_category_id
      AND competencia = p_competencia
      AND version_number = p_version_number
      AND archived = false
  );
END;
$$ LANGUAGE plpgsql STABLE;
