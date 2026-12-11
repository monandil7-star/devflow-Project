import { describe, expect, it } from 'vitest';
import { withRetry, withTimeout, ReviewError, ErrorCodes } from '../src/utils/error-handler.js';

describe('error helpers', () => {
  it('retries then returns a successful value', async () => {
    let calls = 0;
    const result = await withRetry(async () => { calls++; if (calls < 3) throw new Error('transient'); return 'ok'; }, { retries: 2, baseDelayMs: 1, jitterRatio: 0 });
    expect(result).toBe('ok'); expect(calls).toBe(3);
  });
  it('times out a slow promise', async () => {
    await expect(withTimeout(new Promise(resolve => setTimeout(resolve, 50)), 1)).rejects.toMatchObject({ code: ErrorCodes.TIMEOUT });
  });
  it('preserves ReviewError type', () => expect(new ReviewError(ErrorCodes.GITHUB, 'bad')).toBeInstanceOf(Error));
});
