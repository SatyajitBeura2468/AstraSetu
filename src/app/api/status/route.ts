import { getCommandEnvelope } from "@/data/providers/registry";
import { fail, ok } from "@/lib/api-response";
import {
  observerFromRequest,
  publicValidationMessage,
} from "@/lib/providers/input-validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const command = await getCommandEnvelope(observerFromRequest(request));
    return ok({
      providers: command.data.providers,
      overallState: command.data.providers.some((provider) => provider.state === "offline")
        ? "degraded"
        : command.data.providers.some((provider) => provider.state === "degraded")
          ? "degraded"
          : "healthy",
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    const safe = publicValidationMessage(error);
    return fail(safe.message, safe.status, safe.code);
  }
}
