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
