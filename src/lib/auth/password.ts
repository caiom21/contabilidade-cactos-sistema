import { hash, compare } from "bcryptjs";

/**
 * Hash de senha usando BcryptJS (Seguro e compatível com Netlify/Serverless)
 */
export async function hashPassword(password: string): Promise<string> {
  return await hash(password, 12);
}

/**
 * Verificar senha (com suporte a fallback para Argon2 e Bcrypt)
 */
export async function verifyPassword(
  hashString: string,
  password: string
): Promise<{ valid: boolean; needsRehash: boolean }> {
  try {
    // Se o hash for Argon2, tentamos usar o módulo argon2 (dinâmico para não quebrar no Netlify)
    if (hashString.startsWith("$argon2")) {
      try {
        const argon2 = await import("argon2");
        const valid = await argon2.verify(hashString, password);
        return { valid, needsRehash: true }; // Sempre migrar Argon2 para Bcrypt no Netlify
      } catch (e) {
        console.warn("[AUTH] Argon2 não disponível no ambiente. Falhando verificação de hash legado.");
        return { valid: false, needsRehash: false };
      }
    }

    // Padrão: Bcrypt
    const valid = await compare(password, hashString);
    
    // Verificar se é um hash antigo do bcrypt ($2a$) que precisa de re-hash para o padrão atual se necessário
    // Mas por enquanto, se validou com bcryptjs, estamos seguros.
    return { valid, needsRehash: false };
    
  } catch (error) {
    console.error("[verifyPassword] Erro na verificação:", error);
    return { valid: false, needsRehash: false };
  }
}

/**
 * Validar força da senha
 */
function validatePasswordStrength(password: string): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (password.length < 12) {
    errors.push("Mínimo 12 caracteres");
  }
  if (!/[A-Z]/.test(password)) {
    errors.push("Pelo menos uma letra maiúscula");
  }
  if (!/[a-z]/.test(password)) {
    errors.push("Pelo menos uma letra minúscula");
  }
  if (!/[0-9]/.test(password)) {
    errors.push("Pelo menos um número");
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push("Pelo menos um caractere especial");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
