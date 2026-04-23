import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { supabase } from "@/lib/supabase";
import { createAuditLog as logAudit } from "@/lib/db/audit";
import { prisma } from "@/lib/db";

export const GET = withAuth("READ", "DOCUMENT", async (req, ctx, session) => {
  try {
    const { id } = await ctx.params;

    // Fetch document to get storage path
    const document = await prisma.document.findUnique({
      where: { id: id as string },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // Generate signed URL with 900s (15 minutes) TTL
    // The bucket is 'documents'
    const { supabaseAdmin } = await import("@/lib/supabase");
    const { data, error } = await supabaseAdmin.storage
      .from("documents")
      .createSignedUrl(document.storagePath, 900);

    if (error) {
      console.error("Supabase Storage Error:", error);
      return NextResponse.json({ error: "Failed to generate signed URL" }, { status: 500 });
    }

    // Capture IP and User Agent for Audit
    const ip = req.headers.get("x-forwarded-for") || "unknown";
    const userAgent = req.headers.get("user-agent") || "unknown";

    // Traceability: Log the READ/DOWNLOAD access
    await logAudit({
      userId: session.user.id,
      action: "DOWNLOAD",
      resource: `DOCUMENT:${id}`,
      details: { 
        fileName: document.fileName,
        ttl: 900,
        expiresAt: new Date(Date.now() + 900 * 1000).toISOString()
      },
      ipAddress: ip,
      userAgent: userAgent,
    });

    return NextResponse.json({ 
      url: data.signedUrl,
      expiresIn: 900
    });
  } catch (error) {
    console.error("Signed URL API Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
