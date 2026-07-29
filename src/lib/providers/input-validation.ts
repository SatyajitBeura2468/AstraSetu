import { z } from "zod";

import type { ObserverInput } from "@/types/live-domain";

const observerSchema = z.object({
  label: z.string().trim().min(1).max(120).default("Bhawanipatna, Odisha"),
  lat: z.coerce.number().min(-90).max(90).default(19.9074),
  lng: z.coerce.number().min(-180).max(180).default(83.166),
  elevation: z.coerce.number().min(-500).max(10_000).default(259),
  timezone: z.string().trim().min(1).max(80).default("Asia/Kolkata"),
  date: z
    .string()
    .datetime({ offset: true })
    .optional()
    .refine((value) => !value || Number.isFinite(Date.parse(value)), "Invalid date"),
});

export function observerFromRequest(request: Request): ObserverInput {
  const url = new URL(request.url);
  const parsed = observerSchema.parse({
    label: url.searchParams.get("label") ?? undefined,
    lat: url.searchParams.get("lat") ?? undefined,
    lng: url.searchParams.get("lng") ?? undefined,
    elevation: url.searchParams.get("elevation") ?? undefined,
    timezone: url.searchParams.get("timezone") ?? undefined,
    date: url.searchParams.get("date") ?? undefined,
  });
  return {
    label: parsed.label,
    latitude: parsed.lat,
    longitude: parsed.lng,
    elevation: parsed.elevation,
    timeZone: parsed.timezone,
    date: parsed.date,
  };
}

export function publicValidationMessage(error: unknown) {
  if (error instanceof z.ZodError) {
    return {
      message: error.issues[0]?.message ?? "Invalid request parameters.",
      status: 400,
      code: "invalid_parameters",
    };
  }
  return {
    message: "AstraSetu could not complete this request.",
    status: 500,
    code: "request_failed",
  };
}
