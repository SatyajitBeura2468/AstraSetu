import type { CelestialObject, Mission } from "@/types/domain";
import type { DataEnvelope, ProviderHealth } from "@/types/data-envelope";

export interface ObserverInput {
  label: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  timeZone?: string;
  date?: string;
}

export interface ScoreFactor {
  id: string;
  label: string;
  value: string;
  score: number;
  weight: number;
  explanation: string;
}

export type EquipmentClass = "naked-eye" | "binoculars" | "telescope";
export type CalculationMode = "solar-system" | "fixed-coordinate" | "seasonal-fallback";

export interface ObjectVisibility {
  slug: string;
  name: string;
  altitudeDegrees: number | null;
  azimuthDegrees: number | null;
  direction: string | null;
  aboveHorizon: boolean | null;
  riseAt?: string;
  setAt?: string;
  moonSeparationDegrees: number | null;
  bestWindow?: { start: string; end: string };
  score: number;
  factors: ScoreFactor[];
  recommendation: string;
  equipment: EquipmentClass;
  calculationMode: CalculationMode;
}

export interface TwilightWindows {
  sunrise?: string;
  sunset?: string;
  civilDawn?: string;
  civilDusk?: string;
  nauticalDawn?: string;
  nauticalDusk?: string;
  astronomicalDawn?: string;
  astronomicalDusk?: string;
  nextTransition?: { label: string; at: string };
}

export interface SkySnapshot {
  observer: Required<Pick<ObserverInput, "label" | "latitude" | "longitude">> & {
    elevation: number;
    timeZone: string;
  };
  calculatedAt: string;
  localSiderealHours: number;
  moon: {
    phaseDegrees: number;
    label: string;
    illumination: number;
    altitudeDegrees: number;
    azimuthDegrees: number;
    direction: string;
    riseAt?: string;
    setAt?: string;
  };
  sun: {
    altitudeDegrees: number;
    azimuthDegrees: number;
    direction: string;
  };
  twilight: TwilightWindows;
  objects: ObjectVisibility[];
  suggestedTarget: ObjectVisibility | null;
}

export interface ObservingHour {
  at: string;
  cloudCover: number;
  lowCloudCover: number;
  midCloudCover: number;
  highCloudCover: number;
  visibilityKm: number;
  precipitationProbability: number;
  precipitationMm: number;
  relativeHumidity: number;
  windKph: number;
  windGustKph: number;
  temperatureC: number;
  weatherCode: number;
  score: number;
}

export interface ObservingConditions {
  current: ObservingHour;
  hourly: ObservingHour[];
  bestWindow?: { start: string; end: string; score: number };
  summary: string;
  score: number;
  factors: ScoreFactor[];
}

export type SpaceWeatherLevel =
  | "Quiet"
  | "Unsettled"
  | "Active"
  | "Elevated"
  | "Strong"
  | "Unavailable";

export interface SpaceWeatherSnapshot {
  level: SpaceWeatherLevel;
  kp: number | null;
  kpObservedAt?: string;
  solarWindKph: number | null;
  solarWindObservedAt?: string;
  magneticFieldNt: number | null;
  bzNt: number | null;
  scales: { r: number; s: number; g: number };
  alerts: Array<{ id: string; issuedAt: string; title: string }>;
  interpretation: string;
  latitudeNote: string;
}

export type LaunchScheduleState =
  | "confirmed-window"
  | "approximate"
  | "to-be-determined"
  | "delayed"
  | "scrubbed"
  | "launched"
  | "completed";

export interface LaunchEvent {
  id: string;
  slug: string;
  name: string;
  agency: string;
  vehicle: string;
  missionDescription: string;
  pad: string;
  location: string;
  windowStart?: string;
  windowEnd?: string;
  status: string;
  scheduleState: LaunchScheduleState;
  precision?: string;
  probability?: number;
  livestreamUrl?: string;
  image?: {
    url: string;
    thumbnailUrl?: string;
    credit: string;
    license?: string;
    licenseUrl?: string;
  };
  sourceUpdatedAt?: string;
  sourceUrl: string;
}

export interface LaunchQuery {
  limit?: number;
  agency?: string;
}

export interface SatellitePassQuery extends ObserverInput {
  satelliteIds?: string[];
  hours?: number;
}

export type SatelliteVisibility = "geometry-only" | "potentially-sunlit" | "likely-visible" | "insufficient-data";

export interface SatellitePass {
  id: string;
  name: string;
  catalogueId: number;
  elementEpoch: string;
  elementAgeHours: number;
  latitude: number;
  longitude: number;
  altitudeKm: number;
  speedKps: number;
  azimuthDegrees: number;
  elevationDegrees: number;
  direction: string;
  aboveHorizon: boolean;
  nextPass?: {
    start: string;
    maximum: string;
    maximumElevationDegrees: number;
    end: string;
  };
  visibility: SatelliteVisibility;
  visibilityCaveat: string;
}

export interface EventQuery {
  from?: string;
  to?: string;
}

export interface AstraEvent {
  id: string;
  title: string;
  at: string;
  description: string;
  kind: "calculated" | "verified-provider" | "cached";
}

export interface SourceImageData {
  imageUrl: string;
  thumbnailUrl: string;
  sourceName: string;
  sourceUrl: string;
  credit: string;
  capturedAt: string;
  alt: string;
}

export interface MissionDetail {
  archive: Mission | null;
  liveLaunch?: LaunchEvent;
}

export interface CommandSnapshot {
  generatedFor: ObserverInput;
  sky: DataEnvelope<SkySnapshot>;
  conditions: DataEnvelope<ObservingConditions>;
  spaceWeather: DataEnvelope<SpaceWeatherSnapshot>;
  launches: DataEnvelope<LaunchEvent[]>;
  satellites: DataEnvelope<SatellitePass[]>;
  earthImage: DataEnvelope<SourceImageData | null>;
  providers: ProviderHealth[];
}

export type LiveCelestialObject = CelestialObject & {
  observerContext?: ObjectVisibility;
};
