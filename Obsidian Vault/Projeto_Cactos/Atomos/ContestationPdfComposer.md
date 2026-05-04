---
title: ContestationPdfComposer
version: 11.1
status: stable
tags: [pdf, backend, safety]
---

# ContestationPdfComposer

Serviço especializado na geração de documentos PDF em lote para contestação técnica de ICMS, operando sob a política de **Zero-Disk** (processamento exclusivamente em memória RAM).

## 🛠 Especificações Técnicas

- **Biblioteca**: `pdf-lib`
- **Ambiente**: Node.js / Next.js Edge-ready
- **Segurança**: Buffers são gerados e retornados via stream; nenhum arquivo temporário é persistido.

## ⚙️ Funcionalidades

1. **Capa Dinâmica**:
   - Resumo do lote com nome do cliente.
   - Cálculo total de divergência e potencial de recuperação.
   - Timestamp de geração.

2. **Detalhamento por Documento**:
   - Uma página por Nota Fiscal contestada.
   - Exibição de: Chave de Acesso, Emitente, Data de Emissão, ICMS XML, ICMS Correto e Δ Divergência.
   - Fundamentação legal automática baseada no RICMS-PE.

3. **Elementos Visuais**:
   - Marca d'água "RASCUNHO" em todas as páginas (configurável).
   - Numeração de páginas (Ex: Pág. 1 de 5).
   - Cores institucionais (Verde Cactos: `#15803d`).

## 📄 Exemplo de Implementação (v11.1)

```typescript
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export class ContestationPdfComposer {
  private readonly PRIMARY_COLOR = rgb(0.082, 0.502, 0.239); // #15803d

  async compose(drafts: ContestationDraftRow[], clientName: string): Promise<Uint8Array> {
    const pdfDoc = await PDFDocument.create();
    // ... lógica de composição ...
    return await pdfDoc.save();
  }
}
```

## 🔐 Garantias de Segurança

- **Isolamento Multitenant**: O compositor não acessa o banco de dados diretamente; ele recebe os dados já filtrados pela camada de API que valida o `clientId`.
- **Sanitização de Caracteres**: Conversão automática de símbolos matemáticos (Δ, Σ) para texto legível em fontes Standard (WinAnsi).
