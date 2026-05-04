---
id: BACKLOG-001
title: "Leitura automática de DANFE via Gemini OCR (PDF)"
status: parked
priority: medium
created_at: 2026-05-03
---

## Descrição

Implementar a rota `POST /api/documents/[id]/parse-pdf` que lê o buffer de um PDF de DANFE e extrai dados fiscais estruturados usando o modelo Gemini 1.5 Flash (vision).

## Arquivo já existente

O parser já está implementado em `src/lib/parser/gemini-danfe-parser.ts` — aguardando apenas a rota de entrada e integração com o fluxo de documentos.

## Contexto Técnico

- Classe: `parseDanfePdf(pdfBuffer: Buffer): Promise<DanfeExtractionResult>`
- Modelo: `gemini-1.5-flash-latest` (via Google AI SDK)
- Output normalizado para `FiscalDocumentData` — mesma interface do `NFeV4Strategy`
- Segurança: buffer enviado inline à API Gemini, nunca escrito em disco
- Variável de ambiente: `GOOGLE_AI_API_KEY`

## Dependências para implementação

1. Rota `/api/documents/[id]/parse-pdf` consumindo `parseDanfePdf`
2. Presigned URL de 15 min para baixar o PDF do Storage antes de enviar ao Gemini
3. Salvar `DanfeExtractionResult.data` no `extraMetadata` do `Document`
4. Disparar `runCactosAudit` após parse bem-sucedido (pipeline completo)

## Decisão de adiamento

Adiado em 2026-05-03 — foco atual na composição em lote do PDF de contestação (batch-pdf).
