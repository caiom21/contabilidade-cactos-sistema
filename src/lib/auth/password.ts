import { hash, verify } from "argon2";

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
 * Verificar senha
 */
export async function verifyPassword(
  hash: string,
  password: string
): Promise<boolean> {
  try {
    return await verify(hash, password);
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
