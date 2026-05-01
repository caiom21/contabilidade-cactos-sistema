-- Migration 033 — Create client_tax_benefits (N:N)
-- @since v11.0 — Associates clients with their active fiscal benefits

CREATE TABLE IF NOT EXISTS client_tax_benefits (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    UUID        NOT NULL REFERENCES clients(id),
  benefit_id   UUID        NOT NULL REFERENCES tax_benefits(id),
  activated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at   TIMESTAMPTZ,
  notes        TEXT,
  CONSTRAINT uq_client_benefit UNIQUE (client_id, benefit_id)
);

CREATE INDEX IF NOT EXISTS idx_ctb_client_id ON client_tax_benefits(client_id);

COMMENT ON TABLE client_tax_benefits IS 'Active fiscal benefits per client. SDD v11.0 §3.3';
