import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { supabaseAdmin } from "@/lib/supabase";
import { logAudit } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("Authorization");
    const secret = process.env.INTERNAL_SECRET;

    if (!secret || authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { fileId, status, details } = await req.json();

    const document = await prisma.document.findUnique({
      where: { id: fileId },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    if (status === "clean") {
      const date = new Date();
      const year = date.getFullYear().toString();
      const month = (date.getMonth() + 1).toString().padStart(2, "0");
      const extension = document.fileName.split(".").pop();
      const newPath = `${document.clientId}/${year}/${month}/${document.id}.${extension}`;

      // Move from quarantine to documents
      // 1. Copy from quarantine bucket to documents bucket
      const { data: copyData, error: copyError } = await supabaseAdmin.storage
        .from("quarantine")
        .copy(document.storagePath, newPath, { destinationBucket: "documents" } as any);

      // Note: Supabase's standard JS client 'copy' method signature might vary if it doesn't support cross-bucket directly in SDK.
      // If cross-bucket copy is not supported via 'copy', we download and upload.
      
      if (copyError) {
        // Alternative: Download and Upload if cross-bucket copy fails
        const { data: fileData, error: downloadError } = await supabaseAdmin.storage
          .from("quarantine")
          .download(document.storagePath);

        if (downloadError || !fileData) {
          throw new Error(`Download error: ${downloadError?.message}`);
        }

        const { error: uploadError } = await supabaseAdmin.storage
          .from("documents")
          .upload(newPath, fileData, {
            contentType: document.mimeType,
            upsert: true
          });

        if (uploadError) throw uploadError;
      }

      // Delete from quarantine
      await supabaseAdmin.storage.from("quarantine").remove([document.storagePath]);

      // Update Database
      await prisma.document.update({
        where: { id: fileId },
        data: {
          status: "CONCLUIDO", // Or back to PENDENTE if it needs processing? v4.0 implies it's clean and ready.
          storagePath: newPath,
        },
      });

      await logAudit({
        userId: "SYSTEM_SCANNER",
        action: "UPDATE",
        resource: `DOCUMENT:${fileId}`,
        details: { status: "clean", movedTo: newPath },
      });

    } else if (status === "infected") {
      // Delete infected file
      await supabaseAdmin.storage.from("quarantine").remove([document.storagePath]);

      // Update Database status
      await prisma.document.update({
        where: { id: fileId },
        data: {
          status: "VIRUS_DETECTED",
        },
      });

      await logAudit({
        userId: "SYSTEM_SCANNER",
        action: "DELETE",
        resource: `DOCUMENT:${fileId}`,
        details: { status: "infected", reason: details || "Virus detected" },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Scan result webhook error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
