-- Migration 031 — Create tax_rules table
-- @since v11.0 — RICMS-PE proprietary tax engine
-- Hierarchical NCM lookup: 8-digit → 4-digit prefix → modal 20.5%

CREATE TABLE IF NOT EXISTS tax_rules (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  -- NCM completo (8 dígitos) — string vazia para regras de prefixo
  ncm               VARCHAR(8)  NOT NULL,
  -- Primeiros 4 dígitos do NCM
  ncm_prefix        VARCHAR(4)  NOT NULL,
  cest              VARCHAR(7),
  description       TEXT,
  state             VARCHAR(2)  NOT NULL DEFAULT 'PE',
  -- Alíquotas em basis points (10000 = 100%, 2050 = 20.5%)
  aliquota_interna  INT         NOT NULL,
  aliquota_fcp      INT         NOT NULL DEFAULT 0,
  -- MVA original em bps (ex: 5000 = 50%)
  mva_original      INT,
  is_subst_trib     BOOLEAN     NOT NULL DEFAULT FALSE,
  -- Percentual de redução de base em bps
  reducao_base      INT         NOT NULL DEFAULT 0,
  beneficio_tipo    VARCHAR(30),
  decreto_numero    VARCHAR(50),
  decreto_url       TEXT,
  -- Vigência — critical for retroactive auditing
  valid_from        TIMESTAMPTZ NOT NULL,
  valid_until       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID       NOT NULL REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_taxrule_ncm_state    ON tax_rules(ncm, state);
CREATE INDEX IF NOT EXISTS idx_taxrule_prefix_state ON tax_rules(ncm_prefix, state);
CREATE INDEX IF NOT EXISTS idx_taxrule_st           ON tax_rules(is_subst_trib);

COMMENT ON TABLE tax_rules IS 'RICMS-PE tax rules per NCM — managed manually by accountants. SDD v11.0 §3.2';

-- Seed: Alíquota Modal PE (20.5%) — Portaria SF/PE nº 188/2023
INSERT INTO tax_rules (
  ncm, ncm_prefix, description, state,
  aliquota_interna, aliquota_fcp,
  is_subst_trib, reducao_base,
  decreto_numero, valid_from, created_by_user_id
) SELECT
  '', '0000', 'Alíquota Modal — RICMS-PE (20,5%)', 'PE',
  2050, 0, FALSE, 0,
  'Portaria SF/PE nº 188/2023', '2023-01-01',
  id
FROM users LIMIT 1
ON CONFLICT DO NOTHING;
