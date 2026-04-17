import { Role } from "@prisma/client";

// Mapeamento de ações possíveis no sistema (Action) e Recursos (Resource)
export type Action = "CREATE" | "READ" | "UPDATE" | "DELETE" | "DOWNLOAD" | "ALL";
export type Resource = "CLIENT" | "USER" | "AUDIT_LOG" | "ALL";

// Permissões estruturadas por papel
export type Permissions = {
  [K in Role]: {
    [R in Resource]?: Action[];
  };
};

export const ROLE_PERMISSIONS: Permissions = {
  ADMIN: {
    ALL: ["ALL"],
  },
  ACCOUNTANT: {
    CLIENT: ["CREATE", "READ", "UPDATE"], // Exclusão geralmente é bloqueada ou apenas Admin
    USER: ["READ"],
  },
  AUXILIARY: {
    CLIENT: ["READ"],
  },
};

/**
 * Função para centralizar a verificação global de permissões de RBAC.
 */
export function hasPermission(
  role: Role,
  action: Action,
  resource: Resource
): boolean {
  if (role === "ADMIN") return true;

  const allowedActions = ROLE_PERMISSIONS[role]?.[resource];
  if (!allowedActions) return false;

  return allowedActions.includes("ALL") || allowedActions.includes(action);
}
