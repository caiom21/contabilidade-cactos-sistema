-- Migration 032 — Create tax_benefits table
-- @since v11.0 — Catalog of fiscal benefits (PRODEPE, Cesta Básica, etc.)

CREATE TABLE IF NOT EXISTS tax_benefits (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo           VARCHAR(30) NOT NULL,  -- PRODEPE | CESTA_BASICA | DIFAL_ISENCAO | REDUCAO_ABC
  nome           VARCHAR(100) NOT NULL,
  descricao      TEXT,
  -- Percentual do benefício em bps
  -- PRODEPE: crédito presumido (ex: 7500 = 75%)
  -- CESTA_BASICA: redução de base (ex: 3333 = 33.33%)
  percentual     INT         NOT NULL,
  decreto_numero VARCHAR(50),
  valid_from     TIMESTAMPTZ NOT NULL,
  valid_until    TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE tax_benefits IS 'Catalog of PE fiscal benefits. SDD v11.0 §3.3';

-- Seed: PRODEPE default (75% crédito presumido)
INSERT INTO tax_benefits (tipo, nome, percentual, decreto_numero, valid_from) VALUES
  ('PRODEPE',     'PRODEPE — Crédito Presumido Geral (75%)', 7500, 'Lei PE 11.675/1999',           '1999-01-01'),
  ('CESTA_BASICA','Cesta Básica PE — Redução de Base 33,33%', 3333, 'RICMS-PE Decreto 44.650/2017', '2017-08-01')
ON CONFLICT DO NOTHING;
