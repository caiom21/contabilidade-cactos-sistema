import { EncryptJWT, jwtDecrypt } from "jose";

const secret = new TextEncoder().encode(
  process.env.NEXTAUTH_SECRET || "default_secret_for_development_purposes",
);

/**
 * Criar token JWE criptografado
 */
export async function encryptToken(payload: Record<string, unknown>): Promise<string> {
  return await new EncryptJWT(payload)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime("1h")
    .encrypt(secret);
}

/**
 * Descriptografar e validar token
 */
export async function decryptToken(token: string): Promise<Record<string, unknown> | null> {
  try {
    const { payload } = await jwtDecrypt(token, secret);
    return payload;
  } catch {
    return null;
  }
}
