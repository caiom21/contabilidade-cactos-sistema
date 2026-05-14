-- Migration: add_fiscal_calculation_and_ncm_rules
-- Phase 3.4 — Despachante Tributário Inteligente
-- Additive migration: no existing columns are modified or removed

-- Create fiscal_calculations table
CREATE TABLE IF NOT EXISTS fiscal_calculations (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id              UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  client_id                UUID NOT NULL,
  version                  INTEGER NOT NULL DEFAULT 1,

  -- Cenário tributário: DIFAL | ST | ANTECIPACAO_PARCIAL | DIFAL_SIMPLES | ISS | INTERNAL | OUTBOUND | NEEDS_REVIEW
  scenario_type            VARCHAR(30) NOT NULL,

  -- Score de confiança (0-100). < 70 → review_required = true
  confidence_score         INTEGER NOT NULL,
  review_required          BOOLEAN NOT NULL DEFAULT false,
  review_reason            TEXT,

  -- Valores calculados em centavos (BigInt)
  base_calculo             BIGINT NOT NULL,
  nova_base_calculo        BIGINT NOT NULL,
  icms_calculado           BIGINT NOT NULL,
  icms_fcp                 BIGINT NOT NULL DEFAULT 0,
  icms_st_calculado        BIGINT,

  -- Parâmetros em Basis Points (10000 = 100%)
  mva_aplicada             BIGINT,
  aliquota_interna         BIGINT NOT NULL,
  aliquota_interestadual   BIGINT,

  -- Rastreabilidade da decisão
  -- rule_source: NCM_SPECIFIC | MODAL_DEFAULT | SUBST_TRIB | CONFIDENCE_FAILED
  rule_source              VARCHAR(30) NOT NULL,
  decreto_aplicado         VARCHAR(100),
  warnings                 TEXT[] NOT NULL DEFAULT '{}',

  -- Versão do motor de cálculo que gerou este registro
  calculated_by_version    VARCHAR(20) NOT NULL,
  calculated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fiscal_calculations
CREATE INDEX IF NOT EXISTS idx_fiscal_calculations_document_id
  ON fiscal_calculations(document_id);

CREATE INDEX IF NOT EXISTS idx_fiscal_calculations_client_calculated
  ON fiscal_calculations(client_id, calculated_at);

CREATE UNIQUE INDEX IF NOT EXISTS uq_fiscal_calculations_doc_version
  ON fiscal_calculations(document_id, version);

-- ─── ncm_client_rules ────────────────────────────────────────────────────────

-- Create ncm_client_rules table
CREATE TABLE IF NOT EXISTS ncm_client_rules (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id         UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,

  -- NCM de 8 dígitos ao qual a regra se aplica
  ncm               VARCHAR(8) NOT NULL,

  -- Finalidade forçada: REVENDA | USO_CONSUMO | ATIVO_FIXO | MATERIA_PRIMA
  finalidade_compra VARCHAR(20) NOT NULL,
  observacao        TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_ncm_client_rules_client_ncm UNIQUE (client_id, ncm)
);

-- Index for ncm_client_rules
CREATE INDEX IF NOT EXISTS idx_ncm_client_rules_client_id
  ON ncm_client_rules(client_id);
