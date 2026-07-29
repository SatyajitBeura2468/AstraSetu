import { z } from "zod";

import { astraDataProvider } from "@/data/providers/registry";
import { fail, ok } from "@/lib/api-response";
import { publicValidationMessage } from "@/lib/providers/input-validation";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(12).default(8),
  agency: z.string().trim().min(1).max(80).optional(),
});

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = querySchema.parse({
      limit: url.searchParams.get("limit") ?? undefined,
      agency: url.searchParams.get("agency") ?? undefined,
    });
    return ok(await astraDataProvider.getUpcomingLaunches(query));
  } catch (error) {
    const safe = publicValidationMessage(error);
    return fail(safe.message, safe.status, safe.code);
  }
}
