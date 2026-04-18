export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
// prisma import moved inside handler to avoid build errors

// GET /api/audit-logs — Admin only
export const GET = withAuth("READ", "AUDIT", async (req, _ctx, _session) => {
  try {
    const url = new URL(req.url);
    const userId = url.searchParams.get("userId");
    const action = url.searchParams.get("action");
    const resource = url.searchParams.get("resource");
    const cursor = url.searchParams.get("cursor");
    const limit = Math.min(
      100,
      Math.max(1, parseInt(url.searchParams.get("limit") ?? "20", 10))
    );

    const where = {
      ...(userId && { userId }),
      ...(action && { action }),
      ...(resource && { resource }),
    };

    const { prisma } = await import("@/lib/db");
    const logs = await prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });

    const hasMore = logs.length > limit;
    const data = hasMore ? logs.slice(0, limit) : logs;
    const nextCursor = hasMore ? data[data.length - 1].id : null;

    return NextResponse.json({ data, nextCursor, hasMore });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
