import { SystaxResponse } from './types/response';

// In-Memory Cache simple for prototype. In production, use Redis or DB.
const memoryCache = new Map<string, { data: SystaxResponse; expiresAt: number }>();

export class SystaxCacheService {
  private static TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

  static generateKey(ncm: string, ufOrigem: string, ufDestino: string, clienteRegime: string): string {
    return `systax:${ncm}:${ufOrigem}:${ufDestino}:${clienteRegime}`;
  }

  static get(key: string): SystaxResponse | null {
    const cached = memoryCache.get(key);
    if (!cached) return null;
    
    if (Date.now() > cached.expiresAt) {
      memoryCache.delete(key);
      return null;
    }
    
    return cached.data;
  }

  static set(key: string, data: SystaxResponse): void {
    memoryCache.set(key, {
      data,
      expiresAt: Date.now() + this.TTL_MS,
    });
  }
}
