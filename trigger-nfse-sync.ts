import { NfseCaptureService } from './src/nfse/NfseCaptureService';

async function main() {
  const clientId = '6833f346-a2b3-4c0f-9f8c-637fc7c55ada';
  console.log('Starting NFSe sync for client:', clientId);

  const service = new NfseCaptureService();
  try {
    const result = await service.captureForClient(clientId);
    console.log('NFSe Sync Result:', result);
  } catch (err: any) {
    console.error('NFSe SYNC FAILED:');
    console.error(err);
    if (err?.stack) console.error(err.stack);
  }
}

main().catch(console.error);
