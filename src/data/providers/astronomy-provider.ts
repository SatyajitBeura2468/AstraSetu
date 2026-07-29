import { calculateSkySnapshot } from "@/lib/sky";
import { withProviderEnvelope } from "@/lib/providers/provider-runtime";
import type { DataEnvelope } from "@/types/data-envelope";
import type {
  ObserverInput,
  ObservingConditions,
  SkySnapshot,
} from "@/types/live-domain";

export async function getSkyEnvelope(
  input: ObserverInput,
  conditions?: ObservingConditions,
): Promise<DataEnvelope<SkySnapshot>> {
  const date = input.date ? new Date(input.date) : new Date();
  const safeDate = Number.isFinite(date.getTime()) ? date : new Date();
  const normalized = { ...input, date: safeDate.toISOString() };

  return withProviderEnvelope({
    cacheKey: `astronomy:${normalized.latitude}:${normalized.longitude}:${normalized.date}`,
    source: {
      id: "astronomy-engine",
      name: "AstraSetu astronomy engine",
      homepage: "https://github.com/cosinekitty/astronomy",
    },
    freshness: "calculated-now",
    maxAgeSeconds: 60,
    load: async () => ({
      data: calculateSkySnapshot(normalized, conditions),
      observedAt: normalized.date,
      sourceUpdatedAt: normalized.date,
    }),
    fallback: () => calculateSkySnapshot(normalized),
  });
}
