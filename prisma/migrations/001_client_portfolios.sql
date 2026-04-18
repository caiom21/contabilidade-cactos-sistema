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
