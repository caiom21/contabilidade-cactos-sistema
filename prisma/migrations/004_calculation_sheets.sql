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
