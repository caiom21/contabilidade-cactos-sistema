import * as argon2 from "argon2";
import { compare } from "bcryptjs";

const ARGON_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MB
  timeCost: 3,
  parallelism: 4,
};

/**
 * Hash de senha usando Argon2id (Padrão OWASP)
 */
export async function hashPassword(password: string): Promise<string> {
  return await argon2.hash(password, ARGON_OPTIONS);
}

/**
 * Verificar senha (com suporte a fallback para Bcrypt e sinalização de re-hash)
 */
export async function verifyPassword(
  hashString: string,
  password: string
): Promise<{ valid: boolean; needsRehash: boolean }> {
  try {
    if (hashString.startsWith("$argon2")) {
      const valid = await argon2.verify(hashString, password);
      // Opcional: verificar se precisa de re-hash por mudança de parâmetros do Argon
      const needsRehash = valid && argon2.needsRehash(hashString, ARGON_OPTIONS);
      return { valid, needsRehash };
    } else {
      // Fallback para Bcrypt
      const valid = await compare(password, hashString);
      return { valid, needsRehash: valid }; // Se for bcrypt e validou, exige re-hash
    }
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
