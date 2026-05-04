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

export function withAuth<T = Record<string, string | string[]>>(
  action: Action,
  resource: Resource,
  handler: RouteHandler<T>
) {
  return auth(async (req, ctx) => {
    const session = req.auth;

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const role = session.user.role;

    if (!hasPermission(role, action, resource)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Call actual handler and inject session
    return handler(
      req as NextRequest,
      ctx as unknown as { params: Promise<T> },
      session
    );
  });
}

