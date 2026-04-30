import * as z from "zod";

function validateCNPJ(cnpj: string): boolean {
  cnpj = cnpj.replace(/[^\d]+/g, '');
  if (cnpj.length !== 14) return false;

  // Reject known invalid ones
  if (/^(\d)\1+$/.test(cnpj)) return false;

  let tamanho = cnpj.length - 2;
  let numeros = cnpj.substring(0, tamanho);
  const digitos = cnpj.substring(tamanho);
  let soma = 0;
  let pos = tamanho - 7;
  for (let i = tamanho; i >= 1; i--) {
    soma += parseInt(numeros.charAt(tamanho - i)) * pos--;
    if (pos < 2) pos = 9;
  }
  let resultado = soma % 11 < 2 ? 0 : 11 - soma % 11;
  if (resultado !== parseInt(digitos.charAt(0))) return false;

  tamanho = tamanho + 1;
  numeros = cnpj.substring(0, tamanho);
  soma = 0;
  pos = tamanho - 7;
  for (let i = tamanho; i >= 1; i--) {
    soma += parseInt(numeros.charAt(tamanho - i)) * pos--;
    if (pos < 2) pos = 9;
  }
  resultado = soma % 11 < 2 ? 0 : 11 - soma % 11;
  if (resultado !== parseInt(digitos.charAt(1))) return false;

  return true;
}

export const ClientSchema = z.object({
  cnpj: z.string().refine(validateCNPJ, { message: "CNPJ Inválido" }),
  nomeRazaoSocial: z.string().min(3, "Mínimo 3 caracteres"),
  nomeFantasia: z.string().optional().nullable(),
  email: z.string().email("E-mail inválido").optional().nullable(),
  telefone: z.string().optional().nullable(),
  responsibleUserId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Vínculo de usuário inválido"),
  regime: z.string().refine(v => ["SN", "NORMAL"].includes(v), { message: "Selecione o regime tributário" }).default("NORMAL"),
});

export type ClientInput = z.infer<typeof ClientSchema>;
