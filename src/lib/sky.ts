import * as Astronomy from "astronomy-engine";

import { celestialObjects } from "@/data/astrasetu";
import { scoreObjectVisibility } from "@/lib/visibility/scoring";
import type {
  ObjectVisibility,
  ObservingConditions,
  ObserverInput,
  SkySnapshot,
} from "@/types/live-domain";

export type ObserverLocation = {
  label: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  timeZone?: string;
};

export const defaultLocation: ObserverLocation = {
  label: "Bhawanipatna, Odisha",
  latitude: 19.9074,
  longitude: 83.166,
  elevation: 259,
  timeZone: "Asia/Kolkata",
};

const solarSystemBodies: Partial<Record<string, Astronomy.Body>> = {
  moon: Astronomy.Body.Moon,
  sun: Astronomy.Body.Sun,
  mercury: Astronomy.Body.Mercury,
  venus: Astronomy.Body.Venus,
  mars: Astronomy.Body.Mars,
  jupiter: Astronomy.Body.Jupiter,
  saturn: Astronomy.Body.Saturn,
  uranus: Astronomy.Body.Uranus,
  neptune: Astronomy.Body.Neptune,
};

const fixedCoordinates: Record<
  string,
  { raHours: number; declinationDegrees: number; equipment: ObjectVisibility["equipment"] }
> = {
  "orion-nebula": { raHours: 5.588, declinationDegrees: -5.391, equipment: "binoculars" },
  andromeda: { raHours: 0.712, declinationDegrees: 41.269, equipment: "binoculars" },
  pleiades: { raHours: 3.79, declinationDegrees: 24.117, equipment: "naked-eye" },
  "proxima-centauri-b": {
    raHours: 14.496,
    declinationDegrees: -62.679,
    equipment: "telescope",
  },
};

function toIso(time: Astronomy.AstroTime | null) {
  return time?.date.toISOString();
}

export function directionLabel(azimuthDegrees: number) {
  const labels = [
    "N",
    "NNE",
    "NE",
    "ENE",
    "E",
    "ESE",
    "SE",
    "SSE",
    "S",
    "SSW",
    "SW",
    "WSW",
    "W",
    "WNW",
    "NW",
    "NNW",
  ];
  return labels[Math.round((((azimuthDegrees % 360) + 360) % 360) / 22.5) % 16];
}

function horizontalForBody(body: Astronomy.Body, date: Date, observer: Astronomy.Observer) {
  const equatorial = Astronomy.Equator(body, date, observer, true, true);
  return Astronomy.Horizon(date, observer, equatorial.ra, equatorial.dec, "normal");
}

function horizontalForFixed(
  coordinates: { raHours: number; declinationDegrees: number },
  date: Date,
  observer: Astronomy.Observer,
) {
  return Astronomy.Horizon(
    date,
    observer,
    coordinates.raHours,
    coordinates.declinationDegrees,
    "normal",
  );
}

function angularSeparation(
  first: { ra: number; dec: number },
  second: { ra: number; dec: number },
) {
  const toRadians = Math.PI / 180;
  const firstRa = first.ra * 15 * toRadians;
  const secondRa = second.ra * 15 * toRadians;
  const firstDec = first.dec * toRadians;
  const secondDec = second.dec * toRadians;
  const cosine =
    Math.sin(firstDec) * Math.sin(secondDec) +
    Math.cos(firstDec) * Math.cos(secondDec) * Math.cos(firstRa - secondRa);
  return (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI;
}

function nextAltitudeTransition(
  observer: Astronomy.Observer,
  date: Date,
  altitude: number,
  direction: 1 | -1,
) {
  return toIso(
    Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, direction, date, 2, altitude),
  );
}

function nextTransition(
  observer: Astronomy.Observer,
  date: Date,
): SkySnapshot["twilight"]["nextTransition"] {
  const transitions = [
    { label: "Sunrise", at: toIso(Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, 1, date, 2)) },
    { label: "Sunset", at: toIso(Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, date, 2)) },
    { label: "Civil twilight begins", at: nextAltitudeTransition(observer, date, -6, 1) },
    { label: "Civil twilight ends", at: nextAltitudeTransition(observer, date, -6, -1) },
    { label: "Nautical twilight begins", at: nextAltitudeTransition(observer, date, -12, 1) },
    { label: "Nautical twilight ends", at: nextAltitudeTransition(observer, date, -12, -1) },
    { label: "Astronomical twilight begins", at: nextAltitudeTransition(observer, date, -18, 1) },
    { label: "Astronomical twilight ends", at: nextAltitudeTransition(observer, date, -18, -1) },
  ]
    .filter((item): item is { label: string; at: string } => Boolean(item.at))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return transitions[0];
}

function bestWindowForObject(
  bodyOrCoordinates: Astronomy.Body | { raHours: number; declinationDegrees: number } | null,
  date: Date,
  observer: Astronomy.Observer,
) {
  if (!bodyOrCoordinates) return undefined;
  let best: { at: Date; altitude: number } | undefined;

  for (let step = 0; step <= 24; step += 1) {
    const at = new Date(date.getTime() + step * 30 * 60_000);
    const sun = horizontalForBody(Astronomy.Body.Sun, at, observer);
    const object =
      typeof bodyOrCoordinates === "string"
        ? horizontalForBody(bodyOrCoordinates, at, observer)
        : horizontalForFixed(bodyOrCoordinates, at, observer);
    if (sun.altitude <= -6 && object.altitude > (best?.altitude ?? -90)) {
      best = { at, altitude: object.altitude };
    }
  }

  if (!best) return undefined;
  return {
    start: new Date(best.at.getTime() - 45 * 60_000).toISOString(),
    end: new Date(best.at.getTime() + 45 * 60_000).toISOString(),
  };
}

export function moonPhaseLabel(phaseDegrees: number) {
  const normalized = ((phaseDegrees % 360) + 360) % 360;
  if (normalized < 22.5 || normalized >= 337.5) return "New Moon";
  if (normalized < 67.5) return "Waxing Crescent";
  if (normalized < 112.5) return "First Quarter";
  if (normalized < 157.5) return "Waxing Gibbous";
  if (normalized < 202.5) return "Full Moon";
  if (normalized < 247.5) return "Waning Gibbous";
  if (normalized < 292.5) return "Last Quarter";
  return "Waning Crescent";
}

export function getMoonPhase(date = new Date()) {
  const phaseDegrees = Astronomy.MoonPhase(date);
  const illumination = (1 - Math.cos((phaseDegrees * Math.PI) / 180)) / 2;
  return {
    phaseDegrees,
    label: moonPhaseLabel(phaseDegrees),
    illumination,
  };
}

export function calculateSkySnapshot(
  input: ObserverInput,
  conditions?: ObservingConditions,
): SkySnapshot {
  const date = input.date ? new Date(input.date) : new Date();
  const safeDate = Number.isFinite(date.getTime()) ? date : new Date();
  const location = {
    label: input.label || defaultLocation.label,
    latitude: input.latitude,
    longitude: input.longitude,
    elevation: input.elevation ?? defaultLocation.elevation ?? 0,
    timeZone: input.timeZone ?? defaultLocation.timeZone ?? "UTC",
  };
  const observer = new Astronomy.Observer(
    location.latitude,
    location.longitude,
    location.elevation,
  );
  const moon = getMoonPhase(date);
  const moonEquatorial = Astronomy.Equator(Astronomy.Body.Moon, safeDate, observer, true, true);
  const moonHorizontal = Astronomy.Horizon(
    safeDate,
    observer,
    moonEquatorial.ra,
    moonEquatorial.dec,
    "normal",
  );
  const sunHorizontal = horizontalForBody(Astronomy.Body.Sun, safeDate, observer);
  const conditionScore = conditions?.score;

  const objects = celestialObjects
    .filter((object) => object.slug !== "sun")
    .map<ObjectVisibility>((object) => {
      const body = solarSystemBodies[object.slug];
      const fixed = fixedCoordinates[object.slug];
      const horizontal = body
        ? horizontalForBody(body, safeDate, observer)
        : fixed
          ? horizontalForFixed(fixed, safeDate, observer)
          : null;
      const equatorial = body
        ? Astronomy.Equator(body, safeDate, observer, true, true)
        : fixed
          ? { ra: fixed.raHours, dec: fixed.declinationDegrees }
          : null;
      const moonSeparation = equatorial
        ? angularSeparation(equatorial, moonEquatorial)
        : null;
      const scored = scoreObjectVisibility({
        altitudeDegrees: horizontal?.altitude ?? null,
        sunAltitudeDegrees: sunHorizontal.altitude,
        moonIllumination: moon.illumination,
        moonSeparationDegrees: moonSeparation,
        conditionScore,
      });
      const aboveHorizon = horizontal ? horizontal.altitude > 0 : null;
      const recommendation =
        horizontal === null
          ? "A current topocentric calculation is unavailable; use the clearly labelled seasonal reference."
          : horizontal.altitude <= 0
            ? `${object.name} is below the local horizon at this time.`
            : sunHorizontal.altitude > -6
              ? `${object.name} is above the horizon, but the sky is not yet dark.`
              : scored.score >= 70
                ? `${object.name} is well placed for the selected observer and conditions.`
                : `${object.name} is observable with limitations shown in the score factors.`;
      const bodyOrCoordinates = body ?? fixed ?? null;

      return {
        slug: object.slug,
        name: object.name,
        altitudeDegrees: horizontal?.altitude ?? null,
        azimuthDegrees: horizontal?.azimuth ?? null,
        direction: horizontal ? directionLabel(horizontal.azimuth) : null,
        aboveHorizon,
        riseAt: body
          ? toIso(Astronomy.SearchRiseSet(body, observer, 1, safeDate, 2))
          : undefined,
        setAt: body
          ? toIso(Astronomy.SearchRiseSet(body, observer, -1, safeDate, 2))
          : undefined,
        moonSeparationDegrees: moonSeparation,
        bestWindow: bestWindowForObject(bodyOrCoordinates, safeDate, observer),
        score: scored.score,
        factors: scored.factors,
        recommendation,
        equipment:
          fixed?.equipment ??
          (object.slug === "moon" || object.slug === "jupiter" || object.slug === "mars"
            ? "naked-eye"
            : "telescope"),
        calculationMode: body
          ? "solar-system"
          : fixed
            ? "fixed-coordinate"
            : "seasonal-fallback",
      };
    })
    .sort((a, b) => b.score - a.score);

  const twilight = {
    sunrise: toIso(Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, 1, safeDate, 2)),
    sunset: toIso(Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, safeDate, 2)),
    civilDawn: nextAltitudeTransition(observer, safeDate, -6, 1),
    civilDusk: nextAltitudeTransition(observer, safeDate, -6, -1),
    nauticalDawn: nextAltitudeTransition(observer, safeDate, -12, 1),
    nauticalDusk: nextAltitudeTransition(observer, safeDate, -12, -1),
    astronomicalDawn: nextAltitudeTransition(observer, safeDate, -18, 1),
    astronomicalDusk: nextAltitudeTransition(observer, safeDate, -18, -1),
    nextTransition: nextTransition(observer, safeDate),
  };

  return {
    observer: location,
    calculatedAt: safeDate.toISOString(),
    localSiderealHours:
      (Astronomy.SiderealTime(safeDate) + location.longitude / 15 + 24) % 24,
    moon: {
      ...moon,
      altitudeDegrees: moonHorizontal.altitude,
      azimuthDegrees: moonHorizontal.azimuth,
      direction: directionLabel(moonHorizontal.azimuth),
      riseAt: toIso(Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, 1, safeDate, 2)),
      setAt: toIso(Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, -1, safeDate, 2)),
    },
    sun: {
      altitudeDegrees: sunHorizontal.altitude,
      azimuthDegrees: sunHorizontal.azimuth,
      direction: directionLabel(sunHorizontal.azimuth),
    },
    twilight,
    objects,
    suggestedTarget: objects.find((object) => object.aboveHorizon) ?? objects[0] ?? null,
  };
}

export function skyPlanner(date = new Date(), location = defaultLocation) {
  const snapshot = calculateSkySnapshot({
    label: location.label,
    latitude: location.latitude,
    longitude: location.longitude,
    elevation: location.elevation,
    timeZone: location.timeZone,
    date: date.toISOString(),
  });
  const suggestedObject = snapshot.suggestedTarget
    ? celestialObjects.find(
        (object) => object.slug === snapshot.suggestedTarget?.slug,
      ) ?? null
    : null;

  return {
    ...snapshot,
    location: snapshot.observer,
    visibleObjects: snapshot.objects
      .filter((object) => object.aboveHorizon)
      .map((object) => object.name),
    suggestedTarget: suggestedObject,
    status: "Local calculation" as const,
  };
}
