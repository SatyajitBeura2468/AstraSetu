import {
  degreesLat,
  degreesLong,
  ecfToLookAngles,
  eciToEcf,
  eciToGeodetic,
  gstime,
  json2satrec,
  propagate,
  radiansToDegrees,
} from "satellite.js";
import type { OMMJsonObject } from "satellite.js";
import { z } from "zod";

import {
  fetchValidatedJson,
  withProviderEnvelope,
} from "@/lib/providers/provider-runtime";
import { directionLabel } from "@/lib/sky";
import type { DataEnvelope } from "@/types/data-envelope";
import type {
  SatellitePass,
  SatellitePassQuery,
} from "@/types/live-domain";

const trackedSatellites = [
  { id: "iss", name: "ISS (Zarya)", catalogueId: 25544 },
  { id: "astrosat", name: "AstroSat", catalogueId: 40930 },
] as const;

const ommSchema = z.object({
  OBJECT_NAME: z.string(),
  OBJECT_ID: z.string(),
  EPOCH: z.string(),
  MEAN_MOTION: z.union([z.string(), z.number()]),
  ECCENTRICITY: z.union([z.string(), z.number()]),
  INCLINATION: z.union([z.string(), z.number()]),
  RA_OF_ASC_NODE: z.union([z.string(), z.number()]),
  ARG_OF_PERICENTER: z.union([z.string(), z.number()]),
  MEAN_ANOMALY: z.union([z.string(), z.number()]),
  EPHEMERIS_TYPE: z.union([z.literal(0), z.literal("0")]).optional(),
  CLASSIFICATION_TYPE: z.union([z.literal("U"), z.literal("C")]).optional(),
  NORAD_CAT_ID: z.union([z.string(), z.number()]),
  ELEMENT_SET_NO: z.union([z.string(), z.number()]),
  REV_AT_EPOCH: z.union([z.string(), z.number()]).optional(),
  BSTAR: z.union([z.string(), z.number()]),
  MEAN_MOTION_DOT: z.union([z.string(), z.number()]),
  MEAN_MOTION_DDOT: z.union([z.string(), z.number()]),
});
const ommListSchema = z.array(ommSchema).min(1);

type Omm = z.infer<typeof ommSchema>;

function positionAt(
  omm: Omm,
  date: Date,
  observer: { latitude: number; longitude: number; elevation: number },
) {
  const satrec = json2satrec(omm as OMMJsonObject);
  const propagated = propagate(satrec, date, { communityDecayCheckEnabled: true });
  if (!propagated) return null;
  const gmst = gstime(date);
  const geodetic = eciToGeodetic(propagated.position, gmst);
  const ecf = eciToEcf(propagated.position, gmst);
  const look = ecfToLookAngles(
    {
      latitude: (observer.latitude * Math.PI) / 180,
      longitude: (observer.longitude * Math.PI) / 180,
      height: observer.elevation / 1000,
    },
    ecf,
  );
  const speedKps = Math.hypot(
    propagated.velocity.x,
    propagated.velocity.y,
    propagated.velocity.z,
  );
  return {
    latitude: degreesLat(geodetic.latitude),
    longitude: degreesLong(geodetic.longitude),
    altitudeKm: geodetic.height,
    speedKps,
    azimuthDegrees: radiansToDegrees(look.azimuth),
    elevationDegrees: radiansToDegrees(look.elevation),
  };
}

function nextPass(
  omm: Omm,
  from: Date,
  observer: { latitude: number; longitude: number; elevation: number },
  hours: number,
): SatellitePass["nextPass"] {
  let activeStart: Date | undefined;
  let maximum: { at: Date; elevation: number } | undefined;

  for (let minute = 0; minute <= hours * 60; minute += 1) {
    const at = new Date(from.getTime() + minute * 60_000);
    const position = positionAt(omm, at, observer);
    if (!position) continue;
    if (position.elevationDegrees > 0) {
      activeStart ??= at;
      if (!maximum || position.elevationDegrees > maximum.elevation) {
        maximum = { at, elevation: position.elevationDegrees };
      }
    } else if (activeStart && maximum) {
      return {
        start: activeStart.toISOString(),
        maximum: maximum.at.toISOString(),
        maximumElevationDegrees: maximum.elevation,
        end: at.toISOString(),
      };
    }
  }
  return undefined;
}

export async function getSatellitePassesEnvelope(
  query: SatellitePassQuery,
): Promise<DataEnvelope<SatellitePass[]>> {
  const selected = trackedSatellites.filter(
    (satellite) =>
      !query.satelliteIds?.length || query.satelliteIds.includes(satellite.id),
  );
  const date = query.date ? new Date(query.date) : new Date();
  const at = Number.isFinite(date.getTime()) ? date : new Date();
  const observer = {
    latitude: query.latitude,
    longitude: query.longitude,
    elevation: query.elevation ?? 0,
  };

  return withProviderEnvelope({
    cacheKey: `celestrak:${selected.map((item) => item.catalogueId).join("-")}:${observer.latitude.toFixed(2)}:${observer.longitude.toFixed(2)}`,
    source: {
      id: "celestrak",
      name: "CelesTrak GP data",
      homepage: "https://celestrak.org/",
      dataUrl: "https://celestrak.org/NORAD/documentation/gp-data-formats.php",
    },
    freshness: "near-live",
    maxAgeSeconds: 90 * 60,
    load: async () => {
      const rows = await Promise.all(
        selected.map(async (satellite) => {
          const url = `https://celestrak.org/NORAD/elements/gp.php?CATNR=${satellite.catalogueId}&FORMAT=JSON`;
          const payload = await fetchValidatedJson(
            "celestrak",
            url,
            ommListSchema,
            {
              timeoutMs: 10_000,
              revalidateSeconds: 60 * 60,
              tags: ["provider:satellites"],
              retry: 1,
            },
          );
          return { config: satellite, omm: payload[0] };
        }),
      );
      const passes = rows.flatMap<SatellitePass>(({ config, omm }) => {
        const position = positionAt(omm, at, observer);
        if (!position) return [];
        const elevation = position.elevationDegrees;
        return [
          {
            id: config.id,
            name: config.name,
            catalogueId: config.catalogueId,
            elementEpoch: omm.EPOCH,
            elementAgeHours: Math.max(
              0,
              (at.getTime() - Date.parse(omm.EPOCH)) / 3_600_000,
            ),
            ...position,
            direction: directionLabel(position.azimuthDegrees),
            aboveHorizon: elevation > 0,
            nextPass: nextPass(omm, at, observer, Math.min(query.hours ?? 24, 48)),
            visibility: "geometry-only",
            visibilityCaveat:
              "Orbital geometry does not guarantee naked-eye visibility. Illumination, brightness, clouds and local obstructions are not fully modelled.",
          },
        ];
      });
      const sourceUpdatedAt = rows
        .map((row) => row.omm.EPOCH)
        .sort()
        .at(-1);
      return {
        data: passes,
        observedAt: at.toISOString(),
        sourceUpdatedAt,
      };
    },
    fallback: () => [],
  });
}
