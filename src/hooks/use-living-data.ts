"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAstraStore } from "@/store/astra-store";
import type { DataEnvelope } from "@/types/data-envelope";
import type { CommandSnapshot } from "@/types/live-domain";

type ApiResponse<T> =
  | { ok: true; data: T; servedAt: string }
  | { ok: false; error: { code: string; message: string }; servedAt: string };

const requests = new Map<string, Promise<DataEnvelope<CommandSnapshot>>>();

async function loadCommand(url: string, signal?: AbortSignal) {
  if (!signal && requests.has(url)) return requests.get(url)!;
  const promise = fetch(url, {
    signal,
    headers: { Accept: "application/json" },
  }).then(async (response) => {
    const body = (await response.json()) as ApiResponse<
      DataEnvelope<CommandSnapshot>
    >;
    if (!response.ok || !body.ok) {
      throw new Error(
        body.ok ? "AstraSetu could not update its providers." : body.error.message,
      );
    }
    return body.data;
  });
  if (!signal) {
    requests.set(url, promise);
    promise.finally(() => requests.delete(url));
  }
  return promise;
}

export function useLivingData(overrides?: { date?: string; label?: string }) {
  const settings = useAstraStore((state) => state.settings);
  const [envelope, setEnvelope] =
    useState<DataEnvelope<CommandSnapshot> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const mounted = useRef(true);

  const url = useMemo(() => {
    const query = new URLSearchParams({
      label: settings.observerLabel,
      lat: String(settings.latitude),
      lng: String(settings.longitude),
      elevation: String(settings.elevation),
      timezone: settings.timeZone,
    });
    if (overrides?.date) query.set("date", overrides.date);
    if (overrides?.label) query.set("label", overrides.label);
    return `/api/command?${query.toString()}`;
  }, [overrides?.date, overrides?.label, settings]);

  const refresh = useCallback(
    async (background = false) => {
      const controller = new AbortController();
      if (background) setIsRefreshing(true);
      else setIsLoading(true);
      try {
        const next = await loadCommand(url, controller.signal);
        if (!mounted.current) return;
        setEnvelope(next);
        setError(null);
      } catch (cause) {
        if (!mounted.current) return;
        setError(
          cause instanceof Error
            ? cause.message
            : "The observatory could not refresh.",
        );
      } finally {
        if (mounted.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
      return () => controller.abort();
    },
    [url],
  );

  useEffect(() => {
    mounted.current = true;
    void refresh();
    const interval = window.setInterval(
      () => {
        if (document.visibilityState === "visible") void refresh(true);
      },
      settings.dataSaver ? 10 * 60_000 : 5 * 60_000,
    );
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      mounted.current = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, settings.dataSaver]);

  return {
    envelope,
    data: envelope?.data ?? null,
    error,
    isLoading,
    isRefreshing,
    refresh: () => refresh(true),
  };
}
