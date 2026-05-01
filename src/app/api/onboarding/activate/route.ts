/**
 * POST /api/onboarding/activate
 * Activates SEFAZ automatic capture and triggers a 90-day historical load
 * for the given client. This is the final step (4) of the onboarding wizard.
 *
 * @since v11.0
 */
import { NextRequest, NextResponse } from 'next/server';
import { withAuth }          from '@/lib/auth/withAuth';
import { OnboardingService, ActivateSchema } from '@/onboarding/onboarding.service';

const svc = new OnboardingService();

export const POST = withAuth('UPDATE', 'CLIENT', async (req: NextRequest, _ctx, session) => {
  try {
    const body      = await req.json();
    const validated = ActivateSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        { error: 'clientId inválido', details: validated.error.flatten() },
        { status: 400 }
      );
    }

    const result = await svc.activateAndRunHistoricalLoad(
      validated.data.clientId,
      session.user.id,
    );

    return NextResponse.json(result, { status: 200 });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Falha ao ativar captura';
    console.error('[POST /api/onboarding/activate]', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
});
