import { z } from "zod";

import {
  fetchValidatedJson,
  withProviderEnvelope,
} from "@/lib/providers/provider-runtime";
import { scoreObservingConditions } from "@/lib/visibility/scoring";
import type { DataEnvelope } from "@/types/data-envelope";
import type {
  ObserverInput,
  ObservingConditions,
  ObservingHour,
} from "@/types/live-domain";

const weatherSchema = z.object({
  utc_offset_seconds: z.number(),
  timezone: z.string(),
  elevation: z.number(),
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    relative_humidity_2m: z.number(),
    precipitation: z.number(),
    weather_code: z.number(),
    cloud_cover: z.number(),
    wind_speed_10m: z.number(),
    wind_gusts_10m: z.number(),
  }),
  hourly: z.object({
    time: z.array(z.string()),
    temperature_2m: z.array(z.number()),
    relative_humidity_2m: z.array(z.number()),
    precipitation_probability: z.array(z.number()),
    precipitation: z.array(z.number()),
    weather_code: z.array(z.number()),
    cloud_cover: z.array(z.number()),
    cloud_cover_low: z.array(z.number()),
    cloud_cover_mid: z.array(z.number()),
    cloud_cover_high: z.array(z.number()),
    visibility: z.array(z.number()),
    wind_speed_10m: z.array(z.number()),
    wind_gusts_10m: z.array(z.number()),
  }),
});

function localIsoToUtc(value: string, offsetSeconds: number) {
  return new Date(Date.parse(`${value}Z`) - offsetSeconds * 1000).toISOString();
}

function emptyConditions(): ObservingConditions {
  const at = new Date().toISOString();
  const current: ObservingHour = {
    at,
    cloudCover: 100,
    lowCloudCover: 100,
    midCloudCover: 100,
    highCloudCover: 100,
    visibilityKm: 0,
    precipitationProbability: 100,
    precipitationMm: 0,
    relativeHumidity: 100,
    windKph: 0,
    windGustKph: 0,
    temperatureC: 0,
    weatherCode: 0,
    score: 0,
  };
  return {
    current,
    hourly: [],
    summary: "Observing forecast unavailable. Local astronomy calculations remain available.",
    score: 0,
    factors: scoreObservingConditions({
      cloudCover: 100,
      visibilityKm: 0,
      precipitationProbability: 100,
      windKph: 0,
      relativeHumidity: 100,
    }).factors,
  };
}

function normalizeWeather(
  payload: z.infer<typeof weatherSchema>,
): ObservingConditions {
  const now = Date.now();
  const hours = payload.hourly.time
    .map<ObservingHour>((time, index) => {
      const values = {
        cloudCover: payload.hourly.cloud_cover[index] ?? 100,
        visibilityKm: (payload.hourly.visibility[index] ?? 0) / 1000,
        precipitationProbability:
          payload.hourly.precipitation_probability[index] ?? 100,
        windKph: payload.hourly.wind_speed_10m[index] ?? 0,
        relativeHumidity: payload.hourly.relative_humidity_2m[index] ?? 100,
      };
      const score = scoreObservingConditions(values).score;
      return {
        at: localIsoToUtc(time, payload.utc_offset_seconds),
        ...values,
        lowCloudCover: payload.hourly.cloud_cover_low[index] ?? 100,
        midCloudCover: payload.hourly.cloud_cover_mid[index] ?? 100,
        highCloudCover: payload.hourly.cloud_cover_high[index] ?? 100,
        precipitationMm: payload.hourly.precipitation[index] ?? 0,
        windGustKph: payload.hourly.wind_gusts_10m[index] ?? 0,
        temperatureC: payload.hourly.temperature_2m[index] ?? 0,
        weatherCode: payload.hourly.weather_code[index] ?? 0,
        score,
      };
    })
    .filter((hour) => Date.parse(hour.at) >= now - 60 * 60_000)
    .slice(0, 48);

  const currentTime = localIsoToUtc(payload.current.time, payload.utc_offset_seconds);
  const nearest =
    hours.reduce<ObservingHour | undefined>((best, hour) => {
      if (!best) return hour;
      return Math.abs(Date.parse(hour.at) - Date.parse(currentTime)) <
        Math.abs(Date.parse(best.at) - Date.parse(currentTime))
        ? hour
        : best;
    }, undefined) ?? emptyConditions().current;
  const currentValues = {
    cloudCover: payload.current.cloud_cover,
    visibilityKm: nearest.visibilityKm,
    precipitationProbability: nearest.precipitationProbability,
    windKph: payload.current.wind_speed_10m,
    relativeHumidity: payload.current.relative_humidity_2m,
  };
  const currentScore = scoreObservingConditions(currentValues);
  const current: ObservingHour = {
    ...nearest,
    at: currentTime,
    cloudCover: currentValues.cloudCover,
    visibilityKm: currentValues.visibilityKm,
    precipitationProbability: currentValues.precipitationProbability,
    relativeHumidity: currentValues.relativeHumidity,
    windKph: currentValues.windKph,
    windGustKph: payload.current.wind_gusts_10m,
    precipitationMm: payload.current.precipitation,
    temperatureC: payload.current.temperature_2m,
    weatherCode: payload.current.weather_code,
    score: currentScore.score,
  };
  const best = hours.reduce<ObservingHour | undefined>(
    (candidate, hour) => (!candidate || hour.score > candidate.score ? hour : candidate),
    undefined,
  );
  const summary =
    current.cloudCover >= 80
      ? "Cloud cover is the main observing constraint."
      : current.precipitationProbability >= 50
        ? "Precipitation risk makes observing uncertain."
        : current.score >= 72
          ? "Conditions are favourable, subject to local obstructions and light pollution."
          : current.score >= 45
            ? "Conditions are mixed; inspect the contributing factors before setting up."
            : "Conditions are poor for optical observing.";

  return {
    current,
    hourly: hours,
    bestWindow: best
      ? {
          start: best.at,
          end: new Date(Date.parse(best.at) + 2 * 60 * 60_000).toISOString(),
          score: best.score,
        }
      : undefined,
    summary,
    score: currentScore.score,
    factors: currentScore.factors,
  };
}

export async function getObservingConditionsEnvelope(
  input: ObserverInput,
): Promise<DataEnvelope<ObservingConditions>> {
  const params = new URLSearchParams({
    latitude: input.latitude.toString(),
    longitude: input.longitude.toString(),
    current:
      "temperature_2m,relative_humidity_2m,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m",
    hourly:
      "temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility,wind_speed_10m,wind_gusts_10m",
    timezone: "auto",
    forecast_days: "3",
  });
  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;

  return withProviderEnvelope({
    cacheKey: `open-meteo:${input.latitude.toFixed(3)}:${input.longitude.toFixed(3)}`,
    source: {
      id: "open-meteo",
      name: "Open-Meteo",
      homepage: "https://open-meteo.com/",
      dataUrl: "https://open-meteo.com/en/docs",
    },
    freshness: "forecast",
    maxAgeSeconds: 20 * 60,
    load: async () => {
      const payload = await fetchValidatedJson("open-meteo", url, weatherSchema, {
        timeoutMs: 8_000,
        revalidateSeconds: 20 * 60,
        tags: ["provider:weather"],
        retry: 1,
      });
      const data = normalizeWeather(payload);
      return {
        data,
        observedAt: data.current.at,
        sourceUpdatedAt: data.current.at,
      };
    },
    fallback: emptyConditions,
  });
}
