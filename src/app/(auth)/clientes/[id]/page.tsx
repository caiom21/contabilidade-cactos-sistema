import { notFound } from "next/navigation";
import type { Metadata } from "next";
// prisma import moved inside components to avoid build errors
import { PageContainer } from "@/components/layout/PageContainer";
import { ClientDetail } from "@/components/clients/ClientDetail";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  
  // v6.0 — Validação de UUID p/ evitar crash no Prisma
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  if (!isUuid) return { title: "Não Encontrado" };

  const { prisma } = await import("@/lib/db");
  const client = await prisma.client.findUnique({ where: { id } });
  return { title: client?.nomeRazaoSocial ?? "Cliente" };
}

export default async function ClienteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  
  // v6.0 — Validação de UUID p/ evitar crash no Prisma
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  if (!isUuid) notFound();

  const { prisma } = await import("@/lib/db");
  const client = await prisma.client.findUnique({
    where: { id },
    include: {
      responsibleUser: { select: { id: true, name: true, role: true } },
      digitalCertificate: true,
      configuration: true,
      documents: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          fileName: true,
          documentType: true,
          status: true,
          dueDate: true,
          createdAt: true,
        },
      },
      _count: { select: { documents: true } },
    },
  });

  if (!client) notFound();

  return (
    <PageContainer
      title={client.nomeRazaoSocial}
      actions={
        <Button variant="outline" render={<Link href="/clientes" />} id="back-to-clients-btn">
          <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" /> Voltar
        </Button>
      }
    >
      <ClientDetail client={client} />
    </PageContainer>
  );
}
