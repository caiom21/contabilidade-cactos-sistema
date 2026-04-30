import { prisma } from '../lib/db';
import { SystaxPayload } from './types/payload';
import { SystaxResponse } from './types/response';

export async function logSystaxQuery(data: {
  documentId?: string;
  endpoint: string;
  payload: SystaxPayload;
  responseStatus: number;
  responseData: SystaxResponse | any;
  errorMessage?: string;
  responseTimeMs: number;
}) {
  try {
    await prisma.systaxQueryLog.create({
      data: {
        documentId: data.documentId,
        endpoint: data.endpoint,
        payload: data.payload as any,
        responseStatus: data.responseStatus,
        responseData: data.responseData as any,
        errorMessage: data.errorMessage,
        responseTimeMs: data.responseTimeMs,
      },
    });
  } catch (error) {
    console.error('Failed to log Systax query:', error);
  }
}
