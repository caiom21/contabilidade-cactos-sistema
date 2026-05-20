import { z } from 'zod';
import { addMinutes } from 'date-fns';

/**
 * Validação para o aceite de demanda.
 * Exige um prazo de conclusão no futuro (mínimo 15 minutos).
 */
export const acceptDemandSchema = z.object({
  scheduledConclusion: z
    .string()
    .min(1, { message: 'Informe uma data e horário válidos' })
    .transform((val) => new Date(val))
    .refine((date) => !isNaN(date.getTime()), { message: 'Data inválida' })
    .refine(
      (date) => date > addMinutes(new Date(), 14), // 14 para dar margem de erro de segundos
      { message: 'O prazo deve ser pelo menos 15 minutos no futuro' }
    ),
  observation: z
    .string()
    .max(500, { message: 'A observação deve ter no máximo 500 caracteres' })
    .optional(),
});

export type AcceptDemandInput = z.infer<typeof acceptDemandSchema>;

/**
 * Validação para criação de demanda (ajustada para os novos campos se necessário).
 */
export const createDemandSchema = z.object({
  description: z.string().min(5, "Descrição muito curta"),
  deadline: z.string().transform(val => new Date(val)),
  clientId: z.string().uuid("Cliente inválido"),
  sectorId: z.string().uuid("Setor inválido"),
  responsibleIds: z.array(z.string().uuid()).min(1, "Selecione ao menos um responsável"),
  observations: z.string().optional(),
});
