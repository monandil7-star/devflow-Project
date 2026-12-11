export enum ErrorCodes {
  CONFIGURATION = 'CONFIGURATION',
  GITHUB = 'GITHUB',
  RATE_LIMIT = 'RATE_LIMIT',
  TIMEOUT = 'TIMEOUT',
  AGENT_FAILED = 'AGENT_FAILED',
  INVALID_AGENT_OUTPUT = 'INVALID_AGENT_OUTPUT',
  REPORT_WRITE = 'REPORT_WRITE',
}

export class ReviewError extends Error {
  constructor(
    public readonly code: ErrorCodes,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'ReviewError';
  }
}

export interface RetryOptions {
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  jitterRatio?: number;
  shouldRetry?: (error: unknown) => boolean;
}

export async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const {
    retries = 3,
    baseDelayMs = 250,
    maxDelayMs = 8_000,
    jitterRatio = 0.25,
    shouldRetry = () => true,
  } = options;

  if (!Number.isInteger(retries) || retries < 0 || baseDelayMs < 0 || maxDelayMs < 0 || jitterRatio < 0) {
    throw new RangeError('Retry settings must be non-negative and retries must be an integer.');
  }

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= retries || !shouldRetry(error)) throw error;
      const exponentialDelay = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
      const jitter = exponentialDelay * jitterRatio * Math.random();
      await new Promise<void>(resolve => setTimeout(resolve, exponentialDelay + jitter));
    }
  }
}

/** Promise.race timeout wrapper. The caller's operation is not cancelled on timeout. */
export async function withTimeout<T>(
  operation: Promise<T>,
  timeoutMs: number,
  message = 'Operation timed out',
): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError('timeoutMs must be a positive number.');
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new ReviewError(ErrorCodes.TIMEOUT, message)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
