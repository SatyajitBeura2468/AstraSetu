import { z } from "zod";

import {
  fetchValidatedJson,
  withProviderEnvelope,
} from "@/lib/providers/provider-runtime";
import type { DataEnvelope } from "@/types/data-envelope";
import type {
  LaunchEvent,
  LaunchQuery,
  LaunchScheduleState,
} from "@/types/live-domain";

const imageSchema = z
  .object({
    image_url: z.string().url(),
    thumbnail_url: z.string().url().nullable().optional(),
    credit: z.string().nullable().optional(),
    license: z
      .object({
        name: z.string(),
        link: z.string().url().nullable().optional(),
      })
      .nullable()
      .optional(),
  })
  .nullable()
  .optional();

const launchSchema = z.object({
  id: z.string(),
  url: z.string().url(),
  slug: z.string(),
  name: z.string(),
  status: z.object({
    name: z.string(),
    abbrev: z.string().nullable().optional(),
  }),
  last_updated: z.string(),
  net: z.string().nullable().optional(),
  net_precision: z
    .object({
      name: z.string(),
      abbrev: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  window_start: z.string().nullable().optional(),
  window_end: z.string().nullable().optional(),
  probability: z.number().nullable().optional(),
  image: imageSchema,
  launch_service_provider: z
    .object({ name: z.string() })
    .nullable()
    .optional(),
  rocket: z
    .object({
      configuration: z
        .object({
          full_name: z.string().nullable().optional(),
          name: z.string().nullable().optional(),
        })
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
  mission: z
    .object({
      description: z.string().nullable().optional(),
      vid_urls: z
        .array(z.object({ url: z.string().url() }))
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
  pad: z
    .object({
      name: z.string().nullable().optional(),
      location: z
        .object({ name: z.string().nullable().optional() })
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
  vid_urls: z
    .array(z.object({ url: z.string().url() }))
    .nullable()
    .optional(),
});

const launchListSchema = z.object({
  count: z.number(),
  results: z.array(launchSchema),
});

function scheduleState(
  status: string,
  precision?: string | null,
): LaunchScheduleState {
  const normalized = status.toLowerCase();
  if (normalized.includes("scrub")) return "scrubbed";
  if (normalized.includes("delay") || normalized.includes("hold")) return "delayed";
  if (normalized.includes("success")) return "launched";
  if (normalized.includes("complete")) return "completed";
  if (normalized.includes("tbd") || normalized.includes("to be determined")) {
    return "to-be-determined";
  }
  const precisionValue = precision?.toLowerCase() ?? "";
  if (precisionValue.includes("minute") || precisionValue.includes("hour")) {
    return "confirmed-window";
  }
  if (precisionValue.includes("day") || precisionValue.includes("month") || precisionValue.includes("year")) {
    return "approximate";
  }
  return "to-be-determined";
}

export async function getUpcomingLaunchesEnvelope(
  query: LaunchQuery = {},
): Promise<DataEnvelope<LaunchEvent[]>> {
  const limit = Math.max(1, Math.min(query.limit ?? 8, 12));
  const params = new URLSearchParams({
    limit: limit.toString(),
    mode: "normal",
    ordering: "net",
  });
  if (query.agency) params.set("lsp__name", query.agency);
  const url = `https://ll.thespacedevs.com/2.3.0/launches/upcoming/?${params.toString()}`;
  const apiKey = process.env.LL2_API_KEY?.trim();

  return withProviderEnvelope({
    cacheKey: `launch-library:${limit}:${query.agency ?? "all"}`,
    source: {
      id: "launch-library-2",
      name: "The Space Devs Launch Library 2",
      homepage: "https://thespacedevs.com/llapi",
      dataUrl: "https://ll.thespacedevs.com/2.3.0/",
    },
    freshness: "near-live",
    maxAgeSeconds: 30 * 60,
    load: async () => {
      const payload = await fetchValidatedJson(
        "launch-library-2",
        url,
        launchListSchema,
        {
          timeoutMs: 10_000,
          revalidateSeconds: 30 * 60,
          tags: ["provider:launches"],
          retry: 1,
          headers: apiKey ? { Authorization: `Token ${apiKey}` } : undefined,
        },
      );
      const launches = payload.results.map<LaunchEvent>((launch) => {
        const stream =
          launch.vid_urls?.[0]?.url ?? launch.mission?.vid_urls?.[0]?.url;
        return {
          id: launch.id,
          slug: launch.slug,
          name: launch.name,
          agency: launch.launch_service_provider?.name ?? "Agency not supplied",
          vehicle:
            launch.rocket?.configuration?.full_name ??
            launch.rocket?.configuration?.name ??
            "Vehicle not supplied",
          missionDescription:
            launch.mission?.description ??
            "The source has not supplied a mission description.",
          pad: launch.pad?.name ?? "Pad to be determined",
          location: launch.pad?.location?.name ?? "Location to be determined",
          windowStart: launch.window_start ?? launch.net ?? undefined,
          windowEnd: launch.window_end ?? undefined,
          status: launch.status.name,
          scheduleState: scheduleState(
            launch.status.name,
            launch.net_precision?.name,
          ),
          precision: launch.net_precision?.name ?? undefined,
          probability: launch.probability ?? undefined,
          livestreamUrl: stream,
          image: launch.image
            ? {
                url: launch.image.image_url,
                thumbnailUrl: launch.image.thumbnail_url ?? undefined,
                credit: launch.image.credit ?? "Credit not supplied",
                license: launch.image.license?.name,
                licenseUrl: launch.image.license?.link ?? undefined,
              }
            : undefined,
          sourceUpdatedAt: launch.last_updated,
          sourceUrl: launch.url,
        };
      });
      const sourceUpdatedAt = launches
        .map((launch) => launch.sourceUpdatedAt)
        .filter((value): value is string => Boolean(value))
        .sort()
        .at(-1);
      return {
        data: launches,
        observedAt: sourceUpdatedAt,
        sourceUpdatedAt,
      };
    },
    fallback: () => [],
  });
}
