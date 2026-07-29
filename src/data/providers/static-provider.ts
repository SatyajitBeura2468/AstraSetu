import {
  celestialObjects,
  getDailyBriefing,
  missions,
  quests,
  skyEvents,
} from "@/data/astrasetu";
import { withProviderEnvelope } from "@/lib/providers/provider-runtime";

const source = {
  id: "astrasetu-curated",
  name: "AstraSetu curated catalogue",
  homepage: "https://github.com/SatyajitBeura2468/AstraSetu",
};

function staticEnvelope<T>(cacheKey: string, data: T) {
  return withProviderEnvelope({
    cacheKey: `static:${cacheKey}`,
    source,
    freshness: "verified-static",
    maxAgeSeconds: 30 * 24 * 60 * 60,
    load: async () => ({
      data,
      sourceUpdatedAt: "2026-07-29T00:00:00.000Z",
    }),
    fallback: () => data,
  });
}

export const staticDataProvider = {
  getBriefing: (date = new Date()) =>
    staticEnvelope(`briefing:${date.toISOString().slice(0, 10)}`, getDailyBriefing(date)),
  listAtlasObjects: () => staticEnvelope("atlas", celestialObjects),
  getAtlasObject: (slug: string) =>
    staticEnvelope(
      `atlas:${slug}`,
      celestialObjects.find((object) => object.slug === slug) ?? null,
    ),
  listMissions: () => staticEnvelope("missions", missions),
  getMission: (slug: string) =>
    staticEnvelope(
      `mission:${slug}`,
      missions.find((mission) => mission.slug === slug) ?? null,
    ),
  listEvents: () => staticEnvelope("events", skyEvents),
  listQuests: () => staticEnvelope("quests", quests),
};
