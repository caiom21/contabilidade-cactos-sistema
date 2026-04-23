import { hash, verify } from "argon2";
import { compare } from "bcryptjs";

/**
 * Hash de senha usando Argon2id (padrão OWASP 2024)
 */
export async function hashPassword(password: string): Promise<string> {
  return await hash(password, {
    type: 2, // Argon2id
    memoryCost: 65536, // 64 MB
    timeCost: 3,
    parallelism: 4,
  });
}

/**
 * Verificar senha (Retrocompatibilidade com Bcrypt para dados de desenvolvimento)
 */
export async function verifyPassword(
  hashString: string,
  password: string
): Promise<boolean> {
  try {
    // Detecta se o hash é Bcrypt antigo (ex: $2b$12$...)
    if (hashString.startsWith("$2a$") || hashString.startsWith("$2b$") || hashString.startsWith("$2y$")) {
      return await compare(password, hashString);
    }
    
    // Padrão atual: Argon2id
    return await verify(hashString, password);
  } catch {
    return false;
  }
}

/**
 * Validar força da senha
 */
export function validatePasswordStrength(password: string): {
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
