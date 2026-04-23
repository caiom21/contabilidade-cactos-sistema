import { hash, compare } from "bcryptjs";

/**
 * Hash de senha usando Bcrypt (Compatível com ambientes Serverless OS)
 */
export async function hashPassword(password: string): Promise<string> {
  return await hash(password, 12);
}

/**
 * Verificar senha
 */
export async function verifyPassword(
  hashString: string,
  password: string
): Promise<boolean> {
  try {
    return await compare(password, hashString);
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
