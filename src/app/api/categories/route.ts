export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";

// GET /api/categories — Retorna árvore hierárquica de categorias
export const GET = withAuth("READ", "CATEGORY", async (req, _ctx, session) => {
  try {
    const { prisma } = await import("@/lib/db");
    const url = new URL(req.url);
    const flat = url.searchParams.get("flat") === "true";

    let categories = await prisma.documentCategory.findMany({
      where: { isActive: true },
      orderBy: [{ level: "asc" }, { code: "asc" }],
    });

    if (session.user.role === "AUXILIARY") {
      categories = categories.filter((c: any) => !c.name.includes("Cálculos e Honorários"));
    }

    if (flat) {
      return NextResponse.json(categories);
    }

    // Montar árvore hierárquica
    type CategoryNode = (typeof categories)[number] & { children: CategoryNode[] };
    const map = new Map<string, CategoryNode>();
    const roots: CategoryNode[] = [];

    for (const cat of categories) {
      map.set(cat.id, { ...cat, children: [] });
    }

    for (const cat of categories) {
      const node = map.get(cat.id)!;
      if (cat.parentId && map.has(cat.parentId)) {
        map.get(cat.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    return NextResponse.json(roots);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
