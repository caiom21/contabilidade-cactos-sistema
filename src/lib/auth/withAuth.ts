import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { Action, Resource, hasPermission } from "@/types/rbac";
import { auth } from "./index";
import { Session } from "next-auth";

type RouteHandler = (
  req: NextRequest,
  ctx: { params: Promise<Record<string, string | string[]>> },
  session: Session
) => Promise<NextResponse>;

export function withAuth(
  action: Action,
  resource: Resource,
  handler: RouteHandler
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
      ctx as { params: Promise<Record<string, string | string[]>> },
      session
    );
  });
}
