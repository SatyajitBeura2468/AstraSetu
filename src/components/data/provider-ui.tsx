"use client";

import { AlertTriangle, Database, RotateCw, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";
import type { DataEnvelope, ProviderHealth } from "@/types/data-envelope";

function relativeTime(value: string) {
  const seconds = Math.max(0, Math.round((Date.now() - Date.parse(value)) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`;
  return `${Math.round(seconds / 86400)}d ago`;
}

export function LastUpdated({ at }: { at: string }) {
  const [label, setLabel] = useState(() => relativeTime(at));
  useEffect(() => {
    setLabel(relativeTime(at));
    const id = window.setInterval(() => setLabel(relativeTime(at)), 30_000);
    return () => window.clearInterval(id);
  }, [at]);
  return (
    <time dateTime={at} title={new Date(at).toLocaleString()}>
      {label}
    </time>
  );
}

export function FreshnessBadge({
  envelope,
  compact = false,
}: {
  envelope: DataEnvelope<unknown>;
  compact?: boolean;
}) {
  const tone = envelope.isFallback
    ? "border-solar/30 bg-solar/10 text-solar"
    : envelope.isStale
      ? "border-mars/30 bg-mars/10 text-mars"
      : "border-aurora/30 bg-aurora/10 text-aurora";
  return (
    <details className="group relative inline-block">
      <summary
        className={cn(
          "flex cursor-pointer list-none items-center gap-2 rounded-full border px-2.5 py-1 text-[0.68rem] font-bold uppercase tracking-[0.12em]",
          tone,
        )}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        {envelope.isFallback
          ? "Fallback"
          : envelope.isStale
            ? "Stale"
            : compact
              ? envelope.freshness.replace(/-/g, " ")
              : `Updated ${relativeTime(envelope.fetchedAt)}`}
      </summary>
      <div className="absolute right-0 z-40 mt-2 w-72 rounded-2xl border border-white/12 bg-[#071022] p-4 text-left text-xs normal-case tracking-normal text-slate-300 shadow-astro">
        <p className="font-semibold text-white">{envelope.source.name}</p>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2">
          <dt>Fetched</dt>
          <dd className="text-right"><LastUpdated at={envelope.fetchedAt} /></dd>
          <dt>Observed</dt>
          <dd className="text-right">{envelope.observedAt ? <LastUpdated at={envelope.observedAt} /> : "Not supplied"}</dd>
          <dt>Cache age</dt>
          <dd className="text-right">{envelope.cacheAgeSeconds}s</dd>
        </dl>
        {envelope.warning ? (
          <p className="mt-3 border-t border-white/10 pt-3 text-solar">
            {envelope.warning}
          </p>
        ) : null}
        {envelope.source.homepage ? (
          <a
            className="mt-3 inline-flex font-semibold text-orbit hover:text-white"
            href={envelope.source.homepage}
            rel="noreferrer"
            target="_blank"
          >
            Open source ↗
          </a>
        ) : null}
      </div>
    </details>
  );
}

export function ProviderRail({ providers }: { providers: ProviderHealth[] }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2" aria-label="Provider health">
      {providers.map((provider) => (
        <span
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-2.5 py-1 text-[0.68rem] text-slate-300"
          key={provider.id}
          title={`${provider.name}: ${provider.state}${provider.warning ? ` — ${provider.warning}` : ""}`}
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              provider.state === "healthy"
                ? "bg-aurora"
                : provider.state === "degraded"
                  ? "bg-solar"
                  : "bg-mars",
            )}
          />
          {provider.name.replace("AstraSetu ", "").replace(" forecast", "")}
        </span>
      ))}
    </div>
  );
}

export function LivingDataNotice({
  error,
  fallback,
  onRetry,
}: {
  error?: string | null;
  fallback?: boolean;
  onRetry?: () => void;
}) {
  if (!error && !fallback) return null;
  return (
    <div
      className="flex flex-col gap-3 rounded-2xl border border-solar/25 bg-solar/[0.07] p-4 text-sm text-slate-200 sm:flex-row sm:items-center sm:justify-between"
      role="status"
    >
      <div className="flex items-start gap-3">
        {error ? <WifiOff className="mt-0.5 h-4 w-4 text-solar" /> : <AlertTriangle className="mt-0.5 h-4 w-4 text-solar" />}
        <p>
          {error ??
            "One or more external providers are unavailable. AstraSetu is showing labelled cached or static fallback data."}
        </p>
      </div>
      {onRetry ? (
        <button
          className="inline-flex shrink-0 items-center gap-2 font-semibold text-solar hover:text-white"
          onClick={onRetry}
          type="button"
        >
          <RotateCw className="h-4 w-4" /> Retry
        </button>
      ) : null}
    </div>
  );
}

export function DataLoadingState() {
  return (
    <div className="observatory-frame min-h-[18rem] animate-pulse rounded-[1.6rem] p-6" role="status">
      <div className="flex items-center gap-3 text-sm text-slate-300">
        <Database className="h-4 w-4 text-orbit" />
        Connecting local calculations and external providers…
      </div>
      <div className="mt-8 h-3 w-2/3 rounded bg-white/10" />
      <div className="mt-3 h-3 w-1/2 rounded bg-white/10" />
      <div className="mt-12 grid grid-cols-3 gap-3">
        <div className="h-24 rounded-xl bg-white/[0.05]" />
        <div className="h-24 rounded-xl bg-white/[0.05]" />
        <div className="h-24 rounded-xl bg-white/[0.05]" />
      </div>
    </div>
  );
}
