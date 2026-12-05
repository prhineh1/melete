const USER_AGENT =
  "MeleteCrawler/2.0 (https://github.com/prhineh1/melete)";
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const MAX_RETRIES = 5;

export interface FetchResult {
  status: number;
  finalUrl: string;
  body: string | null;
}

export function getCrawlConcurrency(): number {
  const parsed = Number.parseInt(process.env.CRAWL_CONCURRENCY ?? "6", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 6;
}

export function getCrawlDelayMs(): number {
  const parsed = Number.parseInt(process.env.CRAWL_DELAY_MS ?? "100", 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 100;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.ceil(seconds * 1000);
  }
  const dateMs = Date.parse(headerValue);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, dateMs - Date.now());
  }
  return null;
}

export async function fetchPage(url: string): Promise<FetchResult> {
  const delayMs = getCrawlDelayMs();
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (attempt === 0 && delayMs > 0) {
      await sleep(delayMs);
    }

    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
        },
        redirect: "follow",
      });

      if (RETRYABLE_STATUSES.has(response.status) && attempt < MAX_RETRIES) {
        const retryAfterMs = parseRetryAfterMs(
          response.headers.get("retry-after")
        );
        const backoffMs =
          retryAfterMs ?? Math.min(30_000, 500 * 2 ** attempt);
        await sleep(backoffMs);
        continue;
      }

      if (response.ok) {
        const body = await response.text();
        return {
          status: response.status,
          finalUrl: response.url || url,
          body,
        };
      }

      return {
        status: response.status,
        finalUrl: response.url || url,
        body: null,
      };
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES) {
        const backoffMs = Math.min(30_000, 500 * 2 ** attempt);
        await sleep(backoffMs);
        continue;
      }
    }
  }

  console.error(`Failed to fetch ${url} after ${MAX_RETRIES + 1} attempts:`, lastError);
  return {
    status: 0,
    finalUrl: url,
    body: null,
  };
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (true) {
      const current = nextIndex++;
      if (current >= items.length) {
        return;
      }
      results[current] = await worker(items[current], current);
    }
  }

  const workerCount = Math.min(Math.max(1, concurrency), items.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}
