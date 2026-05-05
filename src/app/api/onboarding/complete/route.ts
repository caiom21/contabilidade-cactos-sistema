/**
 * POST /api/onboarding/complete
 * Finalizes "One-Click Onboarding":
 * - Creates Client + Config
 * - Encrypts and stores A1 Certificate
 *
 * Security:
 * - PFX buffer stays in RAM only.
 * - Zeroed immediately after encryption.
 */
import { NextRequest, NextResponse } from 'next/server';
import { withAuth }          from '@/lib/auth/withAuth';
import { OnboardingService } from '@/onboarding/onboarding.service';

const svc = new OnboardingService();

export const POST = withAuth('CREATE', 'CLIENT', async (req: NextRequest, _ctx, session) => {
  try {
    const formData = await req.formData();
    const pfxFile  = formData.get('certificate');
    const password = formData.get('password');
    const payload  = formData.get('data');

    if (!pfxFile || typeof pfxFile === 'string') {
      return NextResponse.json({ error: 'Arquivo .pfx obrigatório' }, { status: 400 });
    }
    if (typeof password !== 'string' || !password) {
      return NextResponse.json({ error: 'Senha do certificado obrigatória' }, { status: 400 });
    }
    if (typeof payload !== 'string' || !payload) {
      return NextResponse.json({ error: 'Dados do cliente obrigatórios' }, { status: 400 });
    }

    const clientData = JSON.parse(payload);
    const arrayBuffer = await pfxFile.arrayBuffer();
    const pfxBuffer   = Buffer.from(arrayBuffer);

    const result = await svc.completeOnboarding(
      pfxBuffer,
      {
        password,
        cnpj:             clientData.cnpj,
        nomeRazaoSocial:  clientData.razaoSocial,
        nomeFantasia:     clientData.nomeFantasia,
        email:            clientData.email,
        telefone:         clientData.telefone,
        regimeTributario: clientData.regimeTributario,
        ufPrincipal:      clientData.ufPrincipal || 'PE',
      },
      session.user.id
    );

    return NextResponse.json(result);

  } catch (error: any) {
    console.error('[onboarding/complete] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Falha ao completar onboarding' },
      { status: 400 }
    );
  }
});
