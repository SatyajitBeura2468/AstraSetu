import { z } from "zod";

import {
  fetchValidatedJson,
  withProviderEnvelope,
} from "@/lib/providers/provider-runtime";
import type { DataEnvelope } from "@/types/data-envelope";
import type {
  SpaceWeatherLevel,
  SpaceWeatherSnapshot,
} from "@/types/live-domain";

const kpSchema = z.array(
  z.object({
    time_tag: z.string(),
    Kp: z.coerce.number(),
  }),
);
const scaleSchema = z.record(
  z.string(),
  z.object({
    DateStamp: z.string(),
    TimeStamp: z.string(),
    R: z.object({ Scale: z.string().nullable() }),
    S: z.object({ Scale: z.string().nullable() }),
    G: z.object({ Scale: z.string().nullable() }),
  }),
);
const windSchema = z.array(
  z.object({
    proton_speed: z.coerce.number(),
    time_tag: z.string(),
  }),
);
const magneticSchema = z.array(
  z.object({
    bt: z.coerce.number(),
    bz_gsm: z.coerce.number(),
    time_tag: z.string(),
  }),
);
const alertsSchema = z.array(
  z.object({
    product_id: z.string(),
    issue_datetime: z.string(),
    message: z.string(),
  }),
);

function levelForKp(kp: number | null): SpaceWeatherLevel {
  if (kp === null) return "Unavailable";
  if (kp < 3) return "Quiet";
  if (kp < 4) return "Unsettled";
  if (kp < 5) return "Active";
  if (kp < 7) return "Elevated";
  return "Strong";
}

function emptySpaceWeather(): SpaceWeatherSnapshot {
  return {
    level: "Unavailable",
    kp: null,
    solarWindKph: null,
    magneticFieldNt: null,
    bzNt: null,
    scales: { r: 0, s: 0, g: 0 },
    alerts: [],
    interpretation: "Current NOAA measurements are unavailable.",
    latitudeNote:
      "Orbital and local sky planning still work. Aurora visibility is never inferred from unavailable data.",
  };
}

function alertTitle(message: string) {
  const line = message
    .split(/\r?\n/)
    .map((value) => value.trim())
    .find((value) => value.startsWith("ALERT:") || value.startsWith("WARNING:"));
  return line?.replace(/^(ALERT|WARNING):\s*/, "") ?? "NOAA space-weather notice";
}

export async function getSpaceWeatherEnvelope(): Promise<
  DataEnvelope<SpaceWeatherSnapshot>
> {
  return withProviderEnvelope({
    cacheKey: "noaa-swpc:summary",
    source: {
      id: "noaa-swpc",
      name: "NOAA Space Weather Prediction Center",
      homepage: "https://www.swpc.noaa.gov/",
      dataUrl: "https://services.swpc.noaa.gov/products/",
    },
    freshness: "near-live",
    maxAgeSeconds: 10 * 60,
    load: async () => {
      const [kpRows, scales, windRows, magneticRows, alerts] = await Promise.all([
        fetchValidatedJson(
          "noaa-swpc",
          "https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json",
          kpSchema,
          { timeoutMs: 7_000, revalidateSeconds: 8 * 60, tags: ["provider:space-weather"], retry: 1 },
        ),
        fetchValidatedJson(
          "noaa-swpc",
          "https://services.swpc.noaa.gov/products/noaa-scales.json",
          scaleSchema,
          { timeoutMs: 7_000, revalidateSeconds: 8 * 60, tags: ["provider:space-weather"], retry: 1 },
        ),
        fetchValidatedJson(
          "noaa-swpc",
          "https://services.swpc.noaa.gov/products/summary/solar-wind-speed.json",
          windSchema,
          { timeoutMs: 7_000, revalidateSeconds: 8 * 60, tags: ["provider:space-weather"], retry: 1 },
        ),
        fetchValidatedJson(
          "noaa-swpc",
          "https://services.swpc.noaa.gov/products/summary/solar-wind-mag-field.json",
          magneticSchema,
          { timeoutMs: 7_000, revalidateSeconds: 8 * 60, tags: ["provider:space-weather"], retry: 1 },
        ),
        fetchValidatedJson(
          "noaa-swpc",
          "https://services.swpc.noaa.gov/products/alerts.json",
          alertsSchema,
          { timeoutMs: 7_000, revalidateSeconds: 8 * 60, tags: ["provider:space-weather"], retry: 1 },
        ),
      ]);
      const wind = windRows[0];
      const magnetic = magneticRows[0];
      if (!wind || !magnetic) {
        throw new Error("NOAA summary measurements were empty.");
      }
      const latestKp = kpRows.reduce<(typeof kpRows)[number] | undefined>(
        (latest, row) =>
          !latest || Date.parse(row.time_tag) > Date.parse(latest.time_tag) ? row : latest,
        undefined,
      );
      const currentScales = scales["0"];
      const kp = latestKp?.Kp ?? null;
      const level = levelForKp(kp);
      const scaleNumber = (value: string | null | undefined) =>
        Number.isFinite(Number(value)) ? Number(value) : 0;
      const data: SpaceWeatherSnapshot = {
        level,
        kp,
        kpObservedAt: latestKp?.time_tag
          ? new Date(`${latestKp.time_tag}Z`).toISOString()
          : undefined,
        solarWindKph: wind.proton_speed * 3_600,
        solarWindObservedAt: wind.time_tag,
        magneticFieldNt: magnetic.bt,
        bzNt: magnetic.bz_gsm,
        scales: {
          r: scaleNumber(currentScales?.R.Scale),
          s: scaleNumber(currentScales?.S.Scale),
          g: scaleNumber(currentScales?.G.Scale),
        },
        alerts: alerts.slice(0, 4).map((alert) => ({
          id: alert.product_id,
          issuedAt: new Date(`${alert.issue_datetime.replace(" ", "T")}Z`).toISOString(),
          title: alertTitle(alert.message),
        })),
        interpretation:
          level === "Quiet"
            ? "Geomagnetic conditions are calm. This is useful context for radio and satellite systems."
            : level === "Unsettled"
              ? "Geomagnetic activity is mildly disturbed; impacts are generally limited."
              : level === "Active"
                ? "Geomagnetic activity is active. Inspect the measured Kp and NOAA scales for context."
                : "Space-weather activity is elevated. AstraSetu presents measurements without alarmist inference.",
        latitudeNote:
          "A higher Kp does not by itself make aurora visible from Bhawanipatna. Aurora probability depends strongly on geomagnetic latitude, darkness, weather and local horizon.",
      };
      const observedAt = [data.kpObservedAt, data.solarWindObservedAt]
        .filter((value): value is string => Boolean(value))
        .sort()
        .at(-1);
      return { data, observedAt, sourceUpdatedAt: observedAt };
    },
    fallback: emptySpaceWeather,
  });
}
