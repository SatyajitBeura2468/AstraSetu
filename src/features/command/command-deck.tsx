"use client";

import {
  ArrowUpRight,
  CloudMoon,
  Compass,
  LoaderCircle,
  MapPin,
  Moon,
  Radio,
  RefreshCw,
  Rocket,
  Satellite,
  SunMedium,
  Telescope,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  DataLoadingState,
  FreshnessBadge,
  LastUpdated,
  LivingDataNotice,
  ProviderRail,
} from "@/components/data/provider-ui";
import { PageHeader } from "@/components/core/page-header";
import { CosmicButton } from "@/components/ui/cosmic-button";
import { useLivingData } from "@/hooks/use-living-data";
import { calculateActivityStreak, useAstraStore } from "@/store/astra-store";
import type { DataEnvelope } from "@/types/data-envelope";
import type { CommandSnapshot } from "@/types/live-domain";

function formatTime(value?: string, timeZone?: string) {
  if (!value) return "Not supplied";
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(value));
}

function TimelineRow({
  time,
  title,
  description,
  href,
  icon: Icon,
  envelope,
  accent = "text-orbit",
}: {
  time: string;
  title: string;
  description: string;
  href: string;
  icon: typeof Moon;
  envelope: DataEnvelope<unknown>;
  accent?: string;
}) {
  return (
    <article className="command-timeline-row grid gap-3 border-b border-white/[0.08] py-5 last:border-0 sm:grid-cols-[7rem_2.5rem_1fr_auto] sm:items-start">
      <time className="pt-1 font-mono text-xs uppercase tracking-[0.12em] text-slate-500">
        {time}
      </time>
      <div className={`grid h-10 w-10 place-items-center rounded-full border border-current/25 bg-current/[0.07] ${accent}`}>
        <Icon className="h-4 w-4" aria-hidden />
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-lg font-semibold text-white">{title}</h3>
          <FreshnessBadge envelope={envelope} compact />
        </div>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
          {description}
        </p>
      </div>
      <Link
        className="inline-flex min-h-11 items-center gap-2 self-center text-sm font-semibold text-orbit transition hover:text-white"
        href={href}
      >
        Inspect <ArrowUpRight className="h-4 w-4" />
      </Link>
    </article>
  );
}

function NowStrip({
  command,
  envelope,
  clock,
  refreshing,
  onRefresh,
}: {
  command: CommandSnapshot;
  envelope: DataEnvelope<CommandSnapshot>;
  clock: Date;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const score = command.conditions.data.score;
  const overall = command.providers.some((provider) => provider.state === "offline")
    ? "Provider fallback"
    : command.providers.some((provider) => provider.state === "degraded")
      ? "Partly degraded"
      : "Sources healthy";
  return (
    <section className="observatory-frame overflow-hidden rounded-[1.6rem]">
      <div className="grid gap-px bg-white/[0.08] sm:grid-cols-2 xl:grid-cols-[1.2fr_1fr_.7fr_1fr_auto]">
        <div className="bg-[#071022]/95 p-4">
          <p className="instrument-label">Observer time</p>
          <p className="mt-2 font-mono text-xl text-white" aria-live="off">
            {clock.toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
              timeZone: command.sky.data.observer.timeZone,
            })}
          </p>
        </div>
        <div className="bg-[#071022]/95 p-4">
          <p className="instrument-label">Station</p>
          <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-white">
            <MapPin className="h-4 w-4 text-aurora" />
            {command.generatedFor.label}
          </p>
        </div>
        <div className="bg-[#071022]/95 p-4">
          <p className="instrument-label">Sky score</p>
          <p className="mt-2 font-mono text-xl text-aurora">{score}/100</p>
        </div>
        <div className="bg-[#071022]/95 p-4">
          <p className="instrument-label">Network</p>
          <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-white">
            <span className={`h-2 w-2 rounded-full ${overall === "Sources healthy" ? "bg-aurora" : "bg-solar"}`} />
            {overall}
          </p>
        </div>
        <button
          className="flex min-h-16 items-center justify-center gap-2 bg-orbit/10 px-5 text-sm font-semibold text-orbit transition hover:bg-orbit/20 hover:text-white disabled:opacity-50"
          disabled={refreshing}
          onClick={onRefresh}
          type="button"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>
      <div className="flex flex-col gap-3 border-t border-white/[0.08] bg-black/15 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <ProviderRail providers={command.providers} />
        <p className="text-xs text-slate-500">
          Deck assembled <LastUpdated at={envelope.fetchedAt} />
        </p>
      </div>
    </section>
  );
}

export function CommandDeck() {
  const { data, envelope, error, isLoading, isRefreshing, refresh } =
    useLivingData();
  const [clock, setClock] = useState(() => new Date());
  const explorerName = useAstraStore((state) => state.explorerName);
  const activities = useAstraStore((state) => state.activities);
  const notebookEntries = useAstraStore((state) => state.notebookEntries);
  const streak = calculateActivityStreak(activities);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const recentActivity = activities[0];
  const launch = data?.launches.data[0];
  const satellitePass = data?.satellites.data.find((item) => item.nextPass);
  const target = data?.sky.data.suggestedTarget;
  const timeline = useMemo(() => {
    if (!data) return [];
    return [
      {
        time: formatTime(data.sky.data.twilight.nextTransition?.at, data.sky.data.observer.timeZone),
        title: data.sky.data.twilight.nextTransition?.label ?? "Sky transition",
        description: `${data.conditions.data.summary} The weighted observing score is ${data.conditions.data.score}/100.`,
        href: "/observatory",
        icon: SunMedium,
        envelope: data.conditions as DataEnvelope<unknown>,
        accent: "text-solar",
      },
      {
        time: launch ? formatTime(launch.windowStart, data.sky.data.observer.timeZone) : "Awaiting",
        title: launch?.name ?? "Launch provider has no scheduled result",
        description: launch
          ? `${launch.agency} · ${launch.scheduleState.replace(/-/g, " ")} · ${launch.pad}.`
          : data.launches.warning ?? "The provider returned no upcoming launch record.",
        href: "/missions",
        icon: Rocket,
        envelope: data.launches as DataEnvelope<unknown>,
        accent: "text-mars",
      },
      {
        time: satellitePass?.nextPass
          ? formatTime(satellitePass.nextPass.start, data.sky.data.observer.timeZone)
          : "Geometry",
        title: satellitePass ? `${satellitePass.name} pass` : "Satellite geometry",
        description: satellitePass?.nextPass
          ? `Peak elevation ${satellitePass.nextPass.maximumElevationDegrees.toFixed(0)}°. Visibility is not guaranteed; this pass is calculated from orbital elements.`
          : "No above-horizon pass was found in the current scan window.",
        href: "/observatory",
        icon: Satellite,
        envelope: data.satellites as DataEnvelope<unknown>,
        accent: "text-aurora",
      },
      {
        time: target?.bestWindow
          ? formatTime(target.bestWindow.start, data.sky.data.observer.timeZone)
          : "Tonight",
        title: target ? `Observe ${target.name}` : "Calculated target unavailable",
        description: target?.recommendation ?? "Try a new time or observer location.",
        href: target ? `/atlas?object=${target.slug}` : "/atlas",
        icon: Telescope,
        envelope: data.sky as DataEnvelope<unknown>,
        accent: "text-orbit",
      },
    ];
  }, [data, launch, satellitePass, target]);

  return (
    <div className="route-shell md:pl-24">
      <PageHeader
        title="Command Deck"
        description={`A truthful, observer-aware flight plan for ${explorerName}. Every live-looking value carries its source and freshness.`}
      >
        <CosmicButton href="/observatory" variant="primary">
          <Compass className="h-4 w-4" /> Plan tonight
        </CosmicButton>
      </PageHeader>

      <LivingDataNotice
        error={error}
        fallback={data?.providers.some((provider) => provider.isFallback)}
        onRetry={refresh}
      />

      {isLoading && !data ? (
        <div className="mt-5"><DataLoadingState /></div>
      ) : data && envelope ? (
        <div className="mt-5 grid gap-5">
          <NowStrip
            command={data}
            envelope={envelope}
            clock={clock}
            refreshing={isRefreshing}
            onRefresh={refresh}
          />

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <section className="observatory-frame rounded-[1.6rem] px-5 py-2 sm:px-7">
              <div className="flex flex-col gap-2 border-b border-white/[0.08] py-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="instrument-label">Next sequence</p>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-white">
                    Your observatory timeline
                  </h2>
                </div>
                <p className="text-xs text-slate-500">Times use {data.sky.data.observer.timeZone}</p>
              </div>
              {timeline.map((item) => (
                <TimelineRow key={`${item.title}-${item.time}`} {...item} />
              ))}
            </section>

            <aside className="grid content-start gap-4">
              <section className="telemetry-panel rounded-[1.4rem] p-5">
                <p className="instrument-label">Space environment</p>
                <div className="mt-5 flex items-end justify-between">
                  <div>
                    <p className="font-mono text-4xl text-white">
                      {data.spaceWeather.data.kp ?? "—"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">planetary Kp</p>
                  </div>
                  <Radio className="h-7 w-7 text-aurora" />
                </div>
                <p className="mt-4 text-sm leading-6 text-slate-300">
                  {data.spaceWeather.data.interpretation}
                </p>
                <div className="mt-4"><FreshnessBadge envelope={data.spaceWeather as DataEnvelope<unknown>} /></div>
              </section>

              <section className="telemetry-panel rounded-[1.4rem] p-5">
                <p className="instrument-label">Explorer continuity</p>
                <dl className="mt-4 grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-xs text-slate-500">Active streak</dt>
                    <dd className="mt-1 font-mono text-2xl text-solar">{streak}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Notebook</dt>
                    <dd className="mt-1 font-mono text-2xl text-white">{notebookEntries.length}</dd>
                  </div>
                </dl>
                <p className="mt-4 text-sm leading-6 text-slate-300">
                  {recentActivity
                    ? `Latest: ${recentActivity.subject.replace(/-/g, " ")}.`
                    : "Make a discovery or observation to begin a real activity streak."}
                </p>
                <Link className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-orbit" href="/notebook">
                  Open local notebook <ArrowUpRight className="h-4 w-4" />
                </Link>
              </section>

              <section className="rounded-[1.4rem] border border-orbit/20 bg-orbit/[0.07] p-5">
                <div className="flex items-center gap-3">
                  <CloudMoon className="h-5 w-5 text-orbit" />
                  <p className="font-semibold text-white">Tonight at a glance</p>
                </div>
                <p className="mt-4 text-sm leading-6 text-slate-300">
                  Moon {Math.round(data.sky.data.moon.illumination * 100)}% illuminated,
                  {" "}{data.sky.data.moon.altitudeDegrees > 0 ? "above" : "below"} the horizon.
                </p>
                <p className="mt-2 text-sm text-slate-400">
                  Best weather window: {data.conditions.data.bestWindow
                    ? formatTime(data.conditions.data.bestWindow.start, data.sky.data.observer.timeZone)
                    : "not identified"}.
                </p>
              </section>
            </aside>
          </div>
        </div>
      ) : (
        <section className="mt-5 rounded-[1.6rem] border border-mars/25 bg-mars/[0.06] p-8 text-center">
          <LoaderCircle className="mx-auto h-8 w-8 text-mars" />
          <h2 className="mt-4 font-display text-2xl font-semibold">The deck could not assemble</h2>
          <p className="mx-auto mt-2 max-w-lg text-slate-300">
            Local calculation and provider fallback both failed. Retry without losing your local notebook or progress.
          </p>
          <button className="mt-5 font-semibold text-orbit" onClick={refresh} type="button">
            Try again
          </button>
        </section>
      )}
    </div>
  );
}
