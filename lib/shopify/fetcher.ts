const DEFAULT_TIMEOUT_MS = 12_000;
const USER_AGENT =
  "Mozilla/5.0 (compatible; CRO-Opportunity-Engine/1.0; +https://example.com/bot)";

export interface FetchResult {
  ok: boolean;
  status: number;
  text: string;
}

export function normalizeBaseUrl(input: string): string {
  let s = input.trim();
  if (!s) throw new Error("Empty URL");
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  const u = new URL(s);
  u.protocol = "https:";
  return u.origin;
}

async function fetchOnce(url: string, timeoutMs: number): Promise<FetchResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
      signal: controller.signal,
      redirect: "follow",
      cache: "no-store",
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } finally {
    clearTimeout(timer);
  }
}

// Fetch with one retry on a 5xx or network error. HTTP status codes are never
// thrown - callers check `ok`/`status`. Only a hard failure (DNS, timeout)
// after the retry throws.
export async function fetchText(
  url: string,
  { timeoutMs = DEFAULT_TIMEOUT_MS, retries = 1 } = {},
): Promise<FetchResult> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const result = await fetchOnce(url, timeoutMs);
      if (result.status >= 500 && attempt < retries) continue;
      return result;
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error(
    `Request to ${url} failed: ${
      lastErr instanceof Error ? lastErr.message : String(lastErr)
    }`,
  );
}

// Fetch and parse JSON. Returns null data on any HTTP or parse failure.
export async function fetchJson<T>(
  url: string,
  opts?: { timeoutMs?: number; retries?: number },
): Promise<{ data: T | null; status: number }> {
  let result: FetchResult;
  try {
    result = await fetchText(url, opts);
  } catch {
    return { data: null, status: 0 };
  }
  if (!result.ok) return { data: null, status: result.status };
  try {
    return { data: JSON.parse(result.text) as T, status: result.status };
  } catch {
    return { data: null, status: result.status };
  }
}
