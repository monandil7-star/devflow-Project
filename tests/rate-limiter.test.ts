import { describe, expect, it } from 'vitest';
import { RateLimiter } from '../src/utils/rate-limiter.js';

describe('RateLimiter', () => {
  it('reserves and releases concurrent slots', async () => {
    const limiter = new RateLimiter({ requestsPerMinute: 10, tokensPerMinute: 100, maxConcurrent: 1, windowMs: 20 });
    const release = await limiter.acquire(10);
    expect(limiter.canProceed(1)).toBe(false);
    release();
    expect(limiter.canProceed(1)).toBe(true);
  });
  it('prunes records outside the sliding window', async () => {
    const limiter = new RateLimiter({ requestsPerMinute: 1, tokensPerMinute: 10, maxConcurrent: 1, windowMs: 5 });
    const release = await limiter.acquire(5); release();
    await new Promise(resolve => setTimeout(resolve, 8));
    limiter.pruneOldRecords();
    expect(limiter.canProceed(5)).toBe(true);
  });
});
