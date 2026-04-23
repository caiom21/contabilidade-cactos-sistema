import { NFeMetadata } from "./nfe-parser";
import { prisma } from "@/lib/db";

/**
 * Valida se a nota pertence ao tenant (cliente) correto.
 * Uma nota é válida se o CNPJ do emissor ou do destinatário bater com o do cliente.
 */
export function validateNFeTenant(metadata: NFeMetadata, clientCnpj: string): boolean {
  const cleanClientCnpj = clientCnpj.replace(/[^0-9]/g, "");
  const cleanEmit = metadata.emitCNPJ.replace(/[^0-9]/g, "");
  const cleanDest = metadata.destCNPJ.replace(/[^0-9]/g, "");

  return cleanEmit === cleanClientCnpj || cleanDest === cleanClientCnpj;
}

/**
 * Verifica se a chave de acesso já foi processada no sistema.
 */
export async function checkDuplicateAccessKey(accessKey: string): Promise<boolean> {
  if (!accessKey) return false;
  
  const existing = await prisma.document.findUnique({
    where: { accessKey },
    select: { id: true }
  });

  return !!existing;
}
