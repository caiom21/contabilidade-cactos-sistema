-- ============================================================
-- Migration 001: Client Portfolios (Isolamento Multitenant)
-- SDD v5.0
-- ============================================================

-- Enum para nível de permissão dentro de um portfólio
CREATE TYPE portfolio_permission_level AS ENUM ('VIEW', 'EDIT', 'MANAGE');

-- Tabela de Carteiras de Clientes
CREATE TABLE IF NOT EXISTS client_portfolios (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(100) NOT NULL,
  description   TEXT,
  owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_portfolios_owner ON client_portfolios(owner_user_id);

-- Tabela de Membros do Portfólio
CREATE TABLE IF NOT EXISTS portfolio_members (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id     UUID NOT NULL REFERENCES client_portfolios(id) ON DELETE CASCADE,
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission_level portfolio_permission_level NOT NULL DEFAULT 'VIEW',
  granted_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT uq_portfolio_member UNIQUE (portfolio_id, user_id)
);

CREATE INDEX idx_portfolio_members_user ON portfolio_members(user_id);

-- Tabela de Atribuição de Clientes a Carteiras
CREATE TABLE IF NOT EXISTS client_portfolio_assignments (
  portfolio_id UUID NOT NULL REFERENCES client_portfolios(id) ON DELETE CASCADE,
  client_id    UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  assigned_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  assigned_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  PRIMARY KEY (portfolio_id, client_id)
);

CREATE INDEX idx_cpa_client ON client_portfolio_assignments(client_id);

-- Trigger para updated_at automático
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_portfolios_updated_at
  BEFORE UPDATE ON client_portfolios
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
-- ============================================================
-- Migration 002: Taxonomia Hierárquica de Documentos (3 níveis)
-- SDD v5.0
-- ============================================================

-- Tabela de Categorias Hierárquicas
CREATE TABLE IF NOT EXISTS document_categories (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code              VARCHAR(20) NOT NULL UNIQUE,
  name              VARCHAR(100) NOT NULL,
  description       TEXT,
  parent_id         UUID REFERENCES document_categories(id) ON DELETE RESTRICT,
  level             SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 3),
  required_metadata JSONB DEFAULT '{}',
  retention_years   INT NOT NULL DEFAULT 5,
  is_active         BOOLEAN NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_categories_parent ON document_categories(parent_id);
-- Migração 002: Taxonomia (Schema apenas, Dados movidos para seed.ts)
-- ============================================================
-- Triggers e lógica de taxonomia podem vir aqui se necessário
-- ============================================================

-- ============================================================
-- Adicionar category_id na tabela documents
-- ============================================================
ALTER TABLE documents ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES document_categories(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_documents_category ON documents(category_id);

-- ============================================================
-- Migrar dados existentes: document_type → category_id
-- ============================================================
UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'TRAB.FGTS') WHERE document_type = 'FGTS' AND category_id IS NULL;
UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'FISCAL.NF') WHERE document_type = 'NF' AND category_id IS NULL;
UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'FISCAL.ICMS') WHERE document_type = 'ICMS' AND category_id IS NULL;
UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'CERT.CND') WHERE document_type = 'CERT' AND category_id IS NULL;
-- OUTROS ficam sem categoria específica por enquanto
-- ============================================================
-- Migration 003: Permissões Granulares (RBAC Dinâmico)
-- SDD v5.0
-- ============================================================

CREATE TYPE permission_resource_type AS ENUM ('PORTFOLIO', 'CATEGORY', 'CLIENT');

CREATE TABLE IF NOT EXISTS user_permissions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resource_type permission_resource_type NOT NULL,
  resource_id   UUID NOT NULL,
  actions       TEXT[] NOT NULL DEFAULT '{VIEW}',
  granted_by    UUID REFERENCES users(id) ON DELETE SET NULL,
  expires_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT uq_user_permission UNIQUE (user_id, resource_type, resource_id)
);

CREATE INDEX idx_user_permissions_user ON user_permissions(user_id);
CREATE INDEX idx_user_permissions_resource ON user_permissions(resource_type, resource_id);
-- ============================================================
-- Migration 004: Módulo de Cálculos Tributários
-- SDD v5.0
-- ============================================================

CREATE TYPE calculation_status AS ENUM ('DRAFT', 'APPROVED', 'CANCELLED');

-- Versões de Regras Tributárias
CREATE TABLE IF NOT EXISTS tax_rule_versions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_code   VARCHAR(30) NOT NULL,
  name        VARCHAR(100) NOT NULL,
  description TEXT,
  formula     JSONB NOT NULL,
  valid_from  DATE NOT NULL,
  valid_until DATE,
  created_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tax_rules_code ON tax_rule_versions(rule_code);
CREATE INDEX idx_tax_rules_validity ON tax_rule_versions(valid_from, valid_until);

-- Planilhas de Cálculo
CREATE TABLE IF NOT EXISTS calculation_sheets (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id             UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  competencia           DATE NOT NULL,
  tax_rule_version_id   UUID NOT NULL REFERENCES tax_rule_versions(id) ON DELETE RESTRICT,
  base_value            DECIMAL(15,2) NOT NULL,
  calculated_tax        DECIMAL(15,2) NOT NULL,
  applied_formula       JSONB NOT NULL,
  status                calculation_status NOT NULL DEFAULT 'DRAFT',
  notes                 TEXT,
  approved_by           UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at           TIMESTAMPTZ,
  created_by            UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_calc_sheets_client ON calculation_sheets(client_id, competencia);
CREATE INDEX idx_calc_sheets_status ON calculation_sheets(status);

CREATE TRIGGER trg_calc_sheets_updated_at
  BEFORE UPDATE ON calculation_sheets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- SEED: Regras Tributárias Básicas
-- ============================================================
INSERT INTO tax_rule_versions (rule_code, name, description, formula, valid_from) VALUES
  ('SIMPLES_NAC', 'Simples Nacional', 'Cálculo simplificado para ME/EPP',
   '{"type": "tiered", "tiers": [{"max": 180000, "rate": 0.06}, {"max": 360000, "rate": 0.112}, {"max": 720000, "rate": 0.135}, {"max": 1800000, "rate": 0.16}], "deductions": []}',
   '2025-01-01'),
  ('LUCRO_PRES_SERV', 'Lucro Presumido - Serviços', 'Base de 32% aplicável para serviços',
   '{"type": "presumed", "presumption_rate": 0.32, "irpj_rate": 0.15, "csll_rate": 0.09, "additional_rate": 0.10, "additional_threshold": 60000}',
   '2025-01-01'),
  ('LUCRO_PRES_COM', 'Lucro Presumido - Comércio', 'Base de 8% aplicável para comércio',
   '{"type": "presumed", "presumption_rate": 0.08, "irpj_rate": 0.15, "csll_rate": 0.09, "additional_rate": 0.10, "additional_threshold": 60000}',
   '2025-01-01'),
  ('ICMS_SP', 'ICMS São Paulo', 'Alíquota padrão ICMS-SP',
   '{"type": "flat", "rate": 0.18, "reductions": []}',
   '2025-01-01'),
  ('ISS_SP', 'ISS São Paulo', 'Alíquota ISS município de SP',
   '{"type": "flat", "rate": 0.05, "minimum_rate": 0.02}',
   '2025-01-01');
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
-- ============================================================
-- Migration 010: Migração de Dados de Produção (v4 -> v5)
-- Objetivo: Mover dados legados para a nova estrutura de Portfólios e Categorias
-- ============================================================

DO $$
DECLARE
    v_portfolio_id UUID;
    v_admin_id UUID;
BEGIN
    -- 1. Criar Portfólio Geral (se não existir)
    INSERT INTO client_portfolios (name, description, is_active)
    VALUES ('Carteira Geral (Migração)', 'Portfólio automático para migração de dados v4 -> v5', true)
    ON CONFLICT DO NOTHING
    RETURNING id INTO v_portfolio_id;

    -- Se já existia, pegar o ID
    IF v_portfolio_id IS NULL THEN
        SELECT id INTO v_portfolio_id FROM client_portfolios WHERE name = 'Carteira Geral (Migração)' LIMIT 1;
    END IF;

    -- 2. Associar todos os clientes existentes à Carteira Geral
    INSERT INTO client_portfolio_assignments (portfolio_id, client_id, assigned_at)
    SELECT v_portfolio_id, id, now()
    FROM clients
    ON CONFLICT DO NOTHING;

    -- 3. Adicionar todos os usuários ativos como membros da Carteira Geral
    -- Permissão MANAGE para garantir que ninguém perca acesso
    INSERT INTO portfolio_members (portfolio_id, user_id, permission_level)
    SELECT v_portfolio_id, id, 'MANAGE'
    FROM users
    WHERE is_active = true
    ON CONFLICT DO NOTHING;

    -- 4. Refinar Mapeamento de Categorias de Documentos
    -- (Complentando a migration 002 caso algo tenha faltado)
    
    -- FGTS -> TRAB.FGTS
    UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'TRAB.FGTS')
    WHERE document_type = 'FGTS' AND category_id IS NULL;

    -- NF -> FISCAL.NF
    UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'FISCAL.NF')
    WHERE document_type = 'NF' AND category_id IS NULL;

    -- ICMS -> FISCAL.ICMS
    UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'FISCAL.ICMS')
    WHERE document_type = 'ICMS' AND category_id IS NULL;

    -- CERT -> CERT.CND
    UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'CERT.CND')
    WHERE document_type = 'CERT' AND category_id IS NULL;

    -- 5. Enriquecer Audit Logs com resource_id (Onde possível)
    
    -- Logs de Categoria (baseado no JSON de detalhes se existir)
    -- Logs de Documentos
    -- Este passo é opcional e depende da estrutura anterior dos detalhes
    
    RAISE NOTICE 'Migração de dados v4 -> v5 concluída com sucesso.';
END $$;
