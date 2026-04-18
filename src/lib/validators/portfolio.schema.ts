import { z } from "zod";

// ============================================================
// Portfolio Schemas
// ============================================================
export const CreatePortfolioSchema = z.object({
  name: z.string().min(1, "Nome obrigatório").max(100),
  description: z.string().max(500).optional(),
});

export const UpdatePortfolioSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  isActive: z.boolean().optional(),
});

// ============================================================
// Portfolio Member Schemas
// ============================================================
export const AddMemberSchema = z.object({
  userId: z.string().uuid("Selecione um usuário válido"),
  permissionLevel: z.enum(["VIEW", "EDIT", "MANAGE"]).default("VIEW"),
});

export const UpdateMemberSchema = z.object({
  permissionLevel: z.enum(["VIEW", "EDIT", "MANAGE"]),
});

// ============================================================
// Client Assignment Schemas
// ============================================================
export const AssignClientsSchema = z.object({
  clientIds: z.array(z.string().uuid()).min(1, "Selecione ao menos um cliente"),
});

// ============================================================
// Permission Grant Schemas
// ============================================================
export const GrantPermissionSchema = z.object({
  userId: z.string().uuid("Selecione um usuário válido"),
  resourceType: z.enum(["PORTFOLIO", "CATEGORY", "CLIENT"]),
  resourceId: z.string().uuid("ID do recurso inválido"),
  actions: z.array(z.string()).min(1, "Selecione ao menos uma ação").default(["VIEW"]),
  expiresAt: z.coerce.date().optional().nullable(),
});

export const RevokePermissionSchema = z.object({
  permissionId: z.string().uuid("ID da permissão inválido"),
});

// ============================================================
// Types
// ============================================================
export type CreatePortfolioInput = z.infer<typeof CreatePortfolioSchema>;
export type UpdatePortfolioInput = z.infer<typeof UpdatePortfolioSchema>;
export type AddMemberInput = z.infer<typeof AddMemberSchema>;
export type GrantPermissionInput = z.infer<typeof GrantPermissionSchema>;
