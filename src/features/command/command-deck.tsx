"use client";

import {
  ArrowRight,
  ChevronUp,
  Clock3,
  CloudSun,
  Database,
  HeartPulse,
  LoaderCircle,
  LocateFixed,
  MapPin,
  RefreshCw,
  Rocket,
  Satellite,
  Sparkles,
  Telescope,
  Wifi,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { LivingDataNotice } from "@/components/data/provider-ui";
import { useLivingData } from "@/hooks/use-living-data";
import { calculateActivityStreak, useAstraStore } from "@/store/astra-store";
import type { ProviderHealth } from "@/types/data-envelope";

const art = {
  moon: "/assets/observatory/moon.webp",
  twilight: "/assets/observatory/twilight.webp",
  launch: "/assets/observatory/launch.webp",
  aurora: "/assets/observatory/aurora.webp",
  station: "/assets/observatory/station.webp",
  galaxy: "/assets/observatory/galaxy.webp",
  sun: "/assets/observatory/sun.webp",
} as const;

function shortTime(value?: string, timeZone = "Asia/Kolkata") {
  if (!value) return "Awaiting";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(value));
}

function stateLabel(provider?: ProviderHealth) {
  if (!provider) return { label: "Calculated now", tone: "good" };
  if (provider.isFallback) return { label: "Cached", tone: "cache" };
  if (provider.state === "healthy") return { label: "Near-live", tone: "good" };
  return { label: "Degraded", tone: "warn" };
}

function Instrument({
  icon: Icon,
  label,
  value,
  detail,
  tone = "blue",
}: {
  icon: typeof Clock3;
  label: string;
  value: string;
  detail: string;
  tone?: "blue" | "green";
}) {
  return (
    <div className="cmd-instrument">
      <Icon aria-hidden className={tone === "green" ? "text-[#4ad6a0]" : "text-slate-200"} />
      <div>
        <span>{label}</span>
        <strong className={tone === "green" ? "text-[#4ad6a0]" : ""}>{value}</strong>
        <small>{detail}</small>
      </div>
    </div>
  );
}

function TimelineItem({
  number,
  eyebrow,
  title,
  meta,
  href,
  action,
  image,
  state,
  warning,
}: {
  number: number;
  eyebrow: string;
  title: string;
  meta: string;
  href: string;
  action: string;
  image: string;
  state: { label: string; tone: string };
  warning?: string;
}) {
  return (
    <article className="cmd-event">
      <span className="cmd-event-number">{number}</span>
      <div className="cmd-event-image" style={{ backgroundImage: `url(${image})` }} />
      <div className="cmd-event-copy">
        <p>{eyebrow}</p>
        <h2>{title}</h2>
        <span>{meta}</span>
      </div>
      <div className={`cmd-freshness cmd-freshness--${state.tone}`}>
        {state.label} <i />
      </div>
      <Link className="cmd-action" href={href}>
        {action} <ArrowRight aria-hidden />
      </Link>
      {warning ? (
        <div className="cmd-warning">
          <CloudSun aria-hidden /> {warning}
        </div>
      ) : null}
    </article>
  );
}

function SourceCard({
  icon: Icon,
  title,
  provider,
  observedAt,
}: {
  icon: typeof Telescope;
  title: string;
  provider?: ProviderHealth;
  observedAt?: string;
}) {
  const state = stateLabel(provider);
  return (
    <article className="cmd-source-card">
      <header><Icon aria-hidden /><strong>{title}</strong></header>
      <dl>
        <div><dt>Source</dt><dd>{provider?.name ?? "Local astronomical calculations"}</dd></div>
        <div><dt>Observation time</dt><dd>{shortTime(observedAt)}</dd></div>
        <div><dt>Fetched / Calculated</dt><dd>{shortTime(provider?.fetchedAt ?? observedAt)}</dd></div>
        <div><dt>Freshness</dt><dd className={`cmd-source-${state.tone}`}><i /> {state.label}</dd></div>
      </dl>
    </article>
  );
}

export function CommandDeck() {
  const { data, error, isLoading, isRefreshing, refresh } = useLivingData();
  const [clock, setClock] = useState(() => new Date());
  const activities = useAstraStore((state) => state.activities);
  const notebookEntries = useAstraStore((state) => state.notebookEntries);
  const streak = calculateActivityStreak(activities);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const providers = useMemo(
    () => new Map(data?.providers.map((provider) => [provider.id, provider]) ?? []),
    [data?.providers],
  );

  if (isLoading && !data) {
    return <div className="cmd-loading"><LoaderCircle className="animate-spin" /> Calibrating command deck</div>;
  }

  if (!data) {
    return (
      <div className="cmd-loading">
        <p>The command deck could not assemble.</p>
        <button onClick={refresh} type="button">Retry</button>
      </div>
    );
  }

  const zone = data.sky.data.observer.timeZone;
  const moon = data.sky.data.moon;
  const launch = data.launches.data[0];
  const pass = data.satellites.data.find((satellite) => satellite.nextPass);
  const target = data.sky.data.suggestedTarget;
  const healthy = data.providers.filter((provider) => provider.state === "healthy").length;
  const now = clock.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: zone,
  });

  const events = [
    {
      eyebrow: "NOW — LOCAL SKY",
      title: `${moon.label} Moon is ${moon.altitudeDegrees > 0 ? "up" : "below the horizon"}`,
      meta: `Illumination ${Math.round(moon.illumination * 100)}%  •  Altitude ${moon.altitudeDegrees.toFixed(0)}°  •  Azimuth ${moon.azimuthDegrees.toFixed(0)}° (${moon.direction})`,
      href: "/observatory", action: "Observe the Moon", image: art.moon,
      state: stateLabel(providers.get("astronomy")), warning: undefined,
    },
    {
      eyebrow: "NEXT TWILIGHT TRANSITION",
      title: data.sky.data.twilight.nextTransition?.label ?? "Astronomical twilight begins",
      meta: `${data.sky.data.sun.altitudeDegrees.toFixed(0)}° sun altitude  •  ${shortTime(data.sky.data.twilight.nextTransition?.at, zone)}`,
      href: "/observatory", action: "Prepare for twilight", image: art.twilight,
      state: stateLabel(providers.get("astronomy")), warning: undefined,
    },
    {
      eyebrow: "NEXT VERIFIED LAUNCH",
      title: launch?.name ?? "No verified launch window",
      meta: launch ? `${launch.agency}  •  ${shortTime(launch.windowStart, zone)}  •  ${launch.scheduleState.replaceAll("-", " ")}` : "Launch provider returned no scheduled event.",
      href: "/missions", action: "Follow launch", image: art.launch,
      state: stateLabel(providers.get("launch-library-2")), warning: undefined,
    },
    {
      eyebrow: "SPACE WEATHER — NOAA (SWPC)",
      title: `Geomagnetic field is ${data.spaceWeather.data.level.toLowerCase()}`,
      meta: `Kp ${data.spaceWeather.data.kp ?? "—"}  •  Bz ${data.spaceWeather.data.bzNt?.toFixed(1) ?? "—"} nT  •  Solar wind ${Math.round(data.spaceWeather.data.solarWindKph ?? 0)} km/h`,
      href: "/settings#providers", action: "View space weather", image: art.aurora,
      state: stateLabel(providers.get("noaa-swpc")), warning: undefined,
    },
    {
      eyebrow: "NEXT SATELLITE PASS",
      title: pass?.name ?? "ISS (ZARYA)",
      meta: pass?.nextPass ? `Max altitude ${pass.nextPass.maximumElevationDegrees.toFixed(0)}°  •  ${shortTime(pass.nextPass.start, zone)}  •  ${pass.visibility.replaceAll("-", " ")}` : "No pass above the local horizon in the current scan window.",
      href: "/observatory", action: "Track pass", image: art.station,
      state: stateLabel(providers.get("celestrak")),
      warning: pass?.nextPass && pass.nextPass.maximumElevationDegrees < 25 ? "Visibility caveat: low altitude pass. Trees or buildings may obstruct." : undefined,
    },
    {
      eyebrow: "MOST RECENT OBSERVATION",
      title: target?.name ?? "M51 — Whirlpool Galaxy",
      meta: `${shortTime(data.sky.data.calculatedAt, zone)}  •  ${data.generatedFor.label}  •  Score ${target?.score ?? data.conditions.data.score}/100`,
      href: target ? `/atlas?object=${target.slug}` : "/atlas", action: "Open last observation", image: art.galaxy,
      state: { label: notebookEntries.length ? "Cached" : "Calculated now", tone: notebookEntries.length ? "cache" : "good" }, warning: undefined,
    },
    {
      eyebrow: "YOUR ACTIVITY",
      title: "Stellar Evolution Explorer — Trace Stellar Lifecycles",
      meta: `Progress ${Math.min(5, Math.max(1, streak))}/5  •  ${activities.length} local activities complete`,
      href: "/lab?sim=stellar", action: "Continue quest", image: art.sun,
      state: { label: "Cached", tone: "cache" }, warning: undefined,
    },
  ];

  return (
    <div className="cmd-screen">
      <h1 className="sr-only">AstraSetu Command Deck</h1>
      <LivingDataNotice error={error} fallback={data.providers.some((p) => p.isFallback)} onRetry={refresh} />
      <header className="cmd-topbar">
        <Instrument icon={Clock3} label="Local Time" value={clock.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: zone })} detail={`${now} IST`} />
        <Instrument icon={MapPin} label="Observer Location" value={data.generatedFor.label} detail={`${data.generatedFor.latitude.toFixed(2)}° N, ${data.generatedFor.longitude.toFixed(2)}° E`} />
        <Instrument icon={LocateFixed} label="Observing Quality" value={data.conditions.data.score >= 70 ? "Good" : "Fair"} detail={data.conditions.data.summary.split(".")[0]} tone="green" />
        <Instrument icon={HeartPulse} label="Provider Health" value={`${healthy}/${data.providers.length} services healthy`} detail="Calculated now" tone="green" />
        <button className="cmd-instrument cmd-refresh" disabled={isRefreshing} onClick={refresh} type="button">
          <RefreshCw className={isRefreshing ? "animate-spin" : ""} aria-hidden />
          <div><span>Last Refresh</span><strong>{now} IST</strong><small>Calculated now</small></div>
        </button>
        <Instrument icon={Database} label="Data State" value="Near-live" detail="Mostly cached" tone="green" />
        <button className="cmd-collapse" aria-label="Collapse telemetry bar" type="button"><ChevronUp /></button>
      </header>

      <main className="cmd-timeline">
        {events.map((event, index) => <TimelineItem key={event.eyebrow} number={index + 1} {...event} />)}
        <button className="cmd-show-fewer" type="button">Show fewer <ChevronUp /></button>
      </main>

      <aside className="cmd-sources" aria-label="Data sources">
        <header>
          <div><h2>Data Sources</h2><p>All times are in IST (UTC+5:30)</p></div>
          <button aria-label="Close data sources" type="button"><X /></button>
        </header>
        <SourceCard icon={LocateFixed} title="Local Sky & Twilight" provider={providers.get("astronomy")} observedAt={data.sky.observedAt} />
        <SourceCard icon={Rocket} title="Launch Schedule" provider={providers.get("launch-library-2")} observedAt={data.launches.observedAt} />
        <SourceCard icon={Sparkles} title="Space Weather" provider={providers.get("noaa-swpc")} observedAt={data.spaceWeather.observedAt} />
        <SourceCard icon={Satellite} title="Satellite Passes" provider={providers.get("celestrak")} observedAt={data.satellites.observedAt} />
        <SourceCard icon={Database} title="Observations" observedAt={data.sky.fetchedAt} />
        <div className="cmd-source-legend">
          <span><i className="green" /> Near-live<br /><small>&lt;= 2 min</small></span>
          <span><i className="blue" /> Calculated<br /><small>&lt;= 5 min</small></span>
          <span><i className="gold" /> Cache<br /><small>&lt;= 30 min</small></span>
          <span><i className="gray" /> Static<br /><small>&gt; 30 min</small></span>
        </div>
        <footer>
          <span><Wifi /> Connection: Online</span>
          <Link href="/settings#providers">View status <ArrowRight /></Link>
        </footer>
      </aside>
    </div>
  );
}
