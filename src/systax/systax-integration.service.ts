import { systaxConfig, validateSystaxConfig } from '../config/systax.config';
import { SystaxPayload } from './types/payload';
import { SystaxResponse } from './types/response';
import { SystaxCacheService } from './cache.service';
import { logSystaxQuery } from './query-logger';
import { calculateTax } from '../lib/calculations/tax-engine'; // Fallback
import { parseSystaxResponse, ParsedTaxResult } from './parse-response';
import { prisma } from '../lib/db';

export class SystaxIntegrationService {
  /**
   * Consulta a Systax, tentando cache primeiro.
   * Se a API falhar, cai para o fallback do Motor v7.0.
   */
  static async consultar(payload: SystaxPayload): Promise<{
    resultado: ParsedTaxResult;
    source: 'SYSTAX_CACHE' | 'SYSTAX_API' | 'INTERNAL_ENGINE';
  }> {
    const cacheKey = SystaxCacheService.generateKey(
      payload.ncm,
      payload.ufOrigem,
      payload.ufDestino,
      payload.cliente.regimePisCofins || '1'
    );

    // 1. Tentar Cache
    const cachedResponse = SystaxCacheService.get(cacheKey);
    if (cachedResponse) {
      if (payload.documentId) {
         await prisma.document.update({
            where: { id: payload.documentId },
            data: { systaxCacheHit: true, systaxQueriedAt: new Date() }
         });
      }
      return {
        resultado: parseSystaxResponse(cachedResponse),
        source: 'SYSTAX_CACHE',
      };
    }

    // 2. Chamar API
    try {
      validateSystaxConfig(); // Lança erro se não tiver chaves
      
      const startTime = Date.now();
      const endpoint = `${systaxConfig.baseUrl}/tax`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'app-key': systaxConfig.appKey,
          'account-key': systaxConfig.accountKey,
        },
        body: JSON.stringify(payload),
      });

      const responseTimeMs = Date.now() - startTime;
      const responseData = await response.json() as SystaxResponse;
      const status = response.status;

      // Log Query
      await logSystaxQuery({
        documentId: payload.documentId,
        endpoint,
        payload,
        responseStatus: status,
        responseData,
        responseTimeMs,
      });

      if (!response.ok || responseData.erros) {
        throw new Error(responseData.erros?.[0]?.mensagem || 'Erro na API Systax');
      }

      // Salvar Cache
      SystaxCacheService.set(cacheKey, responseData);

      if (payload.documentId) {
         await prisma.document.update({
            where: { id: payload.documentId },
            data: { systaxCacheHit: false, systaxQueriedAt: new Date() }
         });
      }

      return {
        resultado: parseSystaxResponse(responseData),
        source: 'SYSTAX_API',
      };

    } catch (error: any) {
      console.warn('Systax API unavailable or failed. Falling back to internal engine.', error.message);
      
      // Fallback v7.0
      // In a real scenario we need the Base Value. We use payload.valorOperacao.
      const baseValueBig = BigInt(Math.round(payload.valorOperacao * 100));
      // Usando uma formula base simplificada de fallback para a v7
      const internalResult = calculateTax(
        baseValueBig,
        {
          type: "flat",
          rate: 18, // 18% fallback
        }
      );

      return {
        resultado: {
          icmsCalculadoCentavos: internalResult.calculatedTax,
          stCalculadoCentavos: 0n, // Minimal implementation for fallback
          fundamentoLegal: 'Motor de Cálculo Interno (v7.0) - Tabela Manual',
          erros: ['Conexão com Systax indisponível - Usando contingência interna.'],
        },
        source: 'INTERNAL_ENGINE',
      };
    }
  }
}
