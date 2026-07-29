import type { CelestialObject } from "@/types/domain";
import type { DataEnvelope } from "@/types/data-envelope";
import type {
  AstraEvent,
  CommandSnapshot,
  EventQuery,
  LaunchEvent,
  LaunchQuery,
  MissionDetail,
  ObserverInput,
  ObservingConditions,
  SatellitePass,
  SatellitePassQuery,
  SkySnapshot,
  SpaceWeatherSnapshot,
} from "@/types/live-domain";

export interface AstraDataProvider {
  getCommandSnapshot(
    input: ObserverInput,
  ): Promise<DataEnvelope<CommandSnapshot>>;
  getSkySnapshot(input: ObserverInput): Promise<DataEnvelope<SkySnapshot>>;
  getObservingConditions(
    input: ObserverInput,
  ): Promise<DataEnvelope<ObservingConditions>>;
  getSpaceWeather(): Promise<DataEnvelope<SpaceWeatherSnapshot>>;
  getUpcomingLaunches(
    input?: LaunchQuery,
  ): Promise<DataEnvelope<LaunchEvent[]>>;
  getMission(slug: string): Promise<DataEnvelope<MissionDetail | null>>;
  getSatellitePasses(
    input: SatellitePassQuery,
  ): Promise<DataEnvelope<SatellitePass[]>>;
  listAtlasObjects(): Promise<DataEnvelope<CelestialObject[]>>;
  getAtlasObject(
    slug: string,
  ): Promise<DataEnvelope<CelestialObject | null>>;
  listEvents(input: EventQuery): Promise<DataEnvelope<AstraEvent[]>>;
}
