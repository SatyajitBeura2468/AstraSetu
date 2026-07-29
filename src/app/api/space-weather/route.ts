import { astraDataProvider } from "@/data/providers/registry";
import { fail, ok } from "@/lib/api-response";

export async function GET() {
  try {
    return ok(await astraDataProvider.getSpaceWeather());
  } catch {
    return fail(
      "Space-weather measurements are unavailable.",
      503,
      "space_weather_unavailable",
    );
  }
}
