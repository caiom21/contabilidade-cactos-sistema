export class ScraperCircuitBreaker {
  private failures    = 0;
  private lastFailure = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';

  private readonly FAILURE_THRESHOLD = 5;
  private readonly TIMEOUT_MS        = 30 * 60 * 1_000;
  private readonly WINDOW_MS         = 10 * 60 * 1_000;

  canRequest(): boolean {
    const now = Date.now();
    if (this.state === 'OPEN') {
      if (now - this.lastFailure > this.TIMEOUT_MS) {
        this.state = 'HALF_OPEN';
        return true;
      }
      return false;
    }
    return true;
  }

  recordSuccess(): void {
    this.failures = 0;
    this.state    = 'CLOSED';
  }

  recordFailure(): void {
    this.failures++;
    this.lastFailure = Date.now();
    if (this.failures >= this.FAILURE_THRESHOLD) this.state = 'OPEN';
  }
}

export const scraperCircuitBreaker = new ScraperCircuitBreaker();
