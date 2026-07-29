import type { ZodType } from "zod";

import type {
  AstraSource,
  DataEnvelope,
  FreshnessClass,
  ProviderState,
} from "@/types/data-envelope";

type CachedValue<T> = {
  data: T;
  fetchedAt: string;
  observedAt?: string;
  sourceUpdatedAt?: string;
};

type ProviderPayload<T> = {
  data: T;
  observedAt?: string;
  sourceUpdatedAt?: string;
};

type NextFetchInit = RequestInit & {
  next?: {
    revalidate?: number;
    tags?: string[];
  };
};

const globalForCache = globalThis as typeof globalThis & {
  __astraProviderCache?: Map<string, CachedValue<unknown>>;
};

const providerCache =
  globalForCache.__astraProviderCache ?? new Map<string, CachedValue<unknown>>();

if (process.env.NODE_ENV !== "production") {
  globalForCache.__astraProviderCache = providerCache;
}

export class ProviderError extends Error {
  constructor(
    public readonly code: "timeout" | "rate-limit" | "upstream" | "validation" | "network",
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

function sanitizeError(error: unknown) {
  if (error instanceof ProviderError) return error;
  if (error instanceof Error && error.name === "AbortError") {
    return new ProviderError("timeout", "The upstream source did not respond in time.");
  }
  return new ProviderError("network", "The upstream source could not be reached.");
}

function logProviderFailure(providerId: string, error: ProviderError, latencyMs: number) {
  console.warn(
    JSON.stringify({
      event: "astrasetu.provider_failure",
      provider: providerId,
      code: error.code,
      status: error.status,
      latencyMs: Math.round(latencyMs),
    }),
  );
}

export async function fetchValidatedJson<T>(
  providerId: string,
  url: string,
  schema: ZodType<T>,
  options: {
    timeoutMs: number;
    revalidateSeconds: number;
    tags: string[];
    headers?: Record<string, string>;
    retry?: number;
  },
): Promise<T> {
  const attempts = Math.max(1, (options.retry ?? 1) + 1);
  let lastError: ProviderError | undefined;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs);

    try {
      const init: NextFetchInit = {
        headers: {
          Accept: "application/json",
          "User-Agent": "AstraSetu/2.0 educational-observatory",
          ...options.headers,
        },
        signal: controller.signal,
        next: {
          revalidate: options.revalidateSeconds,
          tags: options.tags,
        },
      };
      const response = await fetch(url, init);

      if (response.status === 429) {
        throw new ProviderError("rate-limit", "The source rate limit was reached.", 429);
      }
      if (!response.ok) {
        throw new ProviderError(
          "upstream",
          "The upstream source returned an error.",
          response.status,
        );
      }

      const parsedJson = (await response.json()) as unknown;
      const parsed = schema.safeParse(parsedJson);
      if (!parsed.success) {
        throw new ProviderError("validation", "The upstream response did not match its contract.");
      }
      return parsed.data;
    } catch (error) {
      lastError = sanitizeError(error);
      const transient =
        lastError.code === "timeout" ||
        lastError.code === "network" ||
        (lastError.code === "upstream" && (lastError.status ?? 0) >= 500);
      if (!transient || attempt === attempts - 1) break;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError ?? new ProviderError("network", `${providerId} could not be reached.`);
}

function buildEnvelope<T>({
  data,
  source,
  freshness,
  providerState,
  fetchedAt,
  observedAt,
  sourceUpdatedAt,
  maxAgeSeconds,
  isFallback,
  latencyMs,
  warning,
  errorCode,
}: {
  data: T;
  source: AstraSource;
  freshness: FreshnessClass;
  providerState: ProviderState;
  fetchedAt: string;
  observedAt?: string;
  sourceUpdatedAt?: string;
  maxAgeSeconds: number;
  isFallback: boolean;
  latencyMs?: number;
  warning?: string;
  errorCode?: string;
}): DataEnvelope<T> {
  const fetchedMs = Date.parse(fetchedAt);
  const cacheAgeSeconds = Number.isFinite(fetchedMs)
    ? Math.max(0, Math.floor((Date.now() - fetchedMs) / 1000))
    : 0;
  const isStale = cacheAgeSeconds > maxAgeSeconds;

  return {
    data,
    source,
    freshness: isStale && isFallback ? "stale-fallback" : freshness,
    providerState,
    fetchedAt,
    observedAt,
    sourceUpdatedAt,
    expiresAt: new Date(fetchedMs + maxAgeSeconds * 1000).toISOString(),
    cacheAgeSeconds,
    isStale,
    isFallback,
    latencyMs,
    warning,
    errorCode,
  };
}

export async function withProviderEnvelope<T>({
  cacheKey,
  source,
  freshness,
  maxAgeSeconds,
  load,
  fallback,
}: {
  cacheKey: string;
  source: AstraSource;
  freshness: FreshnessClass;
  maxAgeSeconds: number;
  load: () => Promise<ProviderPayload<T>>;
  fallback: () => T;
}): Promise<DataEnvelope<T>> {
  const startedAt = performance.now();

  try {
    const payload = await load();
    const fetchedAt = new Date().toISOString();
    providerCache.set(cacheKey, {
      ...payload,
      fetchedAt,
    });
    return buildEnvelope({
      ...payload,
      source,
      freshness,
      providerState: "healthy",
      fetchedAt,
      maxAgeSeconds,
      isFallback: false,
      latencyMs: performance.now() - startedAt,
    });
  } catch (unknownError) {
    const error = sanitizeError(unknownError);
    const latencyMs = performance.now() - startedAt;
    logProviderFailure(source.id, error, latencyMs);
    const cached = providerCache.get(cacheKey) as CachedValue<T> | undefined;

    if (cached) {
      return buildEnvelope({
        ...cached,
        source,
        freshness: "cached",
        providerState: "degraded",
        maxAgeSeconds,
        isFallback: true,
        latencyMs,
        warning: "The current source is unavailable. AstraSetu is showing the last validated response.",
        errorCode: error.code,
      });
    }

    return buildEnvelope({
      data: fallback(),
      source,
      freshness: "stale-fallback",
      providerState: "offline",
      fetchedAt: new Date().toISOString(),
      maxAgeSeconds,
      isFallback: true,
      latencyMs,
      warning: "The source is unavailable. A clearly labelled local fallback is active.",
      errorCode: error.code,
    });
  }
}

export function clearProviderMemoryCache() {
  providerCache.clear();
}

export function providerCacheSize() {
  return providerCache.size;
}
