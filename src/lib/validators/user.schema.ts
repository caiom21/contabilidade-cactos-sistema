import { z } from "zod";
import { Role } from "@prisma/client";

export const CreateUserSchema = z.object({
  name: z.string().min(3, "Nome deve ter ao menos 3 caracteres"),
  email: z.string().email("E-mail inválido"),
  password: z
    .string()
    .min(12, "Senha deve ter ao menos 12 caracteres")
    .regex(/[A-Z]/, "Deve conter ao menos uma letra maiúscula")
    .regex(/[0-9]/, "Deve conter ao menos um número")
    .regex(/[^A-Za-z0-9]/, "Deve conter ao menos um caractere especial"),
  role: z.nativeEnum(Role).default(Role.USUARIO_COMUM),
  sectorIds: z.array(z.string()).optional(),
  reportsToId: z.string().uuid().optional(),
  tenantId: z.string().uuid().optional(),
});

export const UpdateUserSchema = z.object({
  name: z.string().min(3).optional(),
  role: z.nativeEnum(Role).optional(),
  isActive: z.boolean().optional(),
  sectorIds: z.array(z.string()).optional(),
  reportsToId: z.string().uuid().optional(),
  tenantId: z.string().uuid().optional(),
});

export const UpdateProfileSchema = z.object({
  name: z.string().min(3, "Nome deve ter ao menos 3 caracteres"),
  currentPassword: z.string().min(1, "Senha atual é obrigatória"),
  newPassword: z
    .string()
    .min(12, "Nova senha deve ter ao menos 12 caracteres")
    .optional()
    .or(z.literal("")),
});

export type CreateUserInput = z.infer<typeof CreateUserSchema>;
export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
