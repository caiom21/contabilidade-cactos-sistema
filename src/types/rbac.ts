import { Role } from "@prisma/client";

// Actions and Resources (v5.0 — Extended)
export type Action = "CREATE" | "READ" | "UPDATE" | "DELETE" | "DOWNLOAD" | "APPROVE" | "MANAGE" | "ALL";
export type Resource =
  | "CLIENT"
  | "USER"
  | "DOCUMENT"
  | "AUDIT"
  | "AUDIT_LOG"
  | "DASHBOARD"
  | "PORTFOLIO"
  | "CATEGORY"
  | "CALCULATION"
  | "TAX_RULE"
  | "PERMISSION"
  | "ALL";

// Permissions structured by role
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
    CLIENT: ["CREATE", "READ", "UPDATE"],
    DOCUMENT: ["CREATE", "READ", "UPDATE", "DOWNLOAD"],
    DASHBOARD: ["READ"],
    USER: ["READ"],
    AUDIT: [],
    AUDIT_LOG: [],
    PORTFOLIO: ["READ"],
    CATEGORY: ["READ"],
    CALCULATION: ["CREATE", "READ", "UPDATE", "APPROVE"],
    TAX_RULE: ["READ"],
    PERMISSION: [],
  },
  AUXILIARY: {
    CLIENT: ["READ"],
    DOCUMENT: ["READ", "DOWNLOAD"],
    DASHBOARD: ["READ"],
    USER: [],
    AUDIT: [],
    AUDIT_LOG: [],
    PORTFOLIO: [],
    CATEGORY: ["READ"],
    CALCULATION: ["READ"],
    TAX_RULE: [],
    PERMISSION: [],
  },
};

/**
 * Centralized RBAC permission check.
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
