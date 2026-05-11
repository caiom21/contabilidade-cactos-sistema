const { PrismaClient } = require('@prisma/client');
const crypto = require('node:crypto');
const forge = require('node-forge');

const prisma = new PrismaClient();

// Mirror of certificate.service.ts logic
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const TAG_LENGTH = 16;

function deriveMasterKey() {
  const raw = process.env.CERTIFICATE_MASTER_KEY;
  if (!raw) throw new Error('CERTIFICATE_MASTER_KEY not found');
  return crypto.createHash('sha256').update(raw.trim(), 'utf8').digest();
}

function decryptPayload(encoded) {
  const key = deriveMasterKey();
  const combined = Buffer.from(encoded, 'base64');
  const iv = combined.subarray(0, IV_LENGTH);
  const authTag = combined.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const ciphertext = combined.subarray(IV_LENGTH + TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  decipher.setAuthTag(authTag);
  const result = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  key.fill(0);
  return result;
}

async function main() {
  const cert = await prisma.digitalCertificate.findFirst();
  if (!cert) {
    console.log('No certificate found.');
    return;
  }

  console.log('Testing Cert ID:', cert.id);
  try {
    const password = decryptPayload(cert.encryptedPassword).toString('utf8');
    console.log('Password OK:', password.length);
    
    const pfx = decryptPayload(cert.encryptedFile);
    console.log('PFX OK:', pfx.length);
    
    // Check if valid PFX
    const p12Asn1 = forge.asn1.fromDer(pfx.toString('binary'));
    const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password);
    console.log('Forge Parse OK');
  } catch (err) {
    console.error('FAIL:', err.message);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
