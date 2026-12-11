export interface RateLimiterConfig {
  requestsPerMinute: number;
  tokensPerMinute: number;
  maxConcurrent: number;
  windowMs?: number;
}

interface RequestRecord {
  timestamp: number;
  tokens: number;
}

/** Sliding 60-second request/token window plus an independent concurrency gate. */
export class RateLimiter {
  private readonly records: RequestRecord[] = [];
  private readonly waiters = new Set<() => void>();
  private active = 0;
  private readonly windowMs: number;

  constructor(private readonly config: RateLimiterConfig) {
    const values = [config.requestsPerMinute, config.tokensPerMinute, config.maxConcurrent];
    if (values.some(value => !Number.isSafeInteger(value) || value <= 0)) {
      throw new RangeError('Rate limiter limits must be positive integers.');
    }
    this.windowMs = config.windowMs ?? 60_000;
    if (!Number.isFinite(this.windowMs) || this.windowMs <= 0) {
      throw new RangeError('windowMs must be a positive number.');
    }
  }

  private get usedTokens(): number {
    return this.records.reduce((total, record) => total + record.tokens, 0);
  }

  canProceed(tokens = 0): boolean {
    this.validateTokens(tokens);
    this.pruneOldRecords();
    return this.active < this.config.maxConcurrent
      && this.records.length < this.config.requestsPerMinute
      && this.usedTokens + tokens <= this.config.tokensPerMinute;
  }

  async acquire(tokens = 0): Promise<() => void> {
    this.validateTokens(tokens);
    while (!this.canProceed(tokens)) {
      await this.waitForSlot();
      await this.waitForRateLimit(tokens);
    }

    // No await between canProceed and increment: reservation is atomic in the JS event loop.
    this.active += 1;
    this.records.push({ timestamp: Date.now(), tokens });

    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.active = Math.max(0, this.active - 1);
      this.wakeWaiters();
    };
  }

  async waitForSlot(): Promise<void> {
    while (this.active >= this.config.maxConcurrent) {
      await this.waitForSignal(100);
    }
  }

  async waitForRateLimit(tokens = 0): Promise<void> {
    this.validateTokens(tokens);
    for (;;) {
      this.pruneOldRecords();
      const requestLimitReached = this.records.length >= this.config.requestsPerMinute;
      const tokenLimitReached = this.usedTokens + tokens > this.config.tokensPerMinute;
      if (!requestLimitReached && !tokenLimitReached) return;

      const oldest = this.records[0];
      const untilOldestExpires = oldest
        ? Math.max(1, oldest.timestamp + this.windowMs - Date.now())
        : 100;
      await this.waitForSignal(Math.min(untilOldestExpires, this.windowMs));
    }
  }

  pruneOldRecords(now = Date.now()): void {
    while (this.records.length > 0 && now - this.records[0]!.timestamp >= this.windowMs) {
      this.records.shift();
    }
    this.wakeWaiters();
  }

  private validateTokens(tokens: number): void {
    if (!Number.isSafeInteger(tokens) || tokens < 0 || tokens > this.config.tokensPerMinute) {
      throw new RangeError('Token reservation must be a non-negative integer within the per-minute limit.');
    }
  }

  private wakeWaiters(): void {
    for (const wake of [...this.waiters]) wake();
  }

  private waitForSignal(ms: number): Promise<void> {
    return new Promise(resolve => {
      let timer: ReturnType<typeof setTimeout>;
      const wake = (): void => {
        clearTimeout(timer);
        this.waiters.delete(wake);
        resolve();
      };
      timer = setTimeout(wake, ms);
      this.waiters.add(wake);
    });
  }
}
