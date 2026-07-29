"use client";

import {
  Bookmark,
  CalendarPlus,
  ExternalLink,
  RadioTower,
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";

import { TrajectoryVisual } from "@/components/charts/trajectory-visual";
import { FreshnessBadge, LivingDataNotice } from "@/components/data/provider-ui";
import { PageHeader } from "@/components/core/page-header";
import { CosmicButton } from "@/components/ui/cosmic-button";
import { HologramPanel } from "@/components/ui/hologram-panel";
import { missions } from "@/data/astrasetu";
import { useLivingData } from "@/hooks/use-living-data";
import { cn } from "@/lib/utils";
import { useAstraStore } from "@/store/astra-store";
import type { DataEnvelope } from "@/types/data-envelope";
import type { LaunchEvent } from "@/types/live-domain";

type MissionTab = "upcoming" | "active" | "archive";

function addToCalendar(launch: LaunchEvent) {
  if (!launch.windowStart) return;
  const stamp = (value: string) => new Date(value).toISOString().replace(/[-:]/g, "").replace(".000", "");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AstraSetu//Launch Window//EN",
    "BEGIN:VEVENT",
    `UID:${launch.id}@astrasetu`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(launch.windowStart)}`,
    ...(launch.windowEnd ? [`DTEND:${stamp(launch.windowEnd)}`] : []),
    `SUMMARY:${launch.name.replace(/[,;]/g, " ")}`,
    `DESCRIPTION:${launch.scheduleState.replace(/-/g, " ")} — verify the provider before travel.`,
    `URL:${launch.sourceUrl}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${launch.slug || "launch-window"}.ics`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function MissionControl({ initialMission }: { initialMission?: string }) {
  const { data, error, refresh } = useLivingData();
  const [tab, setTab] = useState<MissionTab>(initialMission ? "archive" : "upcoming");
  const [query, setQuery] = useState("");
  const [selectedArchive, setSelectedArchive] = useState(initialMission ?? missions[0].slug);
  const [selectedLaunchId, setSelectedLaunchId] = useState<string>();
  const saved = useAstraStore((state) => state.savedMissions);
  const toggleSavedMission = useAstraStore((state) => state.toggleSavedMission);
  const launches = data?.launches.data ?? [];
  const selectedLaunch = launches.find((launch) => launch.id === selectedLaunchId) ?? launches[0];
  const selectedMission = missions.find((mission) => mission.slug === selectedArchive) ?? missions[0];

  const archive = useMemo(() => {
    const normalized = query.toLowerCase().trim();
    return missions.filter((mission) =>
      !normalized || `${mission.name} ${mission.agency} ${mission.objective} ${mission.destination}`.toLowerCase().includes(normalized),
    );
  }, [query]);

  return (
    <div className="route-shell md:pl-24">
      <PageHeader
        title="Mission Control"
        description="Verified provider launch windows sit beside a clearly separated curated mission archive. Schedules can change; historical trajectories are educational diagrams."
      />
      <LivingDataNotice error={error} fallback={data?.launches.isFallback} onRetry={refresh} />

      <div className="mt-5 flex gap-2 overflow-x-auto rounded-full border border-white/10 bg-black/15 p-1 sm:w-fit">
        {(["upcoming", "active", "archive"] as const).map((item) => (
          <button
            key={item}
            className={cn("min-h-11 shrink-0 rounded-full px-5 text-sm font-semibold capitalize", tab === item ? "bg-white text-slate-950" : "text-slate-300")}
            type="button"
            onClick={() => setTab(item)}
          >
            {item === "active" ? "Recent / active" : item}
          </button>
        ))}
      </div>

      {tab !== "archive" ? (
        <div className="mt-5 grid gap-5 xl:grid-cols-[.62fr_1fr]">
          <aside className="observatory-frame rounded-[1.5rem] p-4">
            <div className="flex items-center justify-between px-2 pb-4">
              <div><p className="instrument-label">Launch Library 2</p><h2 className="mt-2 font-display text-2xl font-semibold">{tab === "upcoming" ? "Upcoming windows" : "Recent or active"}</h2></div>
              {data ? <FreshnessBadge envelope={data.launches as DataEnvelope<unknown>} /> : null}
            </div>
            <div className="grid gap-2">
              {(tab === "upcoming" ? launches : launches.filter((launch) => ["launched", "completed"].includes(launch.scheduleState))).map((launch) => (
                <button key={launch.id} className={cn("w-full rounded-xl border p-4 text-left", selectedLaunch?.id === launch.id ? "border-solar/40 bg-solar/[0.08]" : "border-white/10 bg-white/[0.03]")} type="button" onClick={() => setSelectedLaunchId(launch.id)}>
                  <span className="block text-sm font-semibold text-white">{launch.name}</span>
                  <span className="mt-2 block text-xs text-slate-400">{launch.windowStart ? new Date(launch.windowStart).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "No provider window"} · {launch.scheduleState.replace(/-/g, " ")}</span>
                </button>
              ))}
              {tab === "active" && !launches.some((launch) => ["launched", "completed"].includes(launch.scheduleState)) ? (
                <p className="rounded-xl border border-white/10 p-4 text-sm text-slate-400">No recent or active item was returned in this bounded provider result.</p>
              ) : null}
            </div>
          </aside>

          {selectedLaunch ? (
            <section className="observatory-frame rounded-[1.5rem] p-5 sm:p-7">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="instrument-label">{selectedLaunch.agency}</p>
                  <h2 className="mt-3 font-display text-4xl font-semibold">{selectedLaunch.name}</h2>
                  <p className="mt-3 text-sm uppercase tracking-[.13em] text-solar">{selectedLaunch.scheduleState.replace(/-/g, " ")}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedLaunch.windowStart ? <CosmicButton onClick={() => addToCalendar(selectedLaunch)} variant="ghost"><CalendarPlus className="h-4 w-4" /> Add calendar</CosmicButton> : null}
                  <CosmicButton href={selectedLaunch.sourceUrl} variant="secondary"><ExternalLink className="h-4 w-4" /> Provider record</CosmicButton>
                </div>
              </div>
              <p className="mt-6 max-w-3xl text-base leading-7 text-slate-200">{selectedLaunch.missionDescription}</p>
              <dl className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ["Vehicle", selectedLaunch.vehicle],
                  ["Pad", selectedLaunch.pad],
                  ["Location", selectedLaunch.location],
                  ["Precision", selectedLaunch.precision ?? "Not supplied"],
                ].map(([label, value]) => <div key={label} className="border-l border-white/12 pl-4"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-2 text-sm font-semibold text-white">{value}</dd></div>)}
              </dl>
              <div className="mt-7 rounded-2xl border border-solar/20 bg-solar/[0.06] p-4 text-sm leading-6 text-slate-300">
                A launch window is a provider-reported schedule, not a guarantee. Calendar exports include a verification reminder.
              </div>
            </section>
          ) : null}
        </div>
      ) : (
        <div className="mt-5 grid gap-5 xl:grid-cols-[.48fr_1fr]">
          <aside className="grid content-start gap-4">
            <label className="relative block">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input className="min-h-12 w-full rounded-xl border border-white/10 bg-black/20 pl-11 pr-4 text-white" placeholder="Search curated archive…" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <div className="grid gap-2">
              {archive.map((mission) => (
                <button key={mission.slug} className={cn("rounded-xl border p-4 text-left", selectedMission.slug === mission.slug ? "border-orbit/40 bg-orbit/[0.08]" : "border-white/10 bg-white/[0.03]")} type="button" onClick={() => setSelectedArchive(mission.slug)}>
                  <span className="block font-semibold text-white">{mission.name}</span><span className="mt-1 block text-xs text-slate-400">{mission.launch} · {mission.agency}</span>
                </button>
              ))}
            </div>
          </aside>
          <HologramPanel>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div><p className="instrument-label">Curated historical record</p><h2 className="mt-3 font-display text-4xl font-semibold">{selectedMission.name}</h2><p className="mt-2 text-sm text-slate-400">{selectedMission.agency} · {selectedMission.destination}</p></div>
              <CosmicButton onClick={() => toggleSavedMission(selectedMission.slug)} variant="ghost"><Bookmark className="h-4 w-4" /> {saved.includes(selectedMission.slug) ? "Saved" : "Save"}</CosmicButton>
            </div>
            <p className="mt-6 text-base leading-7 text-slate-200">{selectedMission.objective}</p>
            <p className="mt-4 text-base leading-7 text-slate-300">{selectedMission.significance}</p>
            <div className="mt-6"><TrajectoryVisual mission={selectedMission} /></div>
            <p className="mt-3 flex items-center gap-2 text-xs text-slate-500"><RadioTower className="h-4 w-4" /> Educational trajectory illustration; not current telemetry.</p>
          </HologramPanel>
        </div>
      )}
    </div>
  );
}
