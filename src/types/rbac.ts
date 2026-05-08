import { UserRole } from "@prisma/client";

// Actions and Resources (v11.2 — Sector-based RBAC)
export type Action = "CREATE" | "READ" | "UPDATE" | "DELETE" | "DOWNLOAD" | "APPROVE" | "MANAGE" | "ALL";
export type Resource =
  | "CLIENT"
  | "USER"
  | "DOCUMENT"
  | "AUDIT"
  | "AUDIT_LOG"
  | "DASHBOARD"
  | "PORTFOLIO"
  | "SECTOR"
  | "CATEGORY"
  | "CALCULATION"
  | "TAX_RULE"
  | "PERMISSION"
  | "DEMAND"
  | "SEFAZ"
  | "ALL";

// Permissions structured by role
type Permissions = {
  [K in UserRole]: {
    [R in Resource]?: Action[];
  };
};

const ROLE_PERMISSIONS: Permissions = {
  ADMIN: {
    ALL: ["ALL"],
  },
  MANAGER: {
    CLIENT: ["CREATE", "READ", "UPDATE"],
    DOCUMENT: ["CREATE", "READ", "UPDATE", "DOWNLOAD"],
    DASHBOARD: ["READ"],
    USER: ["READ"],
    PORTFOLIO: ["READ", "MANAGE"],
    SECTOR: ["READ"],
    CATEGORY: ["READ"],
    CALCULATION: ["CREATE", "READ", "UPDATE", "APPROVE"],
    TAX_RULE: ["READ"],
    DEMAND: ["CREATE", "READ", "UPDATE"],
  },
  COLLABORATOR: {
    CLIENT: ["READ"],
    DOCUMENT: ["READ", "DOWNLOAD", "UPDATE"],
    DASHBOARD: ["READ"],
    PORTFOLIO: ["READ"],
    CATEGORY: ["READ"],
    CALCULATION: ["READ"],
    TAX_RULE: ["READ"],
    DEMAND: ["READ", "UPDATE"],
  },
  REQUESTER: {
    CLIENT: ["READ"],
    DOCUMENT: ["CREATE", "READ"],
    DASHBOARD: ["READ"],
    DEMAND: ["CREATE", "READ"],
  },
};

/**
 * Centralized RBAC permission check.
 */
export function hasPermission(
  role: UserRole,
  action: Action,
  resource: Resource
): boolean {
  if (role === "ADMIN") return true;

  const allowedActions = ROLE_PERMISSIONS[role]?.[resource];
  if (!allowedActions) return false;

  return allowedActions.includes("ALL") || allowedActions.includes(action);
}
