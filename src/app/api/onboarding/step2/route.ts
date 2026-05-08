/**
 * POST /api/onboarding/step2
 * Receives a .pfx file (multipart/form-data) + password, validates and encrypts
 * the A1 digital certificate. Advances onboarding to step 4.
 *
 * Security:
 *   - File is read into a Buffer — NEVER written to disk
 *   - Buffer is zeroed inside OnboardingService.uploadAndValidateCertificate()
 *   - Requires auth with CREATE permission on CLIENT resource
 *
 * @since v11.0
 */
import { NextRequest, NextResponse } from 'next/server';
import { withAuth }          from '@/lib/auth/withAuth';
import { OnboardingService } from '@/onboarding/onboarding.service';

const svc = new OnboardingService();

export const POST = withAuth('CREATE', 'CLIENT', async (req: NextRequest, _ctx, session) => {
  try {
    const formData = await req.formData();

    // Extract file
    const pfxFile = formData.get('certificate');
    if (!pfxFile || typeof pfxFile === 'string') {
      return NextResponse.json(
        { error: 'Campo "certificate" obrigatório — envie o arquivo .pfx' },
        { status: 400 }
      );
    }

    // Extract other fields
    const clientId = formData.get('clientId');
    const password = formData.get('password');

    if (typeof clientId !== 'string' || !clientId) {
      return NextResponse.json({ error: 'Campo "clientId" obrigatório' }, { status: 400 });
    }
    if (typeof password !== 'string' || !password) {
      return NextResponse.json({ error: 'Campo "password" obrigatório' }, { status: 400 });
    }

    // Convert File → Node.js Buffer (stays in memory)
    const arrayBuffer = await pfxFile.arrayBuffer();
    const pfxBuffer   = Buffer.from(arrayBuffer);

    // Validate .pfx extension
    const filename = pfxFile instanceof File ? pfxFile.name : '';
    if (!filename.toLowerCase().endsWith('.pfx')) {
      pfxBuffer.fill(0);
      return NextResponse.json(
        { error: 'Apenas arquivos .pfx são aceitos como certificado A1' },
        { status: 400 }
      );
    }

    // Delegate to service — buffer zeroing guaranteed in service finally block
    const result = await svc.uploadAndValidateCertificate(
      pfxBuffer,
      { clientId, password },
      session.user.id,
    );

    // Force clear stale dispatcher cache to ensure the new certificate is used immediately
    const { BaseCaptureEngine } = await import('@/lib/capture/BaseCaptureEngine');
    await BaseCaptureEngine.forceClearDispatcher(clientId);

    return NextResponse.json(result, { status: 200 });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Falha no upload do certificado';
    const isUserError = message.startsWith('WRONG_PASSWORD:')
      || message.startsWith('INVALID_FORMAT:')
      || message.startsWith('EXPIRED:')
      || message.startsWith('EXPIRING_SOON:');

    return NextResponse.json(
      { error: isUserError ? message : 'Falha no processamento do certificado A1' },
      { status: isUserError ? 400 : 500 }
    );
  }
});
