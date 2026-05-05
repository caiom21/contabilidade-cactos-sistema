/**
 * POST /api/onboarding/extract
 * Extracts CNPJ, Business Name, and Expiry Date from an A1 certificate (.pfx).
 * This is the first step of the "One-Click Onboarding" v11.0.
 *
 * Security:
 *   - PFX buffer stays in RAM only.
 *   - Validated but NOT stored in this step.
 */
import { NextRequest, NextResponse } from 'next/server';
import { withAuth }          from '@/lib/auth/withAuth';
import { OnboardingService } from '@/onboarding/onboarding.service';

const svc = new OnboardingService();

export const POST = withAuth('CREATE', 'CLIENT', async (req: NextRequest) => {
  try {
    const formData = await req.formData();
    const pfxFile  = formData.get('certificate');
    const password = formData.get('password');

    if (!pfxFile || typeof pfxFile === 'string') {
      return NextResponse.json({ error: 'Arquivo .pfx obrigatório' }, { status: 400 });
    }
    if (typeof password !== 'string' || !password) {
      return NextResponse.json({ error: 'Senha do certificado obrigatória' }, { status: 400 });
    }

    const arrayBuffer = await pfxFile.arrayBuffer();
    const pfxBuffer   = Buffer.from(arrayBuffer);

    const result = await svc.extractCertificateData(pfxBuffer, password);

    return NextResponse.json(result);

  } catch (error: any) {
    console.error('[onboarding/extract] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Falha ao extrair dados do certificado' },
      { status: 400 }
    );
  }
});
