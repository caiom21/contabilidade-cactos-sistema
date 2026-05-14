import { prisma as db } from '@/lib/db';
import { BaseCaptureEngine, CaptureContext } from '@/lib/capture/BaseCaptureEngine';
import { SefazSoapBuilder } from './soap/SefazSoapBuilder';
import { SefazDFeAdapter } from '@/infrastructure/sefaz/adapters/SefazDFeAdapter';
import { parseNFeXML } from '@/xml-parser/parseNFeXML';

export class SefazAutomationService extends BaseCaptureEngine {
  
  /**
   * Realiza a Manifestação do Destinatário (Confirmação da Operação) 
   * e tenta baixar o XML completo logo em seguida.
   */
  async manifestAndDownload(clientId: string, accessKey: string): Promise<{ success: boolean; xml?: string; error?: string }> {
    return this.withClientCertificate(clientId, async (ctx) => {
      // ── v12.0 SEFAZ Block Governance ──
      const config = await db.clientConfiguration.findUnique({
        where: { clientId },
        select: { sefazBlockedUntil: true }
      });

      if (config?.sefazBlockedUntil && config.sefazBlockedUntil > new Date()) {
        return { success: false, error: 'Sincronização bloqueada pela SEFAZ por Consumo Indevido.' };
      }

      try {
        const adapter = new SefazDFeAdapter();
        const ambiente = (process.env.SEFAZ_AMBIENTE === '2') ? 2 : (1 as 1 | 2);

        // 1. Enviar Manifestação (Confirmação da Operação)
        const eventResult = await adapter.sendEvent({
          cnpj: await this.getClientCnpj(clientId),
          uf: 'PE', // Ambiente Nacional
          accessKey,
          tpEvento: '210200', // Confirmação
          sequenceNumber: 1,
          ambiente
        }, { pfx: ctx.pfxBuffer, password: ctx.pfxPassword });

        // cStat 135 = Evento registrado e vinculado a NF-e
        // cStat 573 = Evento duplicado (já manifestado anteriormente)
        if (eventResult.cStat !== '135' && eventResult.cStat !== '573') {
          return { success: false, error: `Manifestação falhou: ${eventResult.cStat} - ${eventResult.xMotivo}` };
        }

        // 2. Tentar download do XML completo
        const xml = await this.fetchSingleXml(clientId, accessKey, ctx);
        
        if (xml) {
          return { success: true, xml };
        }

        return { success: false, error: 'Manifestação ok, mas XML ainda não disponível para download.' };

      } catch (err: any) {
        // ── v12.0 Handle 656 (Consumo Indevido) ──
        if (err.message.includes('656') || err.message.includes('Consumo Indevido')) {
          const blockedUntil = new Date(Date.now() + 60 * 60 * 1000); // +1 hora
          await db.clientConfiguration.update({
            where: { clientId },
            data: {
              sefazBlockedUntil: blockedUntil,
              sefazBlockReason: 'Rejeição 656: Consumo Indevido detectado durante automação (consChNFe).',
            }
          });
        }
        return { success: false, error: err.message };
      }
    });
  }

  private async getClientCnpj(clientId: string): Promise<string> {
    const client = await db.client.findUniqueOrThrow({
      where: { id: clientId },
      select: { cnpj: true }
    });
    return client.cnpj;
  }

  /**
   * Helper para baixar um XML específico via consChNFe
   */
  private async fetchSingleXml(clientId: string, accessKey: string, ctx: CaptureContext): Promise<string | null> {
    const { pfxBuffer, pfxPassword } = ctx;
    const { SefazDFeAdapter } = await import('@/infrastructure/sefaz/adapters/SefazDFeAdapter');
    
    // Vou usar a lógica do adaptador para parsear, mas construir o SOAP aqui
    // para evitar mudar a interface do adaptador agora.
    const ambiente = (process.env.SEFAZ_AMBIENTE === '2') ? 2 : (1 as 1 | 2);
    const { resolveEndpoint, SOAP_ACTION_DIST } = await import('./constants/endpoints');
    
    const endpoint = resolveEndpoint('DIST_DFE', ambiente === 1 ? 'producao' : 'homologacao');
    const soapBody = SefazSoapBuilder.buildConsChNFe({
      cnpj: await this.getClientCnpj(clientId),
      uf: 'PE',
      chave: accessKey,
      ambiente
    });

    const axios = (await import('axios')).default;
    const https = await import('node:https');
    
    const agent = new https.Agent({
      pfx: pfxBuffer,
      passphrase: pfxPassword,
      rejectUnauthorized: false
    });

    try {
      const res = await axios.post(endpoint, soapBody, {
        headers: {
          'Content-Type': `application/soap+xml;charset=UTF-8;action="${SOAP_ACTION_DIST}"`,
          'SOAPAction': `"${SOAP_ACTION_DIST}"`,
        },
        httpsAgent: agent,
        timeout: 20000
      });

      // Gambiarra temporária para usar o parser do adaptador
      const adapter = new (SefazDFeAdapter as any)();
      const distribution = await adapter.parseSoapResponse(res.data);
      const doc = distribution.documents.find((d: any) => d.type === 'procNFe');
      
      return doc?.xml || null;
    } catch (e) {
      console.error('[SefazAutomation] Erro no fetchSingleXml:', e);
      return null;
    }
  }
}
