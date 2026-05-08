import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';
import { prisma } from '@/lib/db';

export const GET = withAuth('READ', 'CALCULATION', async (req: NextRequest, { params }: any) => {
  const { id } = params;

  const calculation = await prisma.calculationSheet.findUnique({
    where: { id },
    include: {
      client: { select: { nomeRazaoSocial: true, cnpj: true } },
      taxRuleVersion: { select: { name: true } },
    },
  });

  if (!calculation) {
    return NextResponse.json({ error: 'Calculation not found' }, { status: 404 });
  }

  // Generate CSV
  const headers = ['Campo', 'Valor'];
  const rows = [
    ['ID', calculation.id],
    ['Cliente', calculation.client.nomeRazaoSocial],
    ['CNPJ', calculation.client.cnpj],
    ['Competência', calculation.competencia],
    ['Regra Aplicada', calculation.taxRuleVersion.name],
    ['Base de Cálculo', (Number(calculation.baseValue) / 100).toFixed(2)],
    ['Imposto Calculado', (Number(calculation.calculatedTax) / 100).toFixed(2)],
    ['Status', calculation.status],
    ['Data Criação', calculation.createdAt.toISOString()],
  ];

  const csvContent = [headers.join(','), ...rows.map(r => r.map(v => `"${v}"`).join(','))].join('\n');

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="calculo-${calculation.id.slice(0, 8)}.csv"`,
    },
  });
});
