"use client";

import {
  CalendarClock,
  Eye,
  Fullscreen,
  MapPin,
  MoonStar,
  NotebookPen,
  Radio,
  Sunrise,
  Telescope,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";

import {
  DataLoadingState,
  FreshnessBadge,
  LivingDataNotice,
  ProviderRail,
} from "@/components/data/provider-ui";
import { PageHeader } from "@/components/core/page-header";
import { CosmicButton } from "@/components/ui/cosmic-button";
import { useLivingData } from "@/hooks/use-living-data";
import { cn } from "@/lib/utils";
import { useAstraStore } from "@/store/astra-store";
import type { DataEnvelope } from "@/types/data-envelope";
import type { ObjectVisibility } from "@/types/live-domain";

function localInputValue(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function SkyPlot({
  objects,
  selected,
}: {
  objects: ObjectVisibility[];
  selected: string | null;
}) {
  return (
    <div className="relative aspect-[16/9] min-h-[18rem] overflow-hidden rounded-[1.4rem] border border-white/10 bg-[#02040b] star-noise">
      <div className="absolute inset-x-0 bottom-0 h-2/5 bg-[radial-gradient(ellipse_at_bottom,rgba(91,167,255,.16),transparent_68%)]" />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 560" aria-hidden="true">
        <path d="M50 500 Q500 70 950 500" fill="none" stroke="rgba(91,167,255,.22)" />
        <path d="M120 500 Q500 185 880 500" fill="none" stroke="rgba(255,255,255,.09)" />
        <path d="M280 500 Q500 355 720 500" fill="none" stroke="rgba(255,255,255,.07)" />
        <line x1="50" x2="950" y1="500" y2="500" stroke="rgba(103,232,208,.25)" />
        {["N", "E", "S", "W", "N"].map((label, index) => (
          <text key={`${label}-${index}`} x={50 + index * 225} y="530" fill="rgba(168,182,216,.75)" fontSize="15" textAnchor="middle">{label}</text>
        ))}
        {objects.filter((object) => object.altitudeDegrees !== null && object.aboveHorizon).map((object) => {
          const x = 50 + ((object.azimuthDegrees ?? 0) / 360) * 900;
          const y = 500 - Math.max(0, object.altitudeDegrees ?? 0) / 90 * 400;
          const isSelected = object.slug === selected;
          return (
            <g key={object.slug}>
              <circle cx={x} cy={y} r={isSelected ? 12 : 7} fill={isSelected ? "#ffd166" : "#67e8d0"} opacity={isSelected ? 1 : .8} />
              <circle cx={x} cy={y} r={isSelected ? 21 : 14} fill="none" stroke={isSelected ? "rgba(255,209,102,.5)" : "rgba(103,232,208,.25)"} />
              <text x={x} y={y - 20} fill={isSelected ? "#fff" : "#a8b6d8"} fontSize="13" textAnchor="middle">{object.name}</text>
            </g>
          );
        })}
      </svg>
      <div className="absolute left-4 top-4 rounded-full border border-white/10 bg-black/45 px-3 py-1 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-slate-300">
        Topocentric · altitude / azimuth
      </div>
    </div>
  );
}

export function NightObservatory() {
  const settings = useAstraStore((state) => state.settings);
  const setSettings = useAstraStore((state) => state.setSettings);
  const addNotebookEntry = useAstraStore((state) => state.addNotebookEntry);
  const logActivity = useAstraStore((state) => state.logActivity);
  const [draftDate, setDraftDate] = useState(localInputValue());
  const [appliedDate, setAppliedDate] = useState<string>();
  const [mode, setMode] = useState<"plan" | "observe">("plan");
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [wakeLock, setWakeLock] = useState<WakeLockSentinel | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { data, error, isLoading, isRefreshing, refresh } = useLivingData({
    date: appliedDate,
  });

  const selected = useMemo(() => {
    if (!data) return null;
    return data.sky.data.objects.find((object) => object.slug === selectedSlug)
      ?? data.sky.data.suggestedTarget;
  }, [data, selectedSlug]);

  function applyPlan() {
    const parsed = new Date(draftDate);
    if (Number.isFinite(parsed.getTime())) setAppliedDate(parsed.toISOString());
  }

  async function toggleWakeLock() {
    if (wakeLock) {
      await wakeLock.release();
      setWakeLock(null);
      return;
    }
    if ("wakeLock" in navigator) {
      const lock = await navigator.wakeLock.request("screen");
      lock.addEventListener("release", () => setWakeLock(null));
      setWakeLock(lock);
    }
  }

  function logPlan() {
    if (!data || !selected) return;
    const entry = addNotebookEntry({
      title: `${selected.name} observing plan`,
      body: `${selected.recommendation}\n\nObserver: ${data.sky.data.observer.label}\nCalculated: ${new Date(data.sky.data.calculatedAt).toLocaleString()}\nAltitude: ${selected.altitudeDegrees?.toFixed(1) ?? "unavailable"}°\nAzimuth: ${selected.azimuthDegrees?.toFixed(1) ?? "unavailable"}°\nConditions: ${data.conditions.data.summary}\nProvider state: ${data.conditions.providerState}.`,
      tags: `observation, ${selected.slug}, ${data.conditions.isFallback ? "fallback-data" : "calculated"}`,
      linkedItem: selected.name,
    });
    logActivity("observation-logged", entry.title);
  }

  return (
    <div ref={rootRef} className={cn("route-shell md:pl-24", mode === "observe" && "observe-console")}>
      <PageHeader
        title="Night Observatory"
        description="Plan with observer-aware astronomy and weather, then enter a red-light field console. Scores show their factors; satellite passes remain geometry estimates."
      >
        <div className="flex rounded-full border border-white/12 bg-white/[0.04] p-1">
          {(["plan", "observe"] as const).map((item) => (
            <button
              key={item}
              className={cn(
                "min-h-10 rounded-full px-4 text-sm font-semibold capitalize",
                mode === item ? "bg-white text-slate-950" : "text-slate-300",
              )}
              type="button"
              aria-pressed={mode === item}
              onClick={() => {
                setMode(item);
                if (item === "observe") setSettings({ observerRedMode: true });
              }}
            >
              {item}
            </button>
          ))}
        </div>
      </PageHeader>

      <LivingDataNotice error={error} fallback={data?.providers.some((provider) => provider.isFallback)} onRetry={refresh} />

      <section className="observatory-frame mt-5 rounded-[1.5rem] p-4">
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_auto]">
          <label className="grid gap-2 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
            <span className="flex items-center gap-2"><MapPin className="h-4 w-4 text-aurora" /> Observer station</span>
            <input
              className="min-h-12 rounded-xl border border-white/12 bg-black/20 px-4 text-sm font-medium normal-case tracking-normal text-white"
              value={settings.observerLabel}
              onChange={(event) => setSettings({ observerLabel: event.target.value })}
            />
          </label>
          <label className="grid gap-2 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
            <span className="flex items-center gap-2"><CalendarClock className="h-4 w-4 text-orbit" /> Observation time</span>
            <input
              className="min-h-12 rounded-xl border border-white/12 bg-black/20 px-4 text-sm font-medium normal-case tracking-normal text-white [color-scheme:dark]"
              type="datetime-local"
              value={draftDate}
              onChange={(event) => setDraftDate(event.target.value)}
            />
          </label>
          <button
            className="min-h-12 self-end rounded-xl border border-aurora/40 bg-aurora px-6 text-sm font-bold text-slate-950 transition hover:bg-white"
            onClick={applyPlan}
            type="button"
          >
            Calculate plan
          </button>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Coordinates and timezone are managed in Settings. Changes are applied only when you calculate.
        </p>
      </section>

      {isLoading && !data ? (
        <div className="mt-5"><DataLoadingState /></div>
      ) : data ? (
        <div className="mt-5 grid min-w-0 gap-5">
          <div className="flex min-w-0 flex-col gap-3 overflow-hidden rounded-[1.3rem] border border-white/10 bg-black/15 p-4 lg:flex-row lg:items-center lg:justify-between">
            <ProviderRail providers={data.providers} />
            <p className="flex items-center gap-2 text-xs text-slate-400">
              {isRefreshing ? <Radio className="h-3.5 w-3.5 animate-pulse text-aurora" /> : null}
              Calculated {new Date(data.sky.data.calculatedAt).toLocaleString("en-IN", { timeZone: data.sky.data.observer.timeZone })}
            </p>
          </div>

          {mode === "plan" ? (
            <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(20rem,.6fr)]">
              <section className="observatory-frame min-w-0 overflow-hidden rounded-[1.6rem] p-4 sm:p-6">
                <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="instrument-label">Calculated sky</p>
                    <h2 className="mt-2 font-display text-2xl font-semibold">Tonight&apos;s field</h2>
                  </div>
                  <FreshnessBadge envelope={data.sky as DataEnvelope<unknown>} />
                </div>
                <SkyPlot objects={data.sky.data.objects} selected={selected?.slug ?? null} />
                <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
                  {data.sky.data.objects.slice(0, 7).map((object) => (
                    <button
                      key={object.slug}
                      className={cn(
                        "min-w-36 rounded-xl border p-3 text-left",
                        selected?.slug === object.slug ? "border-solar/45 bg-solar/[0.08]" : "border-white/10 bg-white/[0.03]",
                      )}
                      onClick={() => setSelectedSlug(object.slug)}
                      type="button"
                    >
                      <span className="block text-sm font-semibold text-white">{object.name}</span>
                      <span className="mt-1 block font-mono text-xs text-slate-400">{object.score}/100 · {object.altitudeDegrees?.toFixed(0) ?? "—"}° alt</span>
                    </button>
                  ))}
                </div>
              </section>

              <aside className="grid content-start gap-5">
                <section className="telemetry-panel rounded-[1.5rem] p-5">
                  <div className="flex items-center justify-between">
                    <p className="instrument-label">Selected target</p>
                    <Telescope className="h-5 w-5 text-solar" />
                  </div>
                  <h2 className="mt-4 font-display text-3xl font-semibold">{selected?.name ?? "No target"}</h2>
                  <p className="mt-3 text-sm leading-6 text-slate-300">{selected?.recommendation}</p>
                  <dl className="mt-5 grid grid-cols-2 gap-3">
                    {[
                      ["Altitude", selected?.altitudeDegrees === null ? "—" : `${selected?.altitudeDegrees?.toFixed(1)}°`],
                      ["Direction", selected?.direction ?? "—"],
                      ["Moon gap", selected?.moonSeparationDegrees === null ? "—" : `${selected?.moonSeparationDegrees?.toFixed(0)}°`],
                      ["Equipment", selected?.equipment.replace("-", " ") ?? "—"],
                    ].map(([label, value]) => (
                      <div key={label} className="border-l border-white/12 pl-3">
                        <dt className="text-xs text-slate-500">{label}</dt>
                        <dd className="mt-1 text-sm font-semibold text-white">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <CosmicButton className="mt-5 w-full" onClick={logPlan} variant="primary">
                    <NotebookPen className="h-4 w-4" /> Log this plan
                  </CosmicButton>
                </section>

                <section className="telemetry-panel rounded-[1.5rem] p-5">
                  <div className="flex items-center justify-between">
                    <p className="instrument-label">Observing conditions</p>
                    <MoonStar className="h-5 w-5 text-orbit" />
                  </div>
                  <p className="mt-4 font-mono text-4xl text-aurora">{data.conditions.data.score}<span className="text-lg text-slate-500">/100</span></p>
                  <p className="mt-3 text-sm leading-6 text-slate-300">{data.conditions.data.summary}</p>
                  <div className="mt-4 grid gap-3">
                    {data.conditions.data.factors.map((factor) => (
                      <div key={factor.id}>
                        <div className="flex justify-between text-xs"><span className="text-slate-400">{factor.label}</span><span>{factor.value}</span></div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-orbit" style={{ width: `${factor.score}%` }} /></div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4"><FreshnessBadge envelope={data.conditions as DataEnvelope<unknown>} /></div>
                </section>
              </aside>
            </div>
          ) : (
            <section className="observer-console rounded-[1.6rem] border border-red-500/30 bg-[#090101] p-5 text-red-100 sm:p-8">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-400">Field console · red light</p>
                  <h2 className="mt-2 font-display text-3xl font-semibold">{selected?.name ?? "Night watch"}</h2>
                  <p className="mt-3 max-w-2xl text-sm leading-6 text-red-200/70">
                    {selected?.recommendation} Screen wake lock and fullscreen are optional browser capabilities.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button className="min-h-11 rounded-full border border-red-400/30 px-4 text-sm font-semibold" onClick={() => void toggleWakeLock()} type="button">
                    <Eye className="mr-2 inline h-4 w-4" /> {wakeLock ? "Release wake lock" : "Keep screen awake"}
                  </button>
                  <button className="min-h-11 rounded-full border border-red-400/30 px-4 text-sm font-semibold" onClick={() => void rootRef.current?.requestFullscreen()} type="button">
                    <Fullscreen className="mr-2 inline h-4 w-4" /> Fullscreen
                  </button>
                </div>
              </div>
              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-red-500/20 p-5"><p className="text-xs text-red-300/60">ALTITUDE</p><p className="mt-2 font-mono text-3xl">{selected?.altitudeDegrees?.toFixed(1) ?? "—"}°</p></div>
                <div className="rounded-2xl border border-red-500/20 p-5"><p className="text-xs text-red-300/60">AZIMUTH</p><p className="mt-2 font-mono text-3xl">{selected?.azimuthDegrees?.toFixed(1) ?? "—"}°</p></div>
                <div className="rounded-2xl border border-red-500/20 p-5"><p className="text-xs text-red-300/60">SKY SCORE</p><p className="mt-2 font-mono text-3xl">{data.conditions.data.score}</p></div>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-4 text-sm text-red-200/70">
                <span><Sunrise className="mr-2 inline h-4 w-4" /> {data.sky.data.twilight.nextTransition?.label}: {data.sky.data.twilight.nextTransition ? new Date(data.sky.data.twilight.nextTransition.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—"}</span>
                <button className="font-semibold text-red-100 underline underline-offset-4" onClick={logPlan} type="button">Record observation</button>
                <button className="font-semibold text-red-100 underline underline-offset-4" onClick={() => setSettings({ observerRedMode: false })} type="button">Disable persistent red mode</button>
              </div>
            </section>
          )}
        </div>
      ) : null}
    </div>
  );
}
