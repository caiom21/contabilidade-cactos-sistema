import { z } from "zod";
import { DocumentType, DocumentStatus } from "@prisma/client";

export const DocumentSchema = z.object({
  clientId: z.string().uuid("Selecione um cliente válido"),
  /// @deprecated Use categoryId instead
  documentType: z.nativeEnum(DocumentType, { message: "Tipo de documento inválido" }).optional(),
  // v5.0 — Categoria hierárquica (obrigatória em novos uploads)
  categoryId: z.string().uuid("Selecione uma categoria").optional(),
  dueDate: z.coerce.date({ message: "Data de vencimento inválida" }).optional().nullable(),
  competencia: z.coerce.date({ message: "Competência inválida" }).optional().nullable(),
  tags: z.array(z.string()).default([]),
  // v5.0 — Extra metadata (validado dinamicamente por categoria)
  extraMetadata: z.record(z.string(), z.unknown()).optional().default({}),
  // Filled server-side from multipart form
  fileName: z.string().min(1).optional(),
  fileSize: z.number().positive().optional(),
  mimeType: z.string().optional(),
  storagePath: z.string().optional(),
});

export const UpdateDocumentSchema = z.object({
  status: z.nativeEnum(DocumentStatus).optional(),
  dueDate: z.coerce.date().optional().nullable(),
  competencia: z.coerce.date().optional().nullable(),
  tags: z.array(z.string()).optional(),
  categoryId: z.string().uuid().optional(),
  extraMetadata: z.record(z.string(), z.unknown()).optional(),
});

export type DocumentInput = z.infer<typeof DocumentSchema>;
export type UpdateDocumentInput = z.infer<typeof UpdateDocumentSchema>;
