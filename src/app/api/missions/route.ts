import { staticDataProvider } from "@/data/providers/static-provider";
import { fail, ok } from "@/lib/api-response";

export async function GET() {
  try {
    return ok(await staticDataProvider.listMissions());
  } catch {
    return fail("Unable to load the mission archive.", 500, "missions_unavailable");
  }
}
