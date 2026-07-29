import { astraDataProvider } from "@/data/providers/registry";
import { fail, ok } from "@/lib/api-response";
import {
  observerFromRequest,
  publicValidationMessage,
} from "@/lib/providers/input-validation";

export async function GET(request: Request) {
  try {
    return ok(await astraDataProvider.getSkySnapshot(observerFromRequest(request)));
  } catch (error) {
    const safe = publicValidationMessage(error);
    return fail(safe.message, safe.status, safe.code);
  }
}
