/**
 * @since v10.0 — CertificateService
 * AES-256-GCM encryption/decryption for Digital Certificates (.pfx) and passwords.
 * Master key is NEVER stored in database — only used in memory at runtime.
 */
import crypto from 'crypto';

const ALGORITHM  = 'aes-256-gcm' as const;
const IV_LENGTH  = 16; // 128 bits
const TAG_LENGTH = 16; // GCM auth tag

/**
 * Derives the AES-256 key from CERTIFICATE_MASTER_KEY env var.
 * Uses SHA-256 to normalize key length to exactly 256 bits.
 */
function deriveMasterKey(): Buffer {
  const raw = process.env.CERTIFICATE_MASTER_KEY;
  if (!raw || raw.length < 32) {
    throw new Error(
      '[CertificateService] CERTIFICATE_MASTER_KEY not set or too short (min 32 chars). ' +
      'Configure it in your secret manager.'
    );
  }
  return crypto.createHash('sha256').update(raw).digest();
}

/**
 * Encrypts a Buffer (.pfx file) or string (password) with AES-256-GCM.
 * Returns: base64(IV[16] + AuthTag[16] + Ciphertext)
 * Each call uses a random IV — same plaintext yields different ciphertext.
 */
export function encryptPayload(plaintext: Buffer | string): string {
  const key      = deriveMasterKey();
  const iv       = crypto.randomBytes(IV_LENGTH);
  const cipher   = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  const input    = Buffer.isBuffer(plaintext) ? plaintext : Buffer.from(plaintext, 'utf8');
  const encrypted = Buffer.concat([cipher.update(input), cipher.final()]);
  const authTag  = cipher.getAuthTag();

  return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}

/**
 * Decrypts a payload produced by encryptPayload().
 * Verifies the GCM auth tag before returning data — tamper-evident.
 */
export function decryptPayload(encoded: string): Buffer {
  const key      = deriveMasterKey();
  const combined = Buffer.from(encoded, 'base64');
  const iv       = combined.subarray(0, IV_LENGTH);
  const authTag  = combined.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const ciphertext = combined.subarray(IV_LENGTH + TAG_LENGTH);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

/** Decrypts and converts result to UTF-8 string (for passwords). */
export function decryptToString(encoded: string): string {
  return decryptPayload(encoded).toString('utf8');
}
