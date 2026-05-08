import { NfseCaptureService } from '../src/nfse/NfseCaptureService';

async function main() {
  const clientId = process.argv[2] || '6833f346-a2b3-4c0f-9f8c-637fc7c55ada';
  
  const service = new NfseCaptureService();
  try {
    console.log(`Starting NFSe sync for client: ${clientId}`);
    const result = await service.captureForClient(clientId);
    console.log('Sync Result:', JSON.stringify(result, null, 2));
  } catch (error: any) {
    console.error('Sync failed:', error);
  }
}

main();
