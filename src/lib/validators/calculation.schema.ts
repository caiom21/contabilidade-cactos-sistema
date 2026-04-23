import { z } from "zod";

// ============================================================
// Tax Rule Schemas
// ============================================================
export const CreateTaxRuleSchema = z.object({
  ruleCode: z.string().min(1).max(30),
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  formula: z.record(z.string(), z.unknown()).refine(
    (val) => val && typeof val.type === "string",
    { message: "Fórmula deve conter campo 'type'" }
  ),
  validFrom: z.coerce.date(),
  validUntil: z.coerce.date().optional().nullable(),
});

// ============================================================
// Calculation Sheet Schemas
// ============================================================
export const CreateCalculationSchema = z.object({
  clientId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "ID de cliente inválido"),
  competencia: z.coerce.date(),
  taxRuleVersionId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "ID de regra inválido"),
  baseValue: z.number().positive("Valor base deve ser positivo"),
  notes: z.string().max(1000).optional(),
});

export const ApproveCalculationSchema = z.object({
  notes: z.string().max(1000).optional(),
});

// ============================================================
// Types
// ============================================================
export type CreateTaxRuleInput = z.infer<typeof CreateTaxRuleSchema>;
export type CreateCalculationInput = z.infer<typeof CreateCalculationSchema>;
