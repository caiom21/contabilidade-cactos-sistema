import { PrismaClient } from '@prisma/client';
import { decryptPayload, decryptToString } from './src/certificates/certificate.service';
import * as dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const cert = await prisma.digitalCertificate.findFirst();
  if (!cert) {
    console.log('No certificate found to test.');
    return;
  }

  console.log('Testing decryption for Cert ID:', cert.id);
  try {
    const password = decryptToString(cert.encryptedPassword);
    console.log('Password decrypted successfully (length):', password.length);

    const pfx = decryptPayload(cert.encryptedFile);
    console.log('PFX payload decrypted successfully (size):', pfx.length);

    const { inspectCertificate } = require('./src/certificates/certificate.service');
    const info = inspectCertificate(pfx, password);
    console.log('Certificate Info:', info);
  } catch (err) {
    console.error('DECRYPTION FAILED:', err);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
