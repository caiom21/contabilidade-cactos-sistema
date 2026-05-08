/**
 * @since v11.0 — GeminiDanfeParser
 * Uses Gemini 1.5 Flash (vision) to extract structured fiscal data from PDF DANFE files.
 *
 * Security contract (SDD v11.0 §4.2):
 *   - PDF buffer is sent inline to the Gemini API — never written to disk
 *   - Only the structured JSON response is persisted
 *   - API key sourced exclusively from GOOGLE_AI_API_KEY env variable
 *
 * Output is normalized to the same FiscalDocumentData interface used by NFeV4Strategy,
 * ensuring downstream consumers (runCactosAudit, parseNFeXML) receive identical shapes.
 */

import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import type { FiscalDocumentData } from '@/lib/parser/types';

// ─── Constants ────────────────────────────────────────────────────────────────

const MODEL_ID = 'gemini-1.5-flash-latest';

/** Prompt instructs the model to return ONLY a JSON object — no markdown fences */
const EXTRACTION_PROMPT = `
You are a Brazilian fiscal document parser. Analyze this DANFE (Documento Auxiliar da Nota Fiscal Eletrônica) PDF and extract the following data. Return ONLY a raw JSON object — no markdown, no explanation.

Required JSON structure:
{
  "accessKey":       "<44-digit NF-e access key (Chave de Acesso)>",
  "docNumber":       "<NF number>",
  "dhEmi":           "<emission date in ISO 8601, e.g. 2024-03-15T14:30:00-03:00>",
  "emitenteCnpj":    "<CNPJ digits only, 14 chars>",
  "emitenteNome":    "<emitter company name>",
  "emitenteUf":      "<emitter state UF, 2 chars>",
  "destinatarioCnpj": "<CNPJ digits only, 14 chars>",
  "destinatarioNome": "<recipient company name>",
  "destinatarioUf":   "<recipient state UF, 2 chars>",
  "vNF":    <total NF value in REAIS as float, e.g. 1500.75>,
  "vProd":  <total products value in reais as float>,
  "vICMS":  <total ICMS value in reais as float>,
  "vBC":    <ICMS calculation base in reais as float>,
  "vICMSST": <ICMS-ST value in reais as float, 0 if not applicable>,
  "vIPI":   <IPI value in reais as float, 0 if not applicable>,
  "items": [
    {
      "description": "<product description>",
      "ncm": "<NCM code, 8 digits>",
      "cfop": "<CFOP code>",
      "cst": "<CST or CSOSN code>",
      "quantity": <float>,
      "unitPrice": <float in reais>,
      "vProd": <float in reais>,
      "vBC": <float in reais>,
      "vICMS": <float in reais>,
      "pICMS": <ICMS percentage as float, e.g. 20.5>
    }
  ]
}

If a field cannot be found, use null for strings and 0 for numbers.
`.trim();

// ─── Type for raw Gemini response ─────────────────────────────────────────────

interface GeminiDanfeRaw {
  accessKey:         string | null;
  docNumber:         string | null;
  dhEmi:             string | null;
  emitenteCnpj:      string | null;
  emitenteNome:      string | null;
  emitenteUf:        string | null;
  destinatarioCnpj:  string | null;
  destinatarioNome:  string | null;
  destinatarioUf:    string | null;
  vNF:               number;
  vProd:             number;
  vICMS:             number;
  vBC:               number;
  vICMSST:           number;
  vIPI:              number;
  items: Array<{
    description: string;
    ncm:         string;
    cfop:        string;
    cst:         string;
    quantity:    number;
    unitPrice:   number;
    vProd:       number;
    vBC:         number;
    vICMS:       number;
    pICMS:       number;
  }>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Converts a reais float to centavos BigInt (half-up rounding) */
function reaisToCentavos(v: number): bigint {
  return BigInt(Math.round(v * 100));
}

/** Validates the totals sum against line items — returns warnings array */
function validateTotals(raw: GeminiDanfeRaw): string[] {
  const warnings: string[] = [];

  const sumItemVProd = raw.items.reduce((acc, i) => acc + i.vProd, 0);
  const diffProd = Math.abs(sumItemVProd - raw.vProd);
  if (raw.vProd > 0 && diffProd > 0.02) {
    warnings.push(`vProd sum mismatch: items=${sumItemVProd.toFixed(2)} header=${raw.vProd.toFixed(2)}`);
  }

  const sumItemVIcms = raw.items.reduce((acc, i) => acc + i.vICMS, 0);
  const diffIcms = Math.abs(sumItemVIcms - raw.vICMS);
  if (raw.vICMS > 0 && diffIcms > 0.02) {
    warnings.push(`vICMS sum mismatch: items=${sumItemVIcms.toFixed(2)} header=${raw.vICMS.toFixed(2)}`);
  }

  return warnings;
}

// ─── Main Parser ──────────────────────────────────────────────────────────────

export interface DanfeExtractionResult {
  data:     FiscalDocumentData;
  warnings: string[];
  rawGeminiResponse: string;
}

export async function parseDanfePdf(
  pdfBuffer: Buffer,
): Promise<DanfeExtractionResult> {
  const apiKey = process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) {
    throw new Error('[GeminiDanfeParser] GOOGLE_AI_API_KEY is not configured.');
  }

  const genAI  = new GoogleGenerativeAI(apiKey);
  const model  = genAI.getGenerativeModel({
    model: MODEL_ID,
    safetySettings: [
      { category: HarmCategory.HARM_CATEGORY_HARASSMENT,       threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,      threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
    ],
  });

  // Send PDF as inline base64 data
  const result = await model.generateContent([
    EXTRACTION_PROMPT,
    {
      inlineData: {
        mimeType: 'application/pdf',
        data:     pdfBuffer.toString('base64'),
      },
    },
  ]);

  const rawText = result.response.text().trim();

  // Strip possible markdown fences (model sometimes adds them despite prompt)
  const jsonText = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  let raw: GeminiDanfeRaw;
  try {
    raw = JSON.parse(jsonText) as GeminiDanfeRaw;
  } catch {
    throw new Error(`[GeminiDanfeParser] Could not parse Gemini JSON response:\n${rawText.slice(0, 500)}`);
  }

  // Validate totals
  const warnings = validateTotals(raw);

  // Map to FiscalDocumentData
  const data: FiscalDocumentData = {
    accessKey:  raw.accessKey  ?? '',
    docNumber:  raw.docNumber  ?? '',
    dhEmi:      raw.dhEmi      ?? new Date().toISOString(),
    type:       'NFe',

    emitente: {
      cnpj: (raw.emitenteCnpj ?? '').replace(/\D/g, ''),
      name: raw.emitenteNome ?? '',
      uf:   raw.emitenteUf  ?? 'PE',
    },
    destinatario: {
      cnpj: (raw.destinatarioCnpj ?? '').replace(/\D/g, ''),
      name: raw.destinatarioNome ?? '',
      uf:   raw.destinatarioUf  ?? 'PE',
    },

    financials: {
      totalValue: reaisToCentavos(raw.vNF),
      vProd:      reaisToCentavos(raw.vProd),
      vIcms:      reaisToCentavos(raw.vICMS),
      vIcmsSt:    reaisToCentavos(raw.vICMSST),
      vIss:       0n,
      vIpi:       reaisToCentavos(raw.vIPI),
      vOutro:     0n, // Gemini doesn't extract this yet, but we need it for the interface
      bcIcms:     reaisToCentavos(raw.vBC),
      bcIcmsSt:   0n,
      vSeg:       0n,
      vFrete:     0n,
      vDesc:      0n,
    },

    items: (raw.items ?? []).map(item => ({
      description: item.description,
      quantity:    item.quantity,
      unitPrice:   reaisToCentavos(item.unitPrice),
      vProd:       reaisToCentavos(item.vProd),
      cfop:        item.cfop,
      ncm:         item.ncm,
      vBc:         reaisToCentavos(item.vBC),
      vIcms:       reaisToCentavos(item.vICMS),
      pIcms:       item.pICMS,
    })),

    rawJson: raw,
  };

  return { data, warnings, rawGeminiResponse: rawText };
}
