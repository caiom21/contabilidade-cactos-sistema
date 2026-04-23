import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";

export const GET = withAuth(
  "READ",
  "CLIENT",
  async (req: NextRequest, { params }: { params: Promise<any> }) => {
    try {
      const { cnpj } = (await params) as { cnpj: string };
      const cleanCnpj = cnpj.replace(/\D/g, "");

      if (cleanCnpj.length !== 14) {
        return NextResponse.json(
          { error: "Formato de CNPJ inválido" },
          { status: 400 }
        );
      }

      const token = process.env.RECEITAWS_TOKEN;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout for ReceitaWS

      try {
        const response = await fetch(`https://receitaws.com.br/v1/cnpj/${cleanCnpj}`, {
          signal: controller.signal,
          headers: {
            "Authorization": `Bearer ${token}`,
            "Accept": "application/json"
          }
        });
        clearTimeout(timeoutId);

        if (response.status === 404) {
          return NextResponse.json(
            { error: "Empresa não encontrada na base da Receita Federal" },
            { status: 404 }
          );
        }

        if (response.status === 429) {
          return NextResponse.json(
            { error: "Limite de consultas excedido na ReceitaWS. Tente novamente em breve ou preencha manualmente." },
            { status: 429 }
          );
        }

        if (response.status === 504) {
          return NextResponse.json(
            { error: "Tempo esgotado na ReceitaWS. Tente novamente ou preencha manualmente." },
            { status: 504 }
          );
        }

        if (!response.ok) {
          return NextResponse.json(
            { error: "Serviço da ReceitaWS instável no momento. Por favor, preencha manualmente." },
            { status: 502 }
          );
        }

        const data = await response.json();

        if (data.status === "ERROR") {
          return NextResponse.json(
            { error: data.message || "Erro retornado pela ReceitaWS" },
            { status: 400 }
          );
        }
        
        // Map according to system requirements
        return NextResponse.json({
          cnpj: data.cnpj,
          razaoSocial: (data.nome || "").toUpperCase(),
          nomeFantasia: data.fantasia || data.nome,
          email: data.email,
          telefone: data.telefone,
          status: data.situacao === "ATIVA" ? "ativo" : "inativo",
        });
      } catch (error: any) {
        if (error.name === "AbortError") {
          return NextResponse.json(
            { error: "A ReceitaWS demorou demais para responder. Tente novamente ou preencha manualmente." },
            { status: 504 }
          );
        }
        throw error;
      }
    } catch (error) {
      console.error("[CNPJ_LOOKUP_ERROR]", error);
      return NextResponse.json(
        { error: "Erro interno ao consultar CNPJ" },
        { status: 500 }
      );
    }
  }
);
