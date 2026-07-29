import { staticDataProvider } from "@/data/providers/static-provider";
import { fail, ok } from "@/lib/api-response";

export async function GET() {
  try {
    return ok(await staticDataProvider.listQuests());
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to load quests");
  }
}
