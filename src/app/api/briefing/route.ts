import { staticDataProvider } from "@/data/providers/static-provider";
import { fail, ok } from "@/lib/api-response";

export async function GET() {
  try {
    return ok(await staticDataProvider.getBriefing(new Date()));
  } catch {
    return fail("Unable to load the curated briefing.", 500, "briefing_unavailable");
  }
}
