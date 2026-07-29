import { astraDataProvider } from "@/data/providers/registry";
import { fail, ok } from "@/lib/api-response";
import {
  observerFromRequest,
  publicValidationMessage,
} from "@/lib/providers/input-validation";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const observer = observerFromRequest(request);
    const ids = url.searchParams
      .get("ids")
      ?.split(",")
      .map((value) => value.trim())
      .filter(Boolean)
      .slice(0, 4);
    return ok(
      await astraDataProvider.getSatellitePasses({
        ...observer,
        satelliteIds: ids,
        hours: 24,
      }),
    );
  } catch (error) {
    const safe = publicValidationMessage(error);
    return fail(safe.message, safe.status, safe.code);
  }
}
