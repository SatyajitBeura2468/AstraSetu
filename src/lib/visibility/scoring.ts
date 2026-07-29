import { clamp } from "@/lib/utils";
import type { ScoreFactor } from "@/types/live-domain";

export function weightedScore(factors: ScoreFactor[]) {
  const totalWeight = factors.reduce((total, factor) => total + factor.weight, 0);
  if (totalWeight <= 0) return 0;
  return Math.round(
    factors.reduce((total, factor) => total + factor.score * factor.weight, 0) /
      totalWeight,
  );
}

export function scoreObservingConditions(input: {
  cloudCover: number;
  visibilityKm: number;
  precipitationProbability: number;
  windKph: number;
  relativeHumidity: number;
}) {
  const factors: ScoreFactor[] = [
    {
      id: "cloud",
      label: "Cloud cover",
      value: `${Math.round(input.cloudCover)}%`,
      score: clamp(100 - input.cloudCover, 0, 100),
      weight: 0.42,
      explanation: "Cloud blocks or scatters incoming light and carries the largest weight.",
    },
    {
      id: "visibility",
      label: "Atmospheric visibility",
      value: `${input.visibilityKm.toFixed(1)} km`,
      score: clamp((input.visibilityKm / 20) * 100, 0, 100),
      weight: 0.2,
      explanation: "Modelled horizontal visibility is a practical transparency proxy.",
    },
    {
      id: "precipitation",
      label: "Precipitation risk",
      value: `${Math.round(input.precipitationProbability)}%`,
      score: clamp(100 - input.precipitationProbability, 0, 100),
      weight: 0.18,
      explanation: "Rain risk lowers both safety and observing continuity.",
    },
    {
      id: "wind",
      label: "Wind",
      value: `${input.windKph.toFixed(1)} km/h`,
      score: clamp(100 - input.windKph * 3.2, 0, 100),
      weight: 0.12,
      explanation: "Stronger wind destabilises mounted optics and reduces comfort.",
    },
    {
      id: "humidity",
      label: "Humidity",
      value: `${Math.round(input.relativeHumidity)}%`,
      score: clamp(120 - input.relativeHumidity, 0, 100),
      weight: 0.08,
      explanation: "High humidity increases haze and dew risk.",
    },
  ];

  return { score: weightedScore(factors), factors };
}

export function scoreObjectVisibility(input: {
  altitudeDegrees: number | null;
  sunAltitudeDegrees: number;
  moonIllumination: number;
  moonSeparationDegrees: number | null;
  conditionScore?: number;
}) {
  const altitudeScore =
    input.altitudeDegrees === null
      ? 35
      : clamp(((input.altitudeDegrees + 5) / 65) * 100, 0, 100);
  const darknessScore = clamp((-input.sunAltitudeDegrees / 18) * 100, 0, 100);
  const moonScore =
    input.moonSeparationDegrees === null
      ? 50
      : clamp(
          100 -
            input.moonIllumination * 55 -
            Math.max(0, 55 - input.moonSeparationDegrees) * 0.75,
          0,
          100,
        );
  const factors: ScoreFactor[] = [
    {
      id: "altitude",
      label: "Altitude",
      value:
        input.altitudeDegrees === null
          ? "Coordinate fallback"
          : `${input.altitudeDegrees.toFixed(1)}°`,
      score: altitudeScore,
      weight: 0.38,
      explanation: "Higher targets pass through less atmosphere.",
    },
    {
      id: "darkness",
      label: "Solar darkness",
      value: `${input.sunAltitudeDegrees.toFixed(1)}° Sun`,
      score: darknessScore,
      weight: 0.25,
      explanation: "Astronomical darkness begins when the Sun is about 18° below the horizon.",
    },
    {
      id: "moon",
      label: "Moon interference",
      value:
        input.moonSeparationDegrees === null
          ? `${Math.round(input.moonIllumination * 100)}% illuminated`
          : `${input.moonSeparationDegrees.toFixed(0)}° separation`,
      score: moonScore,
      weight: 0.17,
      explanation: "A bright nearby Moon reduces contrast, especially for deep-sky targets.",
    },
    {
      id: "conditions",
      label: "Observing conditions",
      value:
        input.conditionScore === undefined
          ? "No forecast"
          : `${Math.round(input.conditionScore)}/100`,
      score: input.conditionScore ?? 50,
      weight: 0.2,
      explanation: "Cloud, visibility, precipitation, wind and humidity are combined transparently.",
    },
  ];

  return { score: weightedScore(factors), factors };
}
