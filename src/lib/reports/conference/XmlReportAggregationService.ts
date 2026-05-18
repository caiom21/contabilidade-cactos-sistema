/**
 * @since v4.1 — XML Report Aggregation Service
 * Groups XML line items by NCM + Segmento + Alíquota.
 * Employs hybrid Redis/Postgres caching for sub-millisecond decree resolution.
 * Fully integrated with PernambucoFiscalResolver for legal base determination.
 *
 * Arithmetic is handled using integer Basis Points (bps) and BigInt (centavos).
 * Language: English.
 */

import { prisma } from "@/lib/db";
import { getRedis } from "@/lib/redis";
import { xmlParser } from "@/lib/services/xml-parser";
import { PernambucoFiscalResolver } from "@/tax-engine/pernambuco-fiscal-resolver";
import { IXmlTotalizerResult, IAggregatedGroup, IFiscalResolutionContext } from "./types";

export class XmlReportAggregationService {
  private peResolver = new PernambucoFiscalResolver();

  /**
   * Resolves the tax segment of a given NCM and destination state.
   * Utilizes hybrid cache: Redis (sub-millisecond) -> Postgres lookup -> Redis cache update.
   */
  public async resolveDecreto(ncm: string, estadoDestino: string): Promise<string> {
    const cleanNcm = ncm.replace(/\D/g, "");
    if (!cleanNcm) {
      return "ICMS Normal";
    }

    const cacheKey = `ncm:${estadoDestino.toLowerCase()}:${cleanNcm}`;
    const redis = getRedis();

    // 1. Try Redis lookup
    if (redis) {
      try {
        const cached = await redis.get(cacheKey);
        if (cached !== null) {
          return cached;
        }
      } catch (err: any) {
        console.warn(`[Cache] Redis GET failed for key ${cacheKey}: ${err.message}`);
      }
    }

    // 2. Try Postgres lookup (Prisma)
    const record = await prisma.decretoNcm.findFirst({
      where: {
        ncm: cleanNcm,
        estadoDestino: estadoDestino.toUpperCase(),
      },
    });

    const segment = record ? record.segmento : "ICMS Normal";

    // 3. Update Redis cache if available
    if (redis) {
      try {
        await redis.set(cacheKey, segment, "EX", 86400); // 24 hours TTL
      } catch (err: any) {
        console.warn(`[Cache] Redis SET failed for key ${cacheKey}: ${err.message}`);
      }
    }

    return segment;
  }

  /**
   * Parses XML documents and aggregates item metrics by NCM, Segment, and Rate.
   */
  public async processConferenceReport(
    xmlPayloads: string[],
    estadoDestino: string
  ): Promise<IXmlTotalizerResult[]> {
    const results: IXmlTotalizerResult[] = [];

    for (let i = 0; i < xmlPayloads.length; i++) {
      const xmlContent = xmlPayloads[i];
      try {
        const doc = xmlParser.parse(xmlContent);

        const xmlResult: IXmlTotalizerResult = {
          xmlId: doc.accessKey || `xml_gen_${Date.now()}_${i}`,
          chaveAcesso: doc.accessKey || "",
          emitenteNome: doc.emitente?.name || "Desconhecido",
          emitenteCnpj: doc.emitente?.cnpj || "",
          valorTotalNota: doc.financials?.totalValue || 0n,
          agrupamentos: [],
        };

        const groupsMap = new Map<string, IAggregatedGroup>();

        for (const item of doc.items) {
          const itemNcm = item.ncm || "00000000";
          const segment = await this.resolveDecreto(itemNcm, estadoDestino);

          let resolvedRateBps = 0;
          let resolvedLegalBase: string | undefined = undefined;

          // Resolve tax rules and rate
          if (estadoDestino.toUpperCase() === "PE") {
            const ctx: IFiscalResolutionContext = {
              ncm: itemNcm,
              cest: item.cest || undefined,
              cstCsosn: item.cst || item.csosn || "000",
            };
            const ruleResult = await this.peResolver.resolveRule(ctx);
            resolvedRateBps = ruleResult.aliquota;
            resolvedLegalBase = ruleResult.legalBase;
          } else {
            // General modal rate parsing fallback from pIcms (decimal, e.g. 18.0)
            resolvedRateBps = Math.round((item.pIcms || 0) * 100);
          }

          // Composite key grouping: NCM + Segment + Rate (bps)
          const cleanNcmKey = itemNcm.replace(/\D/g, "").padStart(8, "0");
          const groupKey = `${cleanNcmKey}_${segment}_${resolvedRateBps}`;

          const existing = groupsMap.get(groupKey);
          if (existing) {
            existing.baseCalculo += item.vBc || 0n;
            existing.valorIcms += item.vIcms || 0n;
            existing.quantidadeItens += 1;
            // Accumulate legal bases if they differ (optional, but keep consistent)
            if (resolvedLegalBase && !existing.legalBase?.includes(resolvedLegalBase)) {
              existing.legalBase = existing.legalBase 
                ? `${existing.legalBase} | ${resolvedLegalBase}` 
                : resolvedLegalBase;
            }
          } else {
            groupsMap.set(groupKey, {
              ncm: cleanNcmKey,
              segmento: segment,
              aliquota: resolvedRateBps,
              baseCalculo: item.vBc || 0n,
              valorIcms: item.vIcms || 0n,
              quantidadeItens: 1,
              legalBase: resolvedLegalBase,
            });
          }
        }

        xmlResult.agrupamentos = Array.from(groupsMap.values());
        results.push(xmlResult);

      } catch (error: any) {
        console.error(`[AggregationService] Error processing XML at index ${i}:`, error.message);
        // Continue parsing next XMLs in the batch
      }
    }

    return results;
  }
}
