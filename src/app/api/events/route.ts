import { astraDataProvider } from "@/data/providers/registry";
import { fail, ok } from "@/lib/api-response";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    return ok(
      await astraDataProvider.listEvents({
        from: url.searchParams.get("from") ?? undefined,
        to: url.searchParams.get("to") ?? undefined,
      }),
    );
  } catch {
    return fail("Unable to load calculated events.", 500, "events_unavailable");
  }
}
