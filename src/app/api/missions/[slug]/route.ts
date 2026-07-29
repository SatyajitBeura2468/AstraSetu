import { astraDataProvider } from "@/data/providers/registry";
import { fail, ok } from "@/lib/api-response";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const mission = await astraDataProvider.getMission(slug);
    if (!mission.data) return fail("Mission not found", 404, "mission_not_found");
    return ok(mission);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to load mission");
  }
}
