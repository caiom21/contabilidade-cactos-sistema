export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/withAuth";
import { prisma } from "@/lib/db";
import { getAccessibleClientIds } from "@/lib/rbac/portfolio";

export const GET = withAuth("READ", "USER", async (req, ctx, session) => {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.toLowerCase() || "";
    
    if (!q || q.length < 2) return NextResponse.json({ results: [] });

    // Limites de permissão multitenant
    const allowedClientIds = await getAccessibleClientIds(session.user.id);

    // 0. Buscar Carteiras (Portfolios)
    const portfolios = await prisma.clientPortfolio.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } }
        ]
      },
      take: 3,
      select: { id: true, name: true }
    });

    // 1. Buscar Clientes
    const clients = await prisma.client.findMany({
      where: {
        id: { in: allowedClientIds },
        isActive: true,
        OR: [
          { nomeRazaoSocial: { contains: q, mode: "insensitive" } },
          { cnpj: { contains: q } },
          { nomeFantasia: { contains: q, mode: "insensitive" } }
        ]
      },
      take: 5,
      select: { id: true, nomeRazaoSocial: true, cnpj: true }
    });

    // 2. Buscar Documentos
    const documents = await prisma.document.findMany({
      where: {
        clientId: { in: allowedClientIds },
        archived: false,
        fileName: { contains: q, mode: "insensitive" }
      },
      take: 5,
      select: { id: true, fileName: true, mimeType: true, clientId: true }
    });

    // 4. Buscar Usuários (Somente se tiver permissão de leitura de usuários)
    let users: any[] = [];
    if (session.user.role === "MASTER" || session.user.role === "ADMIN") {
      users = await prisma.user.findMany({
        where: {
          isActive: true,
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } }
          ]
        },
        take: 3,
        select: { id: true, name: true, email: true, role: true }
      });
    }

    // Formatar resultados unificados
    const formattedResults = [
      ...users.map(u => ({
        id: u.id,
        title: u.name,
        subtitle: `Usuário • ${u.role} (${u.email})`,
        category: "Equipe",
        href: `/usuarios?id=${u.id}`,
        type: "user"
      })),
      ...clients.map(c => ({
        id: c.id,
        title: c.nomeRazaoSocial,
        subtitle: `Cliente • ${c.cnpj}`,
        category: "Clientes",
        href: `/clientes/${c.id}`,
        type: "client"
      })),
      ...documents.map(d => ({
        id: d.id,
        title: d.fileName,
        subtitle: `Documento • ${d.mimeType.split("/")[1].toUpperCase()}`,
        category: "Documentos",
        href: `/documentos/${d.id}`,
        type: "document"
      })),
      ...portfolios.map(p => ({
        id: p.id,
        title: p.name,
        subtitle: "Carteira de Clientes",
        category: "Carteiras",
        href: `/carteiras/${p.id}`,
        type: "portfolio"
      }))
    ];

    return NextResponse.json({ results: formattedResults });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
});
