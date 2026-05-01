interface RetryOptions {
  maxAttempts: number;
  baseDelayMs: number;
  shouldRetry: (error: unknown, attempt: number) => boolean;
}

export async function withRetry<T>(
  fn:      () => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= options.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;

      if (!options.shouldRetry(err, attempt) || attempt === options.maxAttempts) {
        break;
      }

      // Backoff exponencial: 2s, 4s, 8s...
      const delay = options.baseDelayMs * Math.pow(2, attempt - 1);
      console.warn(
        `[Retry] Tentativa ${attempt}/${options.maxAttempts} falhou. ` +
        `Aguardando ${delay}ms...`,
        (err as Error).message
      );
      await new Promise(r => setTimeout(r, delay));
    }
  }

  throw lastError;
}
