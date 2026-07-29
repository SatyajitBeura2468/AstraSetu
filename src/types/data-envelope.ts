export type FreshnessClass =
  | "live"
  | "near-live"
  | "forecast"
  | "calculated-now"
  | "verified-static"
  | "educational-simulation"
  | "cached"
  | "stale-fallback"
  | "unavailable";

export type ProviderState = "healthy" | "degraded" | "offline" | "disabled";

export interface AstraSource {
  id: string;
  name: string;
  homepage?: string;
  dataUrl?: string;
}

export interface DataEnvelope<T> {
  data: T;
  source: AstraSource;
  freshness: FreshnessClass;
  providerState: ProviderState;
  fetchedAt: string;
  observedAt?: string;
  sourceUpdatedAt?: string;
  expiresAt?: string;
  cacheAgeSeconds: number;
  isStale: boolean;
  isFallback: boolean;
  latencyMs?: number;
  warning?: string;
  errorCode?: string;
}

export interface ProviderHealth {
  id: string;
  name: string;
  state: ProviderState;
  freshness: FreshnessClass;
  fetchedAt: string;
  observedAt?: string;
  cacheAgeSeconds: number;
  isStale: boolean;
  isFallback: boolean;
  warning?: string;
}
