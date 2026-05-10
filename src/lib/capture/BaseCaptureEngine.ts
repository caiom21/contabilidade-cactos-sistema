import https from 'node:https';
import { prisma as db } from '@/lib/db';
import { 
  decryptPayload, 
  decryptToString, 
  inspectCertificate 
} from '@/certificates/certificate.service';
import { logCertificateEvent } from '@/certificates/certificate-events';

export interface CaptureContext {
  clientId:      string;
  certificateId: string;
  httpsAgent:    https.Agent;
  dispatcher:    any; // undici.Agent
  pfxBuffer:     Buffer;
  pfxPassword:   string;
}

/**
 * @since v11.2 — BaseCaptureEngine
 * Abstract engine to handle secure mTLS capture operations with guaranteed memory cleanup.
 */
export abstract class BaseCaptureEngine {
  /**
   * Executes an action with a valid mTLS agent.
   * Handles decryption, agent creation, and secure zero-filling of the PFX buffer.
   */
  protected async withClientCertificate<T>(
    clientId: string,
    action: (ctx: CaptureContext) => Promise<T>
  ): Promise<T> {
    
    // 1. Fetch certificate
    const cert = await db.digitalCertificate.findUniqueOrThrow({
      where: { clientId },
    });

    if (cert.expiryDate < new Date()) {
      throw new Error(`[CaptureEngine] Certificado expirado para cliente ${clientId}`);
    }

    let pfxBuffer:   Buffer | null = null;
    let pfxPassword: string        = '';
    let dispatcher:  any           = null;

    try {
      // 2. Decrypt
      const crypto = require('crypto');
      const rawKey = process.env.CERTIFICATE_MASTER_KEY || "";
      const keyHash = crypto.createHash('sha256').update(rawKey.trim()).digest('hex');
      
      console.log(`[CaptureEngine] Decrypting for ${clientId}. KeyHash: ${keyHash}, FileLen: ${cert.encryptedFile.length}, PassLen: ${cert.encryptedPassword.length}`);

      pfxBuffer   = decryptPayload(cert.encryptedFile);
      pfxPassword = decryptToString(cert.encryptedPassword);

      // 3. Inspect (extra safety)
      const certInfo = inspectCertificate(pfxBuffer, pfxPassword);
      if (certInfo.isExpired) {
        throw new Error(`[CaptureEngine] Certificado A1 expirado (inspeção profunda)`);
      }

      // 4. Create Agents
      const httpsAgent = new https.Agent({
        pfx:                pfxBuffer,
        passphrase:         pfxPassword,
        rejectUnauthorized: false,
        timeout:            30_000,
      });

      // 4.1 Create Undici Dispatcher (Session-scoped)
      const { Agent } = require('undici');
      dispatcher = new Agent({
        connect: {
          pfx:                pfxBuffer,
          passphrase:         pfxPassword,
          extraCA:            [],
          rejectUnauthorized: false,
        },
        pipelining: 1,
        connections: 10,
        maxRedirections: 0,
        allowH2: false,
      });

      // 5. Execute Action
      return await action({
        clientId,
        certificateId: cert.id,
        httpsAgent,
        dispatcher,
        pfxBuffer,
        pfxPassword,
      });

    } catch (error: any) {
      // Log diagnostic info to help identify decryption issues
      const crypto = require('crypto');
      const rawKey = process.env.CERTIFICATE_MASTER_KEY || "";
      const keyHash = crypto.createHash('sha256').update(rawKey.trim()).digest('hex');

      await logCertificateEvent({
        clientId,
        certificateId: cert.id,
        action:        'DECRYPTION_FAILED',
        success:       false,
        details: {
          errorMessage: error.message,
          keyHash:      rawKey ? keyHash : 'missing',
          fileLen:      cert.encryptedFile.length,
          passLen:      cert.encryptedPassword.length,
          env:          process.env.NODE_ENV,
        }
      });

      throw error;
    } finally {
      // 6. Secure cleanup
      if (dispatcher) {
        await dispatcher.destroy().catch(() => {});
      }
      
      if (pfxBuffer) {
        pfxBuffer.fill(0);
        pfxBuffer = null;
      }
      pfxPassword = '';
      
      // GC hint
      if (global.gc) global.gc();
    }
  }

  /**
   * Cleans up (legacy method, kept for compatibility if needed, but now a no-op)
   */
  public static async forceClearDispatcher(clientId: string) {
    // No-op: Dispatchers are now session-scoped and self-destroying
  }

  /**
   * Cleans up (legacy method)
   */
  public static async closeAllDispatchers() {
    // No-op
  }
}
