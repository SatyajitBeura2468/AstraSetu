import { getEarthImageEnvelope } from "@/data/providers/imagery-provider";
import { fail, ok } from "@/lib/api-response";

export async function GET() {
  try {
    return ok(await getEarthImageEnvelope());
  } catch {
    return fail("Earth imagery is unavailable.", 503, "earth_imagery_unavailable");
  }
}
