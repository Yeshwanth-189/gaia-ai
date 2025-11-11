export type RetryOpts = {
  retries?: number; baseMs?: number; maxMs?: number; factor?: number; jitter?: boolean;
  isRetriable?: (err: unknown) => boolean; onRetry?: (i: { attempt: number; delayMs: number; error: unknown }) => void;
  signal?: AbortSignal;
};

export async function retry<T>(fn: () => Promise<T>, o: RetryOpts = {}): Promise<T> {
  const { retries = 3, baseMs = 150, maxMs = 4000, factor = 2, jitter = true,
          isRetriable = () => true, onRetry, signal } = o;

  const sleep = (ms: number) => new Promise<void>((res, rej) => {
    if (signal?.aborted) return rej(signal.reason ?? new DOMException('Aborted', 'AbortError'));
    const id = setTimeout(res, ms);
    signal?.addEventListener('abort', () => { clearTimeout(id); rej(signal.reason ?? new DOMException('Aborted','AbortError')); }, { once: true });
  });

  let attempt = 0, lastErr: unknown;
  while (attempt <= retries) {
    try { return await fn(); }
    catch (err) {
      lastErr = err;
      if (!isRetriable(err) || attempt === retries) throw err;
      attempt++;
      const raw = Math.min(maxMs, baseMs * Math.pow(factor, attempt - 1));
      const delayMs = jitter ? Math.floor(Math.random() * (raw + 1)) : raw;
      onRetry?.({ attempt, delayMs, error: err });
      await sleep(delayMs);
    }
  }
  throw lastErr; 
}
