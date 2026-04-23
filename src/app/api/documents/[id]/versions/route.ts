export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { prisma } from "@/lib/db";

export const GET = withAuth("READ", "DOCUMENT", async (_req, ctx) => {
  try {
    const { id } = await ctx.params;

    // Find the original document first if the given ID is a version
    const doc = await prisma.document.findUnique({
      where: { id: id as string },
      select: { id: true, versionOf: true }
    });

    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const rootId = doc.versionOf || doc.id;

    // Fetch all siblings or parents
    const versions = await prisma.document.findMany({
      where: {
        OR: [
          { id: rootId },
          { versionOf: rootId }
        ]
      },
      include: {
        uploadedBy: { select: { name: true } }
      },
      orderBy: { versionNumber: "desc" }
    });

    return NextResponse.json(versions);
  } catch (error) {
    console.error("Versions API Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
