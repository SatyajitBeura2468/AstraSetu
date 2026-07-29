"use client";

import {
  Crosshair,
  Download,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import { useRef, useState } from "react";

import { ProviderRail } from "@/components/data/provider-ui";
import { PageHeader } from "@/components/core/page-header";
import { CosmicButton } from "@/components/ui/cosmic-button";
import { HologramPanel } from "@/components/ui/hologram-panel";
import { useLivingData } from "@/hooks/use-living-data";
import {
  calculateActivityStreak,
  defaultSettings,
  useAstraStore,
  type AstraSettings,
} from "@/store/astra-store";
import type { NotebookEntry } from "@/types/domain";

function downloadJson(name: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function validEntries(value: unknown): NotebookEntry[] {
  if (!Array.isArray(value) || value.length > 500) {
    throw new Error("Notebook import must contain at most 500 entries.");
  }
  return value.map((entry, index) => {
    if (!entry || typeof entry !== "object") throw new Error(`Entry ${index + 1} is invalid.`);
    const candidate = entry as Partial<NotebookEntry>;
    if (
      typeof candidate.id !== "string" ||
      typeof candidate.title !== "string" ||
      typeof candidate.body !== "string" ||
      !Array.isArray(candidate.tags) ||
      typeof candidate.createdAt !== "string" ||
      typeof candidate.updatedAt !== "string"
    ) {
      throw new Error(`Entry ${index + 1} has an unsupported shape.`);
    }
    return {
      id: candidate.id.slice(0, 120),
      title: candidate.title.slice(0, 240),
      body: candidate.body.slice(0, 20_000),
      tags: candidate.tags.filter((tag): tag is string => typeof tag === "string").slice(0, 8),
      linkedItem: typeof candidate.linkedItem === "string" ? candidate.linkedItem.slice(0, 240) : undefined,
      createdAt: candidate.createdAt,
      updatedAt: candidate.updatedAt,
    };
  });
}

export function SettingsConsole() {
  const state = useAstraStore((store) => store);
  const [name, setName] = useState(state.explorerName);
  const [draft, setDraft] = useState<AstraSettings>(state.settings);
  const importRef = useRef<HTMLInputElement | null>(null);
  const { data, isRefreshing, refresh } = useLivingData();

  function savePreferences() {
    if (
      !Number.isFinite(draft.latitude) ||
      draft.latitude < -90 ||
      draft.latitude > 90 ||
      !Number.isFinite(draft.longitude) ||
      draft.longitude < -180 ||
      draft.longitude > 180
    ) {
      state.pushToast({ tone: "error", title: "Check observer coordinates" });
      return;
    }
    state.setExplorerName(name);
    state.setSettings(draft);
    state.pushToast({
      tone: "success",
      title: "Observatory preferences saved",
      description: "The next provider refresh will use this station.",
    });
  }

  function exportData() {
    downloadJson("astrasetu-local-data.json", {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      explorerName: state.explorerName,
      activities: state.activities,
      discoveredObjects: state.discoveredObjects,
      savedObjects: state.savedObjects,
      savedMissions: state.savedMissions,
      savedSimulations: state.savedSimulations,
      completedQuestSteps: state.completedQuestSteps,
      notebookEntries: state.notebookEntries,
      settings: state.settings,
    });
    state.pushToast({ tone: "success", title: "Local data exported" });
  }

  async function importData(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error("Import files are limited to 1 MB.");
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
      const entries = validEntries(parsed.notebookEntries);
      state.importNotebookEntries(entries);
      state.pushToast({
        tone: "success",
        title: "Validated import complete",
        description: "Only supported notebook fields were imported.",
      });
    } catch (error) {
      state.pushToast({
        tone: "error",
        title: "Import rejected",
        description: error instanceof Error ? error.message : "The file is not valid JSON.",
      });
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  }

  function useDeviceLocation() {
    if (!navigator.geolocation) {
      state.pushToast({ tone: "error", title: "Geolocation is unavailable" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        setDraft((value) => ({
          ...value,
          observerLabel: "Device location",
          latitude: Number(coords.latitude.toFixed(5)),
          longitude: Number(coords.longitude.toFixed(5)),
          elevation: Number.isFinite(coords.altitude) ? Math.round(coords.altitude ?? 0) : value.elevation,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        })),
      () => state.pushToast({ tone: "error", title: "Location permission was not granted" }),
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  }

  async function clearCaches() {
    if ("caches" in window) {
      await Promise.all((await caches.keys()).map((key) => caches.delete(key)));
    }
    state.pushToast({ tone: "info", title: "Browser data caches cleared" });
    refresh();
  }

  function reset() {
    if (!window.confirm("Reset all AstraSetu local data in this browser? This cannot be undone.")) return;
    state.resetLocalData();
    setName("Astra Explorer");
    setDraft(defaultSettings);
  }

  return (
    <div className="route-shell md:pl-24">
      <PageHeader
        title="Settings & data"
        description="One deliberate save point for your observer station, accessibility, performance, and local-only explorer data. No account is required."
      >
        <CosmicButton onClick={savePreferences} variant="primary">
          <Save className="h-4 w-4" /> Save preferences
        </CosmicButton>
      </PageHeader>

      <div className="grid gap-5 xl:grid-cols-[1fr_.8fr]">
        <section className="grid gap-5">
          <HologramPanel>
            <div className="flex items-center gap-3">
              <UserRound className="h-6 w-6 text-aurora" />
              <h2 className="font-display text-2xl font-semibold">Explorer identity</h2>
            </div>
            <label className="mt-5 block">
              <span className="control-label">Local display name</span>
              <input className="mt-2 min-h-12 w-full rounded-xl border border-white/12 bg-black/20 px-4 text-white" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
            </label>
            <dl className="mt-5 grid grid-cols-3 gap-3">
              {[
                ["Streak", calculateActivityStreak(state.activities)],
                ["Discoveries", state.discoveredObjects.length],
                ["Notes", state.notebookEntries.length],
              ].map(([label, value]) => (
                <div key={label} className="border-l border-white/12 pl-3">
                  <dt className="text-xs text-slate-500">{label}</dt>
                  <dd className="mt-1 font-mono text-2xl text-white">{value}</dd>
                </div>
              ))}
            </dl>
          </HologramPanel>

          <HologramPanel>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="instrument-label">Observer station</p>
                <h2 className="mt-2 font-display text-2xl font-semibold">Earth position</h2>
              </div>
              <button className="inline-flex min-h-11 items-center gap-2 rounded-full border border-orbit/30 px-4 text-sm font-semibold text-orbit" onClick={useDeviceLocation} type="button">
                <Crosshair className="h-4 w-4" /> Use device
              </button>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Station label" value={draft.observerLabel} onChange={(value) => setDraft({ ...draft, observerLabel: value })} />
              <Field label="IANA timezone" value={draft.timeZone} onChange={(value) => setDraft({ ...draft, timeZone: value })} />
              <NumberField label="Latitude" value={draft.latitude} min={-90} max={90} onChange={(value) => setDraft({ ...draft, latitude: value })} />
              <NumberField label="Longitude" value={draft.longitude} min={-180} max={180} onChange={(value) => setDraft({ ...draft, longitude: value })} />
              <NumberField label="Elevation (metres)" value={draft.elevation} min={-500} max={9000} onChange={(value) => setDraft({ ...draft, elevation: value })} />
              <label>
                <span className="control-label">Performance mode</span>
                <select className="mt-2 min-h-12 w-full rounded-xl border border-white/12 bg-[#071022] px-4 text-white" value={draft.performanceMode} onChange={(event) => setDraft({ ...draft, performanceMode: event.target.value as AstraSettings["performanceMode"] })}>
                  <option value="auto">Automatic</option><option value="high">High fidelity</option><option value="balanced">Balanced</option><option value="reduced">Reduced</option>
                </select>
              </label>
            </div>
          </HologramPanel>

          <HologramPanel id="accessibility">
            <p className="instrument-label">Display and network</p>
            <div className="mt-4 grid gap-3">
              <Toggle checked={draft.reducedMotion} label="Reduce motion" description="Stops ambient motion while preserving state feedback." onChange={(value) => setDraft({ ...draft, reducedMotion: value })} />
              <Toggle checked={draft.highContrast} label="High contrast" description="Strengthens instrument borders and text contrast." onChange={(value) => setDraft({ ...draft, highContrast: value })} />
              <Toggle checked={draft.dataSaver} label="Data saver" description="Halves background refresh frequency and lowers visual density." onChange={(value) => setDraft({ ...draft, dataSaver: value })} />
              <Toggle checked={draft.observerRedMode} label="Persistent observer red mode" description="Keeps the Observatory field console dark-adapted." onChange={(value) => setDraft({ ...draft, observerRedMode: value })} />
            </div>
          </HologramPanel>
        </section>

        <aside className="grid content-start gap-5">
          <HologramPanel id="providers">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="instrument-label">Provider registry</p>
                <h2 className="mt-2 font-display text-2xl font-semibold">Data health</h2>
              </div>
              <button className="grid h-11 w-11 place-items-center rounded-full border border-white/12 text-orbit" onClick={refresh} type="button" aria-label="Refresh providers">
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
              </button>
            </div>
            {data ? <div className="mt-5"><ProviderRail providers={data.providers} /></div> : <p className="mt-5 text-sm text-slate-400">Connecting providers…</p>}
            <p className="mt-4 text-sm leading-6 text-slate-300">
              Astronomy is calculated locally. Weather, launches, space weather, satellite elements, and Earth imagery use independent external providers with labelled cache and fallback states.
            </p>
            <button className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-solar" onClick={() => void clearCaches()} type="button">
              <Trash2 className="h-4 w-4" /> Clear provider caches
            </button>
          </HologramPanel>

          <HologramPanel>
            <div className="flex items-center gap-3"><ShieldCheck className="h-6 w-6 text-aurora" /><h2 className="font-display text-2xl font-semibold">Local data controls</h2></div>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              Export includes your local profile, progress, notebook, and settings. Import intentionally accepts only a bounded, validated notebook.
            </p>
            <div className="mt-5 grid gap-3">
              <CosmicButton onClick={exportData} variant="ghost"><Download className="h-4 w-4" /> Export all local data</CosmicButton>
              <CosmicButton onClick={() => importRef.current?.click()} variant="ghost"><Upload className="h-4 w-4" /> Import notebook JSON</CosmicButton>
              <input ref={importRef} className="sr-only" type="file" accept="application/json,.json" onChange={(event) => void importData(event.target.files?.[0])} />
              <CosmicButton onClick={reset} variant="danger"><RotateCcw className="h-4 w-4" /> Reset local data</CosmicButton>
            </div>
          </HologramPanel>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label><span className="control-label">{label}</span><input className="mt-2 min-h-12 w-full rounded-xl border border-white/12 bg-black/20 px-4 text-white" value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return <label><span className="control-label">{label}</span><input className="mt-2 min-h-12 w-full rounded-xl border border-white/12 bg-black/20 px-4 text-white" type="number" value={value} min={min} max={max} step="any" onChange={(event) => onChange(Number(event.target.value))} /></label>;
}

function Toggle({ checked, label, description, onChange }: { checked: boolean; label: string; description: string; onChange: (value: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.035] p-4">
      <div><p className="font-semibold text-white">{label}</p><p className="mt-1 text-sm leading-5 text-slate-400">{description}</p></div>
      <button className={`relative h-8 w-14 shrink-0 rounded-full border ${checked ? "border-aurora bg-aurora/30" : "border-white/20 bg-white/10"}`} type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition ${checked ? "left-7" : "left-1"}`} /><span className="sr-only">{label}</span>
      </button>
    </div>
  );
}
