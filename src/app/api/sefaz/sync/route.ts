import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uploadDocument } from "@/lib/storage";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await req.json();
    const { clientId, targetDate } = body;

    if (!clientId || !targetDate) {
      return NextResponse.json(
        { error: "clientId e targetDate são obrigatórios" },
        { status: 400 }
      );
    }

    // Check if client has autoCaptureSefaz and a valid certificate
    const config = await prisma.clientConfiguration.findUnique({
      where: { clientId },
    });

    if (!config || !config.autoCaptureSefaz) {
      return NextResponse.json(
        { error: "Cliente não possui captura automática configurada." },
        { status: 400 }
      );
    }

    // ─── Delta Sync Mock Logic ───
    const documentsSynced = 17;
    
    // Improved NFe XML Template with randomized values for realistic testing
    const dummyXmlTemplate = (id: string, cnpj: string, date: string) => {
      const vProd = (Math.floor(Math.random() * 500000) + 10000) / 100; // R$ 100.00 to R$ 5100.00
      const vIcms = vProd * 0.18;
      const ufList = ["SP", "RJ", "MG", "RS", "PR", "SC", "GO", "DF"];
      const ufEmit = ufList[Math.floor(Math.random() * ufList.length)];
      
      return `
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
  <NFe>
    <infNFe Id="NFe${id.padEnd(44, "0")}" versao="4.00">
      <ide>
        <nNF>${Math.floor(Math.random() * 999999)}</nNF>
        <dhEmi>${date}T15:00:00-03:00</dhEmi>
      </ide>
      <emit>
        <CNPJ>${Math.random().toString().slice(2, 16)}</CNPJ>
        <xNome>Fornecedor ${ufEmit} Ltda</xNome>
        <enderEmit><UF>${ufEmit}</UF></enderEmit>
      </emit>
      <dest>
        <CNPJ>${cnpj}</CNPJ>
        <xNome>Cactos Cliente PE</xNome>
        <enderDest><UF>PE</UF></enderDest>
      </dest>
      <total>
        <ICMSTot>
          <vBC>${vProd.toFixed(2)}</vBC>
          <vICMS>${vIcms.toFixed(2)}</vICMS>
          <vProd>${vProd.toFixed(2)}</vProd>
          <vNF>${vProd.toFixed(2)}</vNF>
          <vIPI>0.00</vIPI>
        </ICMSTot>
      </total>
      <det nItem="1">
        <prod>
          <xProd>Produto Fiscal Tipo ${Math.floor(Math.random() * 999)}</xProd>
          <qCom>1.0000</qCom>
          <vUnCom>${vProd.toFixed(4)}</vUnCom>
          <vProd>${vProd.toFixed(2)}</vProd>
          <CFOP>${ufEmit === "PE" ? "1102" : "2102"}</CFOP>
          <NCM>${Math.floor(Math.random() * 89999999) + 10000000}</NCM>
        </prod>
        <imposto>
          <ICMS>
            <ICMS00>
              <orig>0</orig>
              <CST>00</CST>
              <vBC>${vProd.toFixed(2)}</vBC>
              <pICMS>18.00</pICMS>
              <vICMS>${vIcms.toFixed(2)}</vICMS>
            </ICMS00>
          </ICMS>
        </imposto>
      </det>
    </infNFe>
  </NFe>
</nfeProc>
`.trim();
    };

    const mockDocs = [];
    const client = await prisma.client.findUnique({ where: { id: clientId } });
    const cnpj = client?.cnpj || "00000000000000";

    for (let i = 0; i < documentsSynced; i++) {
      const timestamp = Date.now();
      const fileName = `NF-e_${clientId.slice(0, 4)}_${timestamp}_${i}.xml`;
      const storagePath = `sefaz/mock/${clientId}/${timestamp}_${i}.xml`;
      const accessKey = `352405${cnpj}${Math.random().toString().slice(2, 16)}`;
      
      const xmlContent = dummyXmlTemplate(accessKey, cnpj, targetDate.split("T")[0]);
      
      // Upload to storage so it can be viewed and parsed
      await uploadDocument(storagePath, Buffer.from(xmlContent), "documents", "application/xml");

      mockDocs.push({
        fileName,
        fileSize: xmlContent.length,
        mimeType: "application/xml",
        storagePath,
        accessKey,
        documentType: "NF" as const,
        status: "CONCLUIDO" as const,
        clientId,
        uploadedById: session.user.id,
        parseStatus: "success",
        auditStatus: "pending",
        competencia: new Date(targetDate),
      });
    }

    await prisma.document.create({
      data: mockDocs[0] as any, // Just one for now or loop? createMany is better but needs careful typing
    });
    
    // Using a loop for prisma.document.create to avoid createMany typing issues with JSON fields if any
    // but here we can use createMany for speed
    await prisma.document.createMany({
      data: mockDocs.slice(1),
    });

    return NextResponse.json({
      success: true,
      message: "Sincronização Delta concluída com sucesso.",
      documentsSynced,
      targetDate,
    });
  } catch (error: any) {
    console.error("[SefazSyncError]", error);
    return NextResponse.json(
      { error: "Erro interno ao processar sincronização." },
      { status: 500 }
    );
  }
}
