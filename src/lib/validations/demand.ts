import { z } from "zod";
import { addMinutes } from "date-fns";

/**
 * Validação para o aceite de demanda.
 * Exige um prazo de conclusão no futuro (mínimo 15 minutos).
 */
export const acceptDemandSchema = z.object({
  scheduledConclusion: z
    .string()
    .min(1, { message: "Informe uma data e horário válidos" })
    .refine(
      (value) => {
        const date = new Date(value);
        return !isNaN(date.getTime()) && date > addMinutes(new Date(), 14);
      },
      { message: "O prazo deve ser pelo menos 15 minutos no futuro" }
    ),
  observation: z
    .string()
    .max(500, { message: "A observação deve ter no máximo 500 caracteres" })
    .optional(),
});

export type AcceptDemandInput = z.infer<typeof acceptDemandSchema>;

/**
 * Validação para criação de demanda (ajustada para os novos campos se necessário).
 */
export const createDemandSchema = z
  .object({
    description: z.string().trim().min(5, "Descrição muito curta"),
    deadline: z
      .string()
      .min(1, "Informe a data e o horário de entrega")
      .transform((value) => new Date(value))
      .refine((value) => !Number.isNaN(value.getTime()), "Prazo inválido"),
    clientId: z.string().uuid("Cliente inválido"),
    sectorId: z.string().uuid("Setor inválido"),
    responsibleIds: z.array(z.string().uuid()).default([]),
    observations: z.string().optional(),
    broadcastType: z.enum(["SECTOR", "PORTFOLIO"]).optional(),
    targetId: z.string().uuid().optional(),
  })
  .superRefine((data, context) => {
    const hasBroadcastType = Boolean(data.broadcastType);
    const hasTargetId = Boolean(data.targetId);

    if (hasBroadcastType !== hasTargetId) {
      context.addIssue({
        code: "custom",
        message: "Selecione um destino válido para a distribuição em massa",
        path: ["targetId"],
      });
    }

    if (data.responsibleIds.length === 0 && !hasBroadcastType) {
      context.addIssue({
        code: "custom",
        message: "Selecione ao menos um usuário ou grupo responsável",
        path: ["responsibleIds"],
      });
    }
  });
