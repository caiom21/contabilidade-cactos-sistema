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
