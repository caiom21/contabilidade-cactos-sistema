/**
 * @since v10.0 — Certificate Event Logger
 * Auditable log of every certificate access and usage.
 */
import { prisma } from '@/lib/db';

interface LogCertificateEventInput {
  certificateId: string;
  clientId:      string;
  action:        
    | 'CERTIFICATE_UPLOADED'
    | 'SEFAZ_CAPTURE_STARTED'
    | 'SEFAZ_CAPTURE_COMPLETED'
    | 'NFSE_CAPTURE_STARTED'
    | 'NFSE_CAPTURE_COMPLETED'
    | 'CERTIFICATE_DECRYPTED'
    | 'CERTIFICATE_EXPIRY_ALERT'
    | 'AUTO_CAPTURE_ACTIVATED';
  performedBy:   string;  // userId or "SYSTEM"
  success:       boolean;
  details?:      unknown;
}

export async function logCertificateEvent(input: LogCertificateEventInput): Promise<void> {
  try {
    await prisma.certificateEvent.create({
      data: {
        certificateId: input.certificateId,
        clientId:      input.clientId,
        action:        input.action,
        performedBy:   input.performedBy,
        success:       input.success,
        details:       input.details as any,
      },
    });
  } catch (err) {
    // Non-blocking — audit log failure must never break the main flow
    console.error('[CertificateEvents] Failed to log event:', err);
  }
}
