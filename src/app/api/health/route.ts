import { ok } from "@/lib/api-response";

export function GET() {
  return ok({
    service: "AstraSetu",
    status: "available",
    mode: "local-first observatory",
    detail: "Process health only. Provider health is exposed at /api/status.",
  });
}
