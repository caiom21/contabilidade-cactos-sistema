import { expect, it, describe } from '@jest/globals';
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { generateMFASecret, verifyTOTP } from "@/lib/auth/mfa";
import { TOTP, Secret } from "otpauth";

describe("Password Hashing", () => {
  it("should hash password with a supported password hash", async () => {
    const password = "SecureP@ssw0rd123";
    const hash = await hashPassword(password);
    
    expect(hash).toMatch(/^\$2[aby]\$/);
    expect((await verifyPassword(hash, password)).valid).toBe(true);
    expect((await verifyPassword(hash, "wrong")).valid).toBe(false);
  }, 15000);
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
