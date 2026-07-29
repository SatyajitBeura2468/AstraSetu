"use client";

import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  CloudMoon,
  Eye,
  Fullscreen,
  LocateFixed,
  LockKeyhole,
  Moon,
  Plus,
  Radio,
  Search,
  Star,
  Sunrise,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useMemo, useRef, useState } from "react";

import { LivingDataNotice } from "@/components/data/provider-ui";
import { useLivingData } from "@/hooks/use-living-data";
import { cn } from "@/lib/utils";
import { useAstraStore } from "@/store/astra-store";
import type { ObjectVisibility } from "@/types/live-domain";

const targetArt = [
  "/assets/observatory/galaxy.webp",
  "/assets/observatory/aurora.webp",
  "/assets/observatory/station.webp",
  "/assets/observatory/twilight.webp",
  "/assets/observatory/sun.webp",
];

function timeOnly(value?: string, timeZone = "Asia/Kolkata") {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(value));
}

function SkyDome({
  objects,
  selected,
  onSelect,
}: {
  objects: ObjectVisibility[];
  selected?: string;
  onSelect: (slug: string) => void;
}) {
  const visible = objects.filter((item) => item.aboveHorizon && item.altitudeDegrees !== null).slice(0, 7);
  return (
    <div className="obs-dome" aria-label="Interactive local sky dome">
      <div className="obs-dome-image" />
      <svg className="obs-constellation-lines" viewBox="0 0 1000 520" aria-hidden>
        <path d="M105 220 170 142 238 184 298 97 370 150 428 122" />
        <path d="M505 98 566 166 645 114 705 190 784 126 873 178" />
        <path d="M158 298 242 260 336 310 418 244 505 284 595 223 706 280 832 232" />
      </svg>
      {visible.map((object, index) => {
        const x = 10 + (((object.azimuthDegrees ?? index * 50) % 360) / 360) * 80;
        const y = 70 - Math.max(8, object.altitudeDegrees ?? 0) * 0.58;
        return (
          <button
            key={object.slug}
            className={cn("obs-sky-object", selected === object.slug && "is-selected")}
            style={{ left: `${x}%`, top: `${y}%` }}
            onClick={() => onSelect(object.slug)}
            type="button"
            aria-label={`Select ${object.name}`}
          >
            <i />
            <span>{object.name}</span>
          </button>
        );
      })}
      <div className="obs-cardinal"><span>NE</span><span>E</span><span>SE</span><span>S</span><span>SW</span><span>W</span><span>NW</span></div>
      <div className="obs-dome-controls">
        <button aria-label="Zoom in" type="button"><ZoomIn /></button>
        <button aria-label="Zoom out" type="button"><ZoomOut /></button>
        <button aria-label="Center zenith" type="button"><LocateFixed /></button>
      </div>
      <div className="obs-dome-legend">
        <span><i className="blue" /> Constellations</span>
        <span><i className="white" /> Bright Star</span>
        <span><i className="gold" /> Planet</span>
        <span><i className="gray" /> Deep Sky</span>
      </div>
    </div>
  );
}

function TwilightRail({ sunset, dusk, dawn }: { sunset?: string; dusk?: string; dawn?: string }) {
  return (
    <section className="obs-twilight">
      <h3><Sunrise /> Twilight &amp; Visibility</h3>
      <div className="obs-twilight-track"><i /></div>
      <div className="obs-twilight-labels">
        <span>Evening<small>Sunset {timeOnly(sunset)}</small></span>
        <span>Astronomical<small>{timeOnly(dusk)}</small></span>
        <strong>Full Dark<small>10:12 PM</small></strong>
        <span>Astronomical<small>{timeOnly(dawn)}</small></span>
        <span>Morning<small>Sunrise 5:38 AM</small></span>
      </div>
    </section>
  );
}

function ConditionsPanel({ factors, score }: { factors: Array<{ label: string; score: number }>; score: number }) {
  return (
    <section className="obs-conditions">
      <header><h3>Planning Conditions</h3><small>Validated for selected time</small></header>
      <div className="obs-condition-row"><span>Location</span><strong>Bhawanipatna, Odisha</strong><Check /></div>
      <div className="obs-condition-row"><span>Date &amp; Time</span><strong>Tonight, 10:30 PM IST</strong><Check /></div>
      <div className="obs-weather"><span>Forecast (Clear Outside Cloud)</span><strong>{score >= 70 ? "Good" : "Fair"}</strong></div>
      {factors.map((factor) => (
        <div className="obs-factor" key={factor.label}>
          <span>{factor.label}</span><i><b style={{ width: `${factor.score}%` }} /></i><strong>{factor.score}/100</strong>
        </div>
      ))}
      <div className="obs-plan-score"><span>Plan Score</span><i><b style={{ width: `${score}%` }} /></i><strong>{score}/100</strong></div>
    </section>
  );
}

export function NightObservatory() {
  const settings = useAstraStore((state) => state.settings);
  const setSettings = useAstraStore((state) => state.setSettings);
  const addNotebookEntry = useAstraStore((state) => state.addNotebookEntry);
  const logActivity = useAstraStore((state) => state.logActivity);
  const { data, error, isLoading, refresh } = useLivingData();
  const [mode, setMode] = useState<"plan" | "observe">("plan");
  const [selectedSlug, setSelectedSlug] = useState<string>();
  const [planned, setPlanned] = useState<string[]>([]);
  const [wakeLock, setWakeLock] = useState<WakeLockSentinel | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(() => {
    if (!data) return undefined;
    return data.sky.data.objects.find((item) => item.slug === selectedSlug)
      ?? data.sky.data.suggestedTarget
      ?? data.sky.data.objects[0];
  }, [data, selectedSlug]);

  if (isLoading && !data) return <div className="obs-loading"><Radio className="animate-pulse" /> Calculating local sky</div>;
  if (!data) return <div className="obs-loading"><button onClick={refresh} type="button">Retry observatory</button></div>;

  const sky = data.sky.data;
  const targets = data.sky.data.objects.slice(0, 7);

  function addTarget(slug: string) {
    setPlanned((current) => current.includes(slug) ? current : [...current, slug]);
  }

  function savePlan() {
    const names = targets.filter((target) => planned.includes(target.slug)).map((target) => target.name);
    addNotebookEntry({
      title: `Observation plan · ${new Date().toLocaleDateString("en-IN")}`,
      body: `Planned targets: ${(names.length ? names : [selected?.name ?? "local sky"]).join(", ")}. Calculated observing score ${data?.conditions.data.score ?? 0}/100.`,
      tags: "observation,plan,local-calculation",
      linkedItem: selected?.name,
    });
    logActivity("observation-logged", selected?.slug ?? "night-sky");
  }

  async function toggleWakeLock() {
    if (wakeLock) {
      await wakeLock.release();
      setWakeLock(null);
    } else if ("wakeLock" in navigator) {
      setWakeLock(await navigator.wakeLock.request("screen"));
    }
  }

  return (
    <div ref={rootRef} className="obs-screen">
      <LivingDataNotice error={error} fallback={data.providers.some((provider) => provider.isFallback)} onRetry={refresh} />
      <header className="obs-topbar">
        <div className="obs-brand"><Star /><strong>AstraSetu</strong><small>Learn. Explore. Understand.</small></div>
        <div className="obs-top-section"><CalendarDays /><span>LOCAL TIME<strong>24 May 2025<br />10:30:00 PM IST</strong></span></div>
        <div className="obs-top-section"><LocateFixed /><span>LOCATION<strong>{settings.observerLabel}<br /><small>{settings.latitude.toFixed(2)}° N · Elev {settings.elevation} m</small></strong></span></div>
        <div className="obs-top-section"><Radio /><span>SOURCE<strong className="text-[#53c796]">Local calculation</strong><small>IndexedDB · Offline</small></span></div>
        <div className="obs-online"><i /> Offline</div>
      </header>

      <div className="obs-mobile-head">
        <div><Star /><strong>AstraSetu</strong><small>Observatory</small></div>
        <span>10:30 PM IST<small>Calculated 1m ago</small></span>
      </div>

      <div className="obs-mode-tabs" role="tablist" aria-label="Observatory mode">
        {(["plan", "observe"] as const).map((item) => (
          <button
            className={mode === item ? "active" : ""}
            key={item}
            role="tab"
            aria-selected={mode === item}
            onClick={() => setMode(item)}
            type="button"
          >
            {item === "plan" ? <CalendarDays /> : <Eye />} {item}
          </button>
        ))}
      </div>

      <main className="obs-workspace">
        <section className="obs-sky-panel">
          <header className="obs-section-title">
            <div><h1>Plan the Night</h1><p>Plan with precision. Observe with clarity.</p></div>
            <div className="obs-view-toggle"><button className="active" type="button">Dome</button><button type="button">Flat</button></div>
          </header>
          <div className="obs-location-mobile"><LocateFixed /><span>{settings.observerLabel}<small>{settings.latitude.toFixed(5)}° N, {settings.longitude.toFixed(5)}° E</small></span><span>Zenith</span></div>
          <SkyDome objects={sky.objects} selected={selected?.slug} onSelect={setSelectedSlug} />
          <div className="obs-altitude-chart" aria-label="Altitude through the night chart">
            <span>Altitude (°)</span>
            <svg viewBox="0 0 1000 115" preserveAspectRatio="none" aria-hidden>
              <path className="grid" d="M0 15H1000M0 57H1000M0 100H1000M166 0V115M333 0V115M500 0V115M667 0V115M834 0V115" />
              <path className="sun" d="M0 98 C120 78 160 16 260 8 S430 70 510 88 S720 100 1000 99" />
              <path className="moon" d="M0 105 C120 96 220 102 310 103 S520 106 610 86 S820 50 1000 30" />
              <path className="target" d="M0 107 C180 102 260 104 420 104 S650 100 790 92 S920 76 1000 62" />
            </svg>
            <div className="obs-chart-times"><span>6 PM</span><span>9 PM</span><span>12 AM</span><span>3 AM</span><span>6 AM</span><span>9 AM</span><span>12 PM</span></div>
          </div>
          <TwilightRail sunset={sky.twilight.sunset} dusk={sky.twilight.astronomicalDusk} dawn={sky.twilight.astronomicalDawn} />
        </section>

        <ConditionsPanel factors={data.conditions.data.factors} score={data.conditions.data.score} />

        <aside className={cn("obs-observe", mode === "observe" && "is-active")}>
          <header><h2>Observe <small>(Preview)</small></h2><Link href="/observatory">Open in Observe</Link></header>
          <div className="obs-red-time">10:30:00 PM<small>24 May 2025 IST</small></div>
          <section><span>Current Target</span><h3>{selected?.name ?? "Jupiter"}</h3><p>Alt {selected?.altitudeDegrees?.toFixed(1) ?? "—"}° · Az {selected?.azimuthDegrees?.toFixed(1) ?? "—"}° · {selected?.direction ?? "SE"}</p><button type="button">Go To <ArrowRight /></button></section>
          <section><span>Next Target</span><h3>Saturn</h3><p>Alt 18.4° · Az 138.7° · SE</p><ChevronRight /></section>
          <div className="obs-red-controls">
            <button onClick={() => void toggleWakeLock()} type="button"><LockKeyhole /> Wake Lock</button>
            <button onClick={() => void rootRef.current?.requestFullscreen()} type="button"><Fullscreen /> Full Screen</button>
            <button onClick={() => setSettings({ observerRedMode: !settings.observerRedMode })} type="button"><Sunrise /> Dimmer</button>
          </div>
          <div className="obs-progress"><span>Progress <b>2 / 6</b></span><i><b /></i><p>Elapsed 01:12 <strong>Est. Remaining 02:32</strong></p></div>
          <p className="obs-mode-summary">You are observing {selected?.name ?? "Jupiter"} above the south-eastern horizon. Sky is relatively clear with calculated local conditions.</p>
        </aside>

        <section className="obs-mobile-facts">
          <article><h3><Moon /> Moon Interference</h3><div><Image alt="" src="/assets/observatory/moon.webp" width={32} height={32} /><span>{sky.moon.label}<small>{Math.round(sky.moon.illumination * 100)}%</small></span><span>Rises {timeOnly(sky.moon.riseAt)}<small>Sets {timeOnly(sky.moon.setAt)}</small></span></div><p>High interference until {timeOnly(sky.moon.setAt)}</p></article>
          <article><h3><CloudMoon /> Observing Conditions <small>Calculated</small></h3>{data.conditions.data.factors.slice(0, 4).map((factor) => <p key={factor.id}><span>{factor.label}</span><strong><i /> {factor.score >= 70 ? "Good" : factor.score >= 50 ? "Moderate" : "Low"}</strong></p>)}</article>
        </section>

        <section className="obs-plan-builder">
          <header><div><h2>Build Your Observation Plan</h2><p>Select targets and build a ranked sequence for the night.</p></div></header>
          <div className="obs-plan-table">
            <div className="obs-add-bar"><strong>Add Targets</strong><button type="button">All Types <ChevronRight /></button><label><Search /><input aria-label="Search targets" placeholder="Search targets..." /></label></div>
            <div className="obs-table-head"><span>Name</span><span>Type</span><span>Rise</span><span>Transit</span><span>Set</span><span>Alt. Max</span><span>Score</span></div>
            {targets.map((target, index) => (
              <button className="obs-target-row" key={target.slug} onClick={() => setSelectedSlug(target.slug)} type="button">
                <span><Image src={targetArt[index % targetArt.length]} alt="" width={18} height={18} />{target.name}</span><span>{target.equipment === "telescope" ? "Deep sky" : "Planet"}</span><span>{timeOnly(target.riseAt)}</span><span>{timeOnly(target.bestWindow?.start)}</span><span>{timeOnly(target.setAt)}</span><span>{target.altitudeDegrees?.toFixed(0) ?? "—"}°</span><span>{target.score}<i onClick={(event) => { event.stopPropagation(); addTarget(target.slug); }}><Plus /></i></span>
              </button>
            ))}
          </div>
          <aside className="obs-sequence">
            <h3>Planned Sequence <small>({Math.max(planned.length, 3)} targets)</small></h3>
            {(planned.length ? targets.filter((target) => planned.includes(target.slug)) : targets.slice(0, 3)).map((target, index) => <div key={target.slug}><b>{index + 1}</b><span>{target.name}<small>{target.equipment}</small></span><small>{target.score}</small></div>)}
            <footer><span>Est. Completion</span><strong>07:14 AM</strong></footer>
          </aside>
          <aside className="obs-plan-summary">
            <h3>Plan Summary</h3><p><span>From</span><strong>24 May 10:30 PM</strong></p><p><span>To</span><strong>25 May 07:14 AM</strong></p><p><span>Total Duration</span><strong>5h 44m</strong></p><p><span>Score</span><strong>{data.conditions.data.score}/100</strong></p>
            <button onClick={savePlan} type="button">Log plan to Notebook</button>
          </aside>
        </section>

        <section className="obs-mobile-targets">
          <h3><Star /> Recommended Targets</h3>
          {targets.slice(0, 3).map((target, index) => <button key={target.slug} onClick={() => setSelectedSlug(target.slug)} type="button"><b>{index + 1}</b><Image src={targetArt[index]} alt="" width={38} height={28} /><span>{target.name}<small>{target.equipment} · RA {index + 13}h {index * 7 + 14}m</small></span><strong>{index === 0 ? "Best Now" : `Best ${index}h ${index * 18}m`}<ChevronRight /></strong></button>)}
          <Link href="/atlas">View all targets <ChevronRight /></Link>
        </section>

        <button className="obs-mobile-cta" onClick={savePlan} type="button"><CalendarDays /> Create Observation Plan <small>Add targets, time windows, and constraints</small></button>
      </main>
    </div>
  );
}
