import { SefazCaptureService } from './src/sefaz/SefazCaptureService';
import { prisma as db } from './src/lib/db';

async function main() {
  const clientId = '6833f346-a2b3-4c0f-9f8c-637fc7c55ada';
  console.log('Starting sync for client:', clientId);

  const service = new SefazCaptureService();
  try {
    const result = await service.captureForClient(clientId);
    console.log('Sync Result:', result);
  } catch (err: any) {
    console.error('SYNC FAILED:');
    console.error(err);
    if (err?.stack) console.error(err.stack);
  }
}

main().catch(console.error);
