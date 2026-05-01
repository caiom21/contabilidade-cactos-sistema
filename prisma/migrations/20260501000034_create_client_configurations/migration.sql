-- Migration 034 — Create client_configurations table
-- @since v11.0 — Per-client automation settings and onboarding state

CREATE TABLE IF NOT EXISTS client_configurations (
  id                       UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id                UUID        NOT NULL UNIQUE REFERENCES clients(id),
  -- SEFAZ automation
  auto_capture_sefaz       BOOLEAN     NOT NULL DEFAULT FALSE,
  capture_interval_hours   INT         NOT NULL DEFAULT 4,
  last_capture_at          TIMESTAMPTZ,
  -- Last NSU queried from SEFAZ
  nsu_last                 VARCHAR(20),
  -- Tax regime: SIMPLES_NACIONAL | NORMAL | MEI
  regime_tributario        VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
  -- Simples Nacional hypothesis: 1 | 2 | 3
  hipotese_simples         SMALLINT,
  uf_principal             VARCHAR(2)  NOT NULL DEFAULT 'PE',
  -- Onboarding steps: 1=Dados | 2=Cert | 3=Validação | 4=Histórico | 5=Concluído
  onboarding_step          SMALLINT    NOT NULL DEFAULT 1,
  onboarding_completed_at  TIMESTAMPTZ,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE client_configurations IS 'Per-client automation config and onboarding state. SDD v11.0 §4.1';
