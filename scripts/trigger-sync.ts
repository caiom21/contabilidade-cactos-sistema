import { SefazCaptureService } from '../src/sefaz/SefazCaptureService';


async function main() {
  const clientId = process.argv[2];
  if (!clientId) {
    console.error('Usage: tsx trigger-sync.ts <clientId>');
    process.exit(1);
  }

  const service = new SefazCaptureService();
  try {
    console.log(`Starting SEFAZ sync for client: ${clientId}`);
    const result = await service.captureForClient(clientId);
    console.log('Sync Result:', JSON.stringify(result, null, 2));
  } catch (error: any) {
    console.error('Sync failed:', error);
  }
}

main();
