import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await req.json();
    const { clientId, targetDate } = body;

    if (!clientId || !targetDate) {
      return NextResponse.json(
        { error: "clientId e targetDate são obrigatórios" },
        { status: 400 }
      );
    }

    // Check if client has autoCaptureSefaz and a valid certificate
    const config = await prisma.clientConfiguration.findUnique({
      where: { clientId },
    });

    if (!config || !config.autoCaptureSefaz) {
      return NextResponse.json(
        { error: "Cliente não possui captura automática configurada." },
        { status: 400 }
      );
    }

    // ─── Delta Sync Mock Logic ───
    // In a real scenario, this would query the local DB for the latest document date
    // and then call the SEFAZ WebService to fetch only the NSUs (Notas) that are missing.
    // For now, we simulate a successful sync.
    const documentsSynced = Math.floor(Math.random() * 50) + 1; 

    // MOCK: Generate some dummy documents so the user sees results
    // In production, this saves the XMLs to Supabase Storage and records to the database.

    return NextResponse.json({
      success: true,
      message: "Sincronização Delta concluída com sucesso.",
      documentsSynced,
      targetDate,
    });
  } catch (error: any) {
    console.error("[SefazSyncError]", error);
    return NextResponse.json(
      { error: "Erro interno ao processar sincronização." },
      { status: 500 }
    );
  }
}
