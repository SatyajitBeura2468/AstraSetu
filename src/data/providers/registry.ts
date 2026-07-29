import { celestialObjects, missions } from "@/data/astrasetu";
import { getSkyEnvelope } from "@/data/providers/astronomy-provider";
import type { AstraDataProvider } from "@/data/providers/contracts";
import { getEarthImageEnvelope } from "@/data/providers/imagery-provider";
import { getUpcomingLaunchesEnvelope } from "@/data/providers/launch-provider";
import { getSatellitePassesEnvelope } from "@/data/providers/satellite-provider";
import { getSpaceWeatherEnvelope } from "@/data/providers/space-weather-provider";
import { staticDataProvider } from "@/data/providers/static-provider";
import { getObservingConditionsEnvelope } from "@/data/providers/weather-provider";
import { withProviderEnvelope } from "@/lib/providers/provider-runtime";
import type { DataEnvelope, ProviderHealth } from "@/types/data-envelope";
import type {
  AstraEvent,
  CommandSnapshot,
  EventQuery,
  ObserverInput,
} from "@/types/live-domain";

export function envelopeHealth(envelope: DataEnvelope<unknown>): ProviderHealth {
  return {
    id: envelope.source.id,
    name: envelope.source.name,
    state: envelope.providerState,
    freshness: envelope.freshness,
    fetchedAt: envelope.fetchedAt,
    observedAt: envelope.observedAt,
    cacheAgeSeconds: envelope.cacheAgeSeconds,
    isStale: envelope.isStale,
    isFallback: envelope.isFallback,
    warning: envelope.warning,
  };
}

export async function getCommandEnvelope(
  input: ObserverInput,
): Promise<DataEnvelope<CommandSnapshot>> {
  const conditionsPromise = getObservingConditionsEnvelope(input);
  const spaceWeatherPromise = getSpaceWeatherEnvelope();
  const launchesPromise = getUpcomingLaunchesEnvelope({ limit: 8 });
  const satellitesPromise = getSatellitePassesEnvelope({
    ...input,
    hours: 24,
  });
  const earthImagePromise = getEarthImageEnvelope();

  const conditions = await conditionsPromise;
  const skyPromise = getSkyEnvelope(input, conditions.data);
  const [sky, spaceWeather, launches, satellites, earthImage] =
    await Promise.all([
      skyPromise,
      spaceWeatherPromise,
      launchesPromise,
      satellitesPromise,
      earthImagePromise,
    ]);
  const providerEnvelopes = [
    sky,
    conditions,
    spaceWeather,
    launches,
    satellites,
    earthImage,
  ];
  const providers = providerEnvelopes.map((envelope) =>
    envelopeHealth(envelope as DataEnvelope<unknown>),
  );
  const snapshot: CommandSnapshot = {
    generatedFor: input,
    sky,
    conditions,
    spaceWeather,
    launches,
    satellites,
    earthImage,
    providers,
  };

  return withProviderEnvelope({
    cacheKey: `command:${input.latitude.toFixed(3)}:${input.longitude.toFixed(3)}:${input.date ?? "now"}`,
    source: {
      id: "astrasetu-registry",
      name: "AstraSetu provider registry",
      homepage: "https://github.com/SatyajitBeura2468/AstraSetu",
    },
    freshness: "calculated-now",
    maxAgeSeconds: 60,
    load: async () => ({
      data: snapshot,
      observedAt: input.date ?? new Date().toISOString(),
      sourceUpdatedAt: providers
        .map((provider) => provider.observedAt)
        .filter((value): value is string => Boolean(value))
        .sort()
        .slice(-1)[0],
    }),
    fallback: () => snapshot,
  });
}

async function listEvents(
  input: EventQuery,
  observer: ObserverInput,
): Promise<DataEnvelope<AstraEvent[]>> {
  const [sky, launches] = await Promise.all([
    getSkyEnvelope(observer),
    getUpcomingLaunchesEnvelope({ limit: 4 }),
  ]);
  const events: AstraEvent[] = [];
  if (sky.data.twilight.nextTransition) {
    events.push({
      id: `twilight-${sky.data.twilight.nextTransition.at}`,
      title: sky.data.twilight.nextTransition.label,
      at: sky.data.twilight.nextTransition.at,
      description: `Calculated for ${observer.label}.`,
      kind: "calculated",
    });
  }
  for (const launch of launches.data) {
    if (!launch.windowStart) continue;
    events.push({
      id: launch.id,
      title: launch.name,
      at: launch.windowStart,
      description: `${launch.agency} · ${launch.scheduleState.replace(/-/g, " ")}`,
      kind: launches.isFallback ? "cached" : "verified-provider",
    });
  }
  const from = input.from ? Date.parse(input.from) : Number.NEGATIVE_INFINITY;
  const to = input.to ? Date.parse(input.to) : Number.POSITIVE_INFINITY;
  const filtered = events
    .filter((event) => {
      const at = Date.parse(event.at);
      return at >= from && at <= to;
    })
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

  return withProviderEnvelope({
    cacheKey: `events:${observer.latitude}:${observer.longitude}:${input.from ?? ""}:${input.to ?? ""}`,
    source: {
      id: "astrasetu-events",
      name: "AstraSetu calculated and verified events",
    },
    freshness: launches.isFallback ? "cached" : "near-live",
    maxAgeSeconds: 30 * 60,
    load: async () => ({
      data: filtered,
      observedAt: new Date().toISOString(),
      sourceUpdatedAt: launches.sourceUpdatedAt,
    }),
    fallback: () => filtered,
  });
}

const defaultObserver: ObserverInput = {
  label: "Bhawanipatna, Odisha",
  latitude: 19.9074,
  longitude: 83.166,
  elevation: 259,
  timeZone: "Asia/Kolkata",
};

export const astraDataProvider: AstraDataProvider = {
  getCommandSnapshot: getCommandEnvelope,
  getSkySnapshot: (input) => getSkyEnvelope(input),
  getObservingConditions: getObservingConditionsEnvelope,
  getSpaceWeather: getSpaceWeatherEnvelope,
  getUpcomingLaunches: getUpcomingLaunchesEnvelope,
  getMission: async (slug) => {
    const [archive, launches] = await Promise.all([
      staticDataProvider.getMission(slug),
      getUpcomingLaunchesEnvelope({ limit: 12 }),
    ]);
    const liveLaunch = launches.data.find((launch) => launch.slug === slug);
    return withProviderEnvelope({
      cacheKey: `mission-detail:${slug}`,
      source: archive.source,
      freshness: liveLaunch ? launches.freshness : "verified-static",
      maxAgeSeconds: liveLaunch ? 30 * 60 : 30 * 24 * 60 * 60,
      load: async () => ({
        data:
          archive.data || liveLaunch
            ? { archive: archive.data, liveLaunch }
            : null,
        sourceUpdatedAt: liveLaunch?.sourceUpdatedAt ?? archive.sourceUpdatedAt,
      }),
      fallback: () =>
        archive.data
          ? { archive: archive.data, liveLaunch: undefined }
          : null,
    });
  },
  getSatellitePasses: getSatellitePassesEnvelope,
  listAtlasObjects: () => staticDataProvider.listAtlasObjects(),
  getAtlasObject: (slug) => staticDataProvider.getAtlasObject(slug),
  listEvents: (input) => listEvents(input, defaultObserver),
};

export const curatedArchive = {
  objects: celestialObjects,
  missions,
};
