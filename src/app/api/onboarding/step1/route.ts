/**
 * POST /api/onboarding/step1
 * Creates a new client and initializes their configuration (onboarding step 1).
 *
 * @since v11.0
 */
import { NextRequest, NextResponse } from 'next/server';
import { withAuth }       from '@/lib/auth/withAuth';
import { OnboardingService, Step1Schema } from '@/onboarding/onboarding.service';
import { ZodError }       from 'zod';

const svc = new OnboardingService();

export const POST = withAuth('CREATE', 'CLIENT', async (req: NextRequest, _ctx, session) => {
  try {
    const body      = await req.json();
    const validated = Step1Schema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: validated.error.flatten() },
        { status: 400 }
      );
    }

    const result = await svc.createClientStep1(validated.data, session.user.id);

    return NextResponse.json(result, { status: 201 });

  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: 'Validação falhou', details: error.flatten() },
        { status: 400 }
      );
    }
    console.error('[POST /api/onboarding/step1]', error);
    return NextResponse.json(
      { error: 'Falha ao criar cliente' },
      { status: 500 }
    );
  }
});
