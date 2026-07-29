import { revalidateTag } from "next/cache";

import { fail, ok } from "@/lib/api-response";
import { clearProviderMemoryCache } from "@/lib/providers/provider-runtime";

const allowedTags = [
  "provider:weather",
  "provider:space-weather",
  "provider:launches",
  "provider:satellites",
  "provider:imagery",
] as const;

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return fail(
      "Manual revalidation is disabled. Request-triggered revalidation remains active.",
      503,
      "revalidation_disabled",
    );
  }
  const supplied = request.headers.get("authorization");
  if (supplied !== `Bearer ${secret}`) {
    return fail("Unauthorized.", 401, "unauthorized");
  }
  clearProviderMemoryCache();
  for (const tag of allowedTags) revalidateTag(tag);
  return ok({ revalidated: allowedTags, at: new Date().toISOString() });
}
