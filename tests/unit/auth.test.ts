import { expect, it, test, describe, beforeAll, beforeEach, afterAll, afterEach } from '@jest/globals';
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { generateMFASecret, verifyTOTP } from "@/lib/auth/mfa";
import { TOTP, Secret } from "otpauth";

describe("Password Hashing", () => {
  it("should hash password with Argon2id", async () => {
    const password = "SecureP@ssw0rd123";
    const hash = await hashPassword(password);
    
    expect(hash).toMatch(/^\$argon2id\$/);
    const result1 = await verifyPassword(hash, password) as any;
    expect(result1.valid ?? result1).toBe(true);
    const result2 = await verifyPassword(hash, "wrong") as any;
    expect(result2.valid ?? result2).toBe(false);
  });
});

describe("MFA TOTP", () => {
  it("should generate valid secret", () => {
    const { secret, uri } = generateMFASecret("test@cactos.com");
    
    expect(secret).toBeTruthy();
    expect(uri).toContain("otpauth://totp/");
  });

  it("should verify valid TOTP code", () => {
    const { secret } = generateMFASecret("test@cactos.com");
    
    // Gerar código válido
    const totp = new TOTP({ secret: Secret.fromBase32(secret) });
    const token = totp.generate();
    
    expect(verifyTOTP(secret, token)).toBe(true);
    expect(verifyTOTP(secret, "000000")).toBe(false);
  });
});
