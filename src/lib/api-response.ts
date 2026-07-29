import { NextResponse } from "next/server";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(
    {
      ok: true,
      data,
      servedAt: new Date().toISOString(),
    },
    init,
  );
}

export function fail(message: string, status = 500, code = "request_failed") {
  return NextResponse.json(
    {
      ok: false,
      error: { code, message },
      servedAt: new Date().toISOString(),
    },
    { status },
  );
}
