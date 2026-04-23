-- ============================================================
-- Migration 006: Funções RBAC (Isolamento de Acesso)
-- SDD v5.0
-- ============================================================

-- ============================================================
-- user_can_access_client: Verifica se um usuário tem acesso a um cliente
-- Hierarquia: ADMIN > responsible_user > portfolio member > direct permission
-- ============================================================
CREATE OR REPLACE FUNCTION user_can_access_client(
  p_user_id UUID,
  p_client_id UUID
) RETURNS BOOLEAN AS $$
DECLARE
  v_role TEXT;
  v_has_access BOOLEAN := false;
BEGIN
  -- 1. Buscar role do usuário
  SELECT role INTO v_role FROM users WHERE id = p_user_id AND is_active = true;
  IF v_role IS NULL THEN RETURN false; END IF;

  -- 2. ADMIN tem acesso total
  IF v_role = 'ADMIN' THEN RETURN true; END IF;

  -- 3. É o responsável direto do cliente?
  SELECT EXISTS(
    SELECT 1 FROM clients
    WHERE id = p_client_id AND responsible_user_id = p_user_id AND is_active = true
  ) INTO v_has_access;
  IF v_has_access THEN RETURN true; END IF;

  -- 4. Está em um portfólio que contém o cliente?
  SELECT EXISTS(
    SELECT 1
    FROM portfolio_members pm
    JOIN client_portfolio_assignments cpa ON cpa.portfolio_id = pm.portfolio_id
    JOIN client_portfolios cp ON cp.id = pm.portfolio_id
    WHERE pm.user_id = p_user_id
      AND cpa.client_id = p_client_id
      AND cp.is_active = true
  ) INTO v_has_access;
  IF v_has_access THEN RETURN true; END IF;

  -- 5. Permissão direta ao cliente?
  SELECT EXISTS(
    SELECT 1 FROM user_permissions
    WHERE user_id = p_user_id
      AND resource_type = 'CLIENT'
      AND resource_id = p_client_id
      AND (expires_at IS NULL OR expires_at > now())
  ) INTO v_has_access;

  RETURN v_has_access;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================
-- check_document_permission: Controle granular por documento
-- Verifica acesso ao client + permissão por categoria
-- ============================================================
CREATE OR REPLACE FUNCTION check_document_permission(
  p_user_id UUID,
  p_document_id UUID,
  p_action TEXT  -- 'VIEW', 'UPLOAD', 'DOWNLOAD', 'DELETE'
) RETURNS BOOLEAN AS $$
DECLARE
  v_client_id UUID;
  v_category_id UUID;
  v_role TEXT;
  v_has_category_permission BOOLEAN := false;
BEGIN
  -- Buscar documento
  SELECT client_id, category_id INTO v_client_id, v_category_id
  FROM documents WHERE id = p_document_id;
  IF v_client_id IS NULL THEN RETURN false; END IF;

  -- Verificar acesso ao cliente
  IF NOT user_can_access_client(p_user_id, v_client_id) THEN
    RETURN false;
  END IF;

  -- Buscar role
  SELECT role INTO v_role FROM users WHERE id = p_user_id;

  -- ADMIN e ACCOUNTANT com acesso ao client podem tudo (exceto DELETE que requer ADMIN)
  IF v_role = 'ADMIN' THEN RETURN true; END IF;
  IF v_role = 'ACCOUNTANT' AND p_action != 'DELETE' THEN RETURN true; END IF;

  -- Para AUXILIARY: verificar permissão granular por categoria
  IF v_category_id IS NOT NULL THEN
    SELECT EXISTS(
      SELECT 1 FROM user_permissions
      WHERE user_id = p_user_id
        AND resource_type = 'CATEGORY'
        AND resource_id = v_category_id
        AND p_action = ANY(actions)
        AND (expires_at IS NULL OR expires_at > now())
    ) INTO v_has_category_permission;
    IF v_has_category_permission THEN RETURN true; END IF;
  END IF;

  -- Fallback: AUXILIARY pode VIEW e DOWNLOAD se tem acesso ao client
  IF v_role = 'AUXILIARY' AND p_action IN ('VIEW', 'DOWNLOAD') THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$$ LANGUAGE plpgsql STABLE;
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

DROP TRIGGER IF EXISTS trg_calc_immutability ON calculation_sheets;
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
-- ============================================================
-- Migration 008: Materialized Views (Performance Dashboard)
-- SDD v5.0
-- ============================================================

-- ============================================================
-- mv_client_compliance: Visão de compliance por cliente
-- Agrega: total docs, % em dia, docs vencidos, último upload
-- ============================================================
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_client_compliance AS
SELECT
  c.id AS client_id,
  c.nome_razao_social,
  c.cnpj,
  COUNT(d.id) AS total_documents,
  COUNT(d.id) FILTER (WHERE d.status = 'CONCLUIDO') AS completed_documents,
  COUNT(d.id) FILTER (WHERE d.status = 'VENCIDO' OR (d.due_date < now() AND d.status NOT IN ('CONCLUIDO'))) AS overdue_documents,
  COUNT(d.id) FILTER (WHERE d.due_date BETWEEN now() AND now() + interval '7 days' AND d.status NOT IN ('CONCLUIDO')) AS expiring_soon,
  CASE
    WHEN COUNT(d.id) > 0
    THEN ROUND((COUNT(d.id) FILTER (WHERE d.status = 'CONCLUIDO')::numeric / COUNT(d.id)) * 100, 1)
    ELSE 100
  END AS compliance_pct,
  MAX(d.created_at) AS last_upload_at
FROM clients c
LEFT JOIN documents d ON d.client_id = c.id AND d.archived = false
WHERE c.is_active = true
GROUP BY c.id, c.nome_razao_social, c.cnpj;

-- Unique index necessário para REFRESH CONCURRENTLY
CREATE UNIQUE INDEX IF NOT EXISTS uix_mv_client_compliance ON mv_client_compliance(client_id);

-- ============================================================
-- mv_overdue_summary: Resumo de documentos vencidos
-- Agrupado por categoria, cliente, dias de atraso
-- ============================================================
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_overdue_summary AS
SELECT
  d.id AS document_id,
  d.file_name,
  d.due_date,
  d.client_id,
  c.nome_razao_social AS client_name,
  c.cnpj AS client_cnpj,
  d.category_id,
  dc.code AS category_code,
  dc.name AS category_name,
  EXTRACT(DAY FROM (now() - d.due_date))::int AS days_overdue,
  d.status
FROM documents d
JOIN clients c ON c.id = d.client_id
LEFT JOIN document_categories dc ON dc.id = d.category_id
WHERE d.due_date < now()
  AND d.status NOT IN ('CONCLUIDO')
  AND d.archived = false
ORDER BY d.due_date ASC;

CREATE UNIQUE INDEX IF NOT EXISTS uix_mv_overdue_summary ON mv_overdue_summary(document_id);

-- Initial refresh
REFRESH MATERIALIZED VIEW mv_client_compliance;
REFRESH MATERIALIZED VIEW mv_overdue_summary;
-- ============================================================
-- Migration 009: Agendamento pg_cron (se disponível)
-- SDD v5.0
-- ============================================================
-- NOTA: pg_cron requer plano Pro+ do Supabase.
-- Se não disponível, use o endpoint /api/cron/refresh-views como fallback.
-- Para habilitar: Supabase Dashboard → Database → Extensions → pg_cron

-- Verificar se pg_cron está disponível antes de agendar
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- Refresh materialized views a cada 6 horas
    PERFORM cron.schedule(
      'refresh-compliance',
      '0 */6 * * *',
      'REFRESH MATERIALIZED VIEW CONCURRENTLY mv_client_compliance'
    );

    PERFORM cron.schedule(
      'refresh-overdue',
      '0 */6 * * *',
      'REFRESH MATERIALIZED VIEW CONCURRENTLY mv_overdue_summary'
    );

    -- Arquivamento automático de documentos todos os dias às 2h
    PERFORM cron.schedule(
      'auto-archive-documents',
      '0 2 * * *',
      'SELECT auto_archive_documents()'
    );

    RAISE NOTICE 'pg_cron: 3 jobs agendados com sucesso';
  ELSE
    RAISE NOTICE 'pg_cron não disponível. Use /api/cron/refresh-views como fallback.';
  END IF;
END;
$$;
