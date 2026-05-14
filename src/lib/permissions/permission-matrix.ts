import { Role } from "@prisma/client";

export type Resource = "CLIENTS" | "DOCUMENTS" | "DEMANDS" | "REPORTS" | "SETTINGS" | "USERS" | "SECTORS" | "AUDIT_LOGS";
export type Action = "CREATE" | "READ" | "UPDATE" | "DELETE" | "DOWNLOAD" | "AUDIT" | "MANAGE";

export interface Permission {
  resource: Resource;
  actions: Action[];
}

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  MASTER: [
    { resource: "CLIENTS", actions: ["CREATE", "READ", "UPDATE", "DELETE", "MANAGE"] },
    { resource: "DOCUMENTS", actions: ["CREATE", "READ", "UPDATE", "DELETE", "DOWNLOAD", "AUDIT"] },
    { resource: "DEMANDS", actions: ["CREATE", "READ", "UPDATE", "DELETE", "MANAGE"] },
    { resource: "REPORTS", actions: ["READ", "DOWNLOAD"] },
    { resource: "SETTINGS", actions: ["READ", "UPDATE", "MANAGE"] },
    { resource: "USERS", actions: ["CREATE", "READ", "UPDATE", "DELETE", "MANAGE"] },
    { resource: "SECTORS", actions: ["CREATE", "READ", "UPDATE", "DELETE", "MANAGE"] },
    { resource: "AUDIT_LOGS", actions: ["READ"] },
  ],
  ADMIN: [
    { resource: "CLIENTS", actions: ["CREATE", "READ", "UPDATE", "DELETE", "MANAGE"] },
    { resource: "DOCUMENTS", actions: ["CREATE", "READ", "UPDATE", "DELETE", "DOWNLOAD", "AUDIT"] },
    { resource: "DEMANDS", actions: ["CREATE", "READ", "UPDATE", "DELETE", "MANAGE"] },
    { resource: "REPORTS", actions: ["READ", "DOWNLOAD"] },
    { resource: "SETTINGS", actions: ["READ", "UPDATE"] },
    { resource: "USERS", actions: ["CREATE", "READ", "UPDATE", "DELETE"] },
    { resource: "SECTORS", actions: ["CREATE", "READ", "UPDATE"] },
    { resource: "AUDIT_LOGS", actions: ["READ"] },
  ],
  GERENTE: [
    { resource: "CLIENTS", actions: ["CREATE", "READ", "UPDATE", "MANAGE"] },
    { resource: "DOCUMENTS", actions: ["CREATE", "READ", "UPDATE", "DOWNLOAD", "AUDIT"] },
    { resource: "DEMANDS", actions: ["CREATE", "READ", "UPDATE", "DELETE", "MANAGE"] },
    { resource: "REPORTS", actions: ["READ", "DOWNLOAD"] },
    { resource: "USERS", actions: ["READ", "UPDATE"] }, // Pode ver subordinados
    { resource: "SECTORS", actions: ["READ"] },
  ],
  COORDENADOR: [
    { resource: "CLIENTS", actions: ["READ", "UPDATE"] },
    { resource: "DOCUMENTS", actions: ["CREATE", "READ", "UPDATE", "DOWNLOAD"] },
    { resource: "DEMANDS", actions: ["CREATE", "READ", "UPDATE", "MANAGE"] },
    { resource: "USERS", actions: ["READ"] }, // Vê subordinados do setor
    { resource: "SECTORS", actions: ["READ"] },
  ],
  USUARIO_COMUM: [
    { resource: "CLIENTS", actions: ["READ"] },
    { resource: "DOCUMENTS", actions: ["CREATE", "READ", "DOWNLOAD"] },
    { resource: "DEMANDS", actions: ["CREATE", "READ", "UPDATE"] },
  ],
  ATENDE: [
    { resource: "DEMANDS", actions: ["CREATE", "READ", "UPDATE"] },
  ],
};
