import { TOTP, Secret } from "otpauth";
import QRCode from "qrcode";

/**
 * Gerar secret MFA para novo usuário
 */
export function generateMFASecret(email: string): {
  secret: string;
  uri: string;
} {
  const totp = new TOTP({
    issuer: "Contabilidade Cactos",
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
  });

  return {
    secret: totp.secret.base32,
    uri: totp.toString(),
  };
}

/**
 * Gerar QR Code para configuração no app
 */
export async function generateQRCode(uri: string): Promise<string> {
  return await QRCode.toDataURL(uri);
}

/**
 * Verificar código TOTP
 */
export function verifyTOTP(secret: string, token: string): boolean {
  const totp = new TOTP({
    secret: Secret.fromBase32(secret),
    algorithm: "SHA1",
    digits: 6,
    period: 30,
  });

  const delta = totp.validate({ token, window: 1 });
  return delta !== null;
}
