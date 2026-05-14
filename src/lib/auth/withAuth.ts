import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { Action, Resource, hasPermission } from "@/types/rbac";
import { auth } from "./index";
import { Session } from "next-auth";

type RouteHandler<T = Record<string, string | string[]>> = (
  req: NextRequest,
  ctx: { params: Promise<T> },
  session: Session
) => Promise<NextResponse>;

/**
 * Higher-Order Function para proteção de rotas de API com RBAC.
 * Compatível com Next.js 15 e Next Auth v5.
 */
export function withAuth<T = Record<string, string | string[]>>(
  action: Action,
  resource: Resource,
  handler: RouteHandler<T>
) {
  return async (req: NextRequest, ctx: { params: Promise<T> }) => {
    try {
      // 1. Descoberta de Sessão (Padrão Next Auth v5)
      // No Next.js 15, o helper auth() sem argumentos é o mais confiável para Route Handlers
      // pois ele acessa internamente cookies() e headers().
      const session = await auth();

      if (!session?.user) {
        return NextResponse.json({ error: "Não autorizado. Sessão expirada ou inválida." }, { status: 401 });
      }

      const { role, tenantId } = session.user;

      // 2. Validação de Tenant (Segurança Crítica)
      if (!tenantId) {
        console.error(`[AUTH] 401: Usuário ${session.user.email} sem TenantId associado.`);
        return NextResponse.json({ error: "Erro de configuração de conta (Missing Tenant)." }, { status: 401 });
      }

      // 3. Validação de RBAC
      if (!hasPermission(role, action, resource)) {
        console.warn(`[AUTH] 403 Forbidden: Usuário ${session.user.email} (${role}) tentou ${action} ${resource} sem permissão.`);
        return NextResponse.json(
          { error: "Acesso negado. Você não tem permissão para esta ação." },
          { status: 403 }
        );
      }

      // 4. Execução do Handler
      return await handler(req, ctx, session);
    } catch (error: any) {
      console.error(`[AUTH] Erro interno no wrapper withAuth:`, error);
      return NextResponse.json(
        { error: "Erro interno de autenticação.", details: error.message },
        { status: 500 }
      );
    }
  };
}

