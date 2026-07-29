import { z } from "zod";

import {
  fetchValidatedJson,
  withProviderEnvelope,
} from "@/lib/providers/provider-runtime";
import type { DataEnvelope } from "@/types/data-envelope";
import type { SourceImageData } from "@/types/live-domain";

const epicSchema = z.array(
  z.object({
    identifier: z.string(),
    caption: z.string(),
    image: z.string(),
    date: z.string(),
  }),
);

export async function getEarthImageEnvelope(): Promise<
  DataEnvelope<SourceImageData | null>
> {
  return withProviderEnvelope({
    cacheKey: "nasa-epic:natural",
    source: {
      id: "nasa-epic",
      name: "NASA DSCOVR EPIC",
      homepage: "https://epic.gsfc.nasa.gov/",
      dataUrl: "https://epic.gsfc.nasa.gov/about/api",
    },
    freshness: "near-live",
    maxAgeSeconds: 24 * 60 * 60,
    load: async () => {
      const payload = await fetchValidatedJson(
        "nasa-epic",
        "https://epic.gsfc.nasa.gov/api/natural",
        epicSchema,
        {
          timeoutMs: 10_000,
          revalidateSeconds: 24 * 60 * 60,
          tags: ["provider:imagery"],
          retry: 1,
        },
      );
      const image = payload[0];
      if (!image) return { data: null };
      const capturedAt = new Date(`${image.date.replace(" ", "T")}Z`);
      const year = capturedAt.getUTCFullYear();
      const month = String(capturedAt.getUTCMonth() + 1).padStart(2, "0");
      const day = String(capturedAt.getUTCDate()).padStart(2, "0");
      const data: SourceImageData = {
        imageUrl: `https://epic.gsfc.nasa.gov/archive/natural/${year}/${month}/${day}/jpg/${image.image}.jpg`,
        thumbnailUrl: `https://epic.gsfc.nasa.gov/archive/natural/${year}/${month}/${day}/thumbs/${image.image}.jpg`,
        sourceName: "NASA DSCOVR EPIC",
        sourceUrl: "https://epic.gsfc.nasa.gov/",
        credit: "NASA EPIC team",
        capturedAt: capturedAt.toISOString(),
        alt: image.caption,
      };
      return {
        data,
        observedAt: data.capturedAt,
        sourceUpdatedAt: data.capturedAt,
      };
    },
    fallback: () => null,
  });
}
