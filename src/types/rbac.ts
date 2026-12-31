import { Role } from "@prisma/client";
import { ROLE_PERMISSIONS, Action as MatrixAction, Resource as MatrixResource } from "@/lib/permissions/permission-matrix";
import { ROLE_HIERARCHY_LEVEL } from "@/lib/permissions/hierarchy-rules";

export type Action = MatrixAction | "ALL" | "APPROVE";
export type Resource =
  | MatrixResource
  | "CLIENT" | "DOCUMENT" | "DEMAND" | "USER" | "SECTOR"
  | "AUDIT" | "DASHBOARD" | "PORTFOLIO" | "CATEGORY"
  | "CALCULATION" | "TAX_RULE" | "PERMISSION" | "SEFAZ" | "ALL";

const resourceAliases: Partial<Record<Resource, MatrixResource>> = {
  CLIENT: "CLIENTS",
  DOCUMENT: "DOCUMENTS",
  DEMAND: "DEMANDS",
  USER: "USERS",
  SECTOR: "SECTORS",
};

/**
 * Verificação centralizada de permissões RBAC.
 */
export function hasPermission(
  role: Role,
  action: Action,
  resource: Resource
): boolean {
  // MASTER e ADMIN têm acesso total em runtime (isento de checagem granular por enquanto)
  if (role === Role.MASTER || role === Role.ADMIN) return true;

  // Busca na matriz de permissões
  // Nota: Mapeamento de recursos legado se necessário
  const matrixResource = resourceAliases[resource] ?? resource as MatrixResource;
  const permissions = ROLE_PERMISSIONS[role];
  
  if (!permissions) return false;

  const resourcePerms = permissions.find(p => p.resource === matrixResource);
  if (!resourcePerms) {
    // Fallback para recursos não mapeados na matriz ainda
    return false;
  }

  return resourcePerms.actions.includes(action as MatrixAction);
}

/**
 * Utilitário para verificar se o papel atual é superior ou igual ao solicitado.
 */
export function isAtLeast(currentRole: Role, targetRole: Role): boolean {
  return ROLE_HIERARCHY_LEVEL[currentRole] <= ROLE_HIERARCHY_LEVEL[targetRole];
}
