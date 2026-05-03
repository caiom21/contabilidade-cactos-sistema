import { expect, it, test, describe, beforeAll, beforeEach, afterAll, afterEach } from '@jest/globals';
import { encryptPayload, decryptPayload, decryptToString } from "@/certificates/certificate.service";

describe("CertificateService — AES-256-GCM", () => {
  const TEST_KEY = "12345678901234567890123456789012"; // 32 chars
  
  beforeAll(() => {
    process.env.CERTIFICATE_MASTER_KEY = TEST_KEY;
  });

  it("should encrypt and decrypt a string", () => {
    const plaintext = "MinhaSenhaSuperSecreta123";
    const encrypted = encryptPayload(plaintext);
    
    expect(encrypted).toBeTruthy();
    expect(typeof encrypted).toBe("string");
    
    // Decrypt
    const decrypted = decryptToString(encrypted);
    expect(decrypted).toBe(plaintext);
  });

  it("should encrypt and decrypt a Buffer", () => {
    const plaintext = Buffer.from("ConteudoDoCertificadoPFX", "utf8");
    const encrypted = encryptPayload(plaintext);
    
    expect(encrypted).toBeTruthy();
    
    // Decrypt
    const decrypted = decryptPayload(encrypted);
    expect(decrypted.toString("utf8")).toBe(plaintext.toString("utf8"));
  });

  it("should generate different ciphertexts for the same plaintext (random IV)", () => {
    const plaintext = "MesmoTexto";
    const encrypted1 = encryptPayload(plaintext);
    const encrypted2 = encryptPayload(plaintext);
    
    expect(encrypted1).not.toBe(encrypted2);
    
    // Both should decrypt to the same text
    expect(decryptToString(encrypted1)).toBe(plaintext);
    expect(decryptToString(encrypted2)).toBe(plaintext);
  });

  it("should throw error if key is too short", () => {
    process.env.CERTIFICATE_MASTER_KEY = "curta"; // < 32 chars
    
    expect(() => encryptPayload("test")).toThrow(
      "[CertificateService] CERTIFICATE_MASTER_KEY não definida ou muito curta"
    );
    
    // Restore key
    process.env.CERTIFICATE_MASTER_KEY = TEST_KEY;
  });
});
