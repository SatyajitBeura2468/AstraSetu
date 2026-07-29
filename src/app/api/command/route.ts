import { astraDataProvider } from "@/data/providers/registry";
import { fail, ok } from "@/lib/api-response";
import {
  observerFromRequest,
  publicValidationMessage,
} from "@/lib/providers/input-validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const input = observerFromRequest(request);
    return ok(await astraDataProvider.getCommandSnapshot(input), {
      headers: { "Cache-Control": "private, max-age=0, must-revalidate" },
    });
  } catch (error) {
    const safe = publicValidationMessage(error);
    return fail(safe.message, safe.status, safe.code);
  }
}
