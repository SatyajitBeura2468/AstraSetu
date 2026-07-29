"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import {
  createNotebookEntry,
  deleteNotebookEntry,
  updateNotebookEntry,
} from "@/lib/notebook";
import type { NotebookDraft } from "@/lib/notebook";
import type { NotebookEntry } from "@/types/domain";

export type ToastTone = "success" | "error" | "info";
export type PerformanceMode = "auto" | "high" | "balanced" | "reduced";
export type ActivityKind =
  | "object-discovered"
  | "object-saved"
  | "mission-saved"
  | "simulation-saved"
  | "notebook-created"
  | "observation-logged"
  | "quest-step";

export type ToastMessage = {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
};

export type ExplorerActivity = {
  id: string;
  kind: ActivityKind;
  subject: string;
  at: string;
};

export type AstraSettings = {
  reducedMotion: boolean;
  highContrast: boolean;
  dataSaver: boolean;
  observerRedMode: boolean;
  performanceMode: PerformanceMode;
  observerLabel: string;
  latitude: number;
  longitude: number;
  elevation: number;
  timeZone: string;
};

export type AstraState = {
  hasSeenIntro: boolean;
  explorerName: string;
  activities: ExplorerActivity[];
  discoveredObjects: string[];
  savedObjects: string[];
  savedMissions: string[];
  savedSimulations: string[];
  completedQuestSteps: string[];
  notebookEntries: NotebookEntry[];
  settings: AstraSettings;
  toasts: ToastMessage[];
  dismissIntro: () => void;
  setExplorerName: (name: string) => void;
  setSettings: (patch: Partial<AstraSettings>) => void;
  markObjectDiscovered: (slug: string) => void;
  toggleSavedObject: (slug: string) => void;
  toggleSavedMission: (slug: string) => void;
  saveSimulation: (name: string) => void;
  completeQuestStep: (id: string) => void;
  logActivity: (kind: ActivityKind, subject: string) => void;
  addNotebookEntry: (draft: NotebookDraft) => NotebookEntry;
  updateNotebookEntry: (id: string, patch: Partial<NotebookDraft>) => void;
  deleteNotebookEntry: (id: string) => void;
  importNotebookEntries: (entries: NotebookEntry[]) => void;
  resetLocalData: () => void;
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
  removeToast: (id: string) => void;
};

export const defaultSettings: AstraSettings = {
  reducedMotion: false,
  highContrast: false,
  dataSaver: false,
  observerRedMode: false,
  performanceMode: "auto",
  observerLabel: "Bhawanipatna, Odisha",
  latitude: 19.9074,
  longitude: 83.166,
  elevation: 259,
  timeZone: "Asia/Kolkata",
};

const initialEntries: NotebookEntry[] = [
  {
    id: "seed-note-lunar",
    title: "First observation prompt",
    body: "Use this local-only notebook to link objects, missions, and simulations. Try saving the Moon phase from the Observatory.",
    tags: ["demo", "moon", "local"],
    linkedItem: "Moon",
    createdAt: "2026-06-25T00:00:00.000Z",
    updatedAt: "2026-06-25T00:00:00.000Z",
  },
];

function uniqueAdd(list: string[], value: string) {
  return list.includes(value) ? list : [...list, value];
}

function toggle(list: string[], value: string) {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function activity(kind: ActivityKind, subject: string): ExplorerActivity {
  return { id: makeId(), kind, subject, at: new Date().toISOString() };
}

function prependActivity(
  activities: ExplorerActivity[],
  kind: ActivityKind,
  subject: string,
) {
  return [activity(kind, subject), ...activities].slice(0, 500);
}

export function calculateActivityStreak(activities: ExplorerActivity[], now = new Date()) {
  const activeDays = new Set(
    activities.map((item) => new Date(item.at).toISOString().slice(0, 10)),
  );
  let streak = 0;
  const cursor = new Date(now);
  cursor.setHours(0, 0, 0, 0);
  if (!activeDays.has(cursor.toISOString().slice(0, 10))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDays.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export const useAstraStore = create<AstraState>()(
  persist(
    (set, get) => ({
      hasSeenIntro: false,
      explorerName: "Astra Explorer",
      activities: [],
      discoveredObjects: [],
      savedObjects: [],
      savedMissions: [],
      savedSimulations: [],
      completedQuestSteps: [],
      notebookEntries: initialEntries,
      settings: defaultSettings,
      toasts: [],
      dismissIntro: () => set({ hasSeenIntro: true }),
      setExplorerName: (name) => {
        set({ explorerName: name.trim() || "Astra Explorer" });
        get().pushToast({
          tone: "success",
          title: "Explorer profile updated",
          description: "Saved only in this browser.",
        });
      },
      setSettings: (patch) =>
        set((state) => ({ settings: { ...state.settings, ...patch } })),
      logActivity: (kind, subject) =>
        set((state) => ({
          activities: prependActivity(state.activities, kind, subject),
        })),
      markObjectDiscovered: (slug) => {
        if (get().discoveredObjects.includes(slug)) return;
        set((state) => ({
          discoveredObjects: uniqueAdd(state.discoveredObjects, slug),
          activities: prependActivity(
            state.activities,
            "object-discovered",
            slug,
          ),
          completedQuestSteps:
            slug === "moon"
              ? uniqueAdd(state.completedQuestSteps, "moon-atlas")
              : state.completedQuestSteps,
        }));
        get().pushToast({
          tone: "success",
          title: "Discovery recorded",
          description: "Progress is stored locally.",
        });
      },
      toggleSavedObject: (slug) => {
        const isSaving = !get().savedObjects.includes(slug);
        set((state) => ({
          savedObjects: toggle(state.savedObjects, slug),
          activities: isSaving
            ? prependActivity(state.activities, "object-saved", slug)
            : state.activities,
        }));
        get().pushToast({ tone: "success", title: "Object library updated" });
      },
      toggleSavedMission: (slug) => {
        const isSaving = !get().savedMissions.includes(slug);
        set((state) => ({
          savedMissions: toggle(state.savedMissions, slug),
          activities: isSaving
            ? prependActivity(state.activities, "mission-saved", slug)
            : state.activities,
        }));
        get().pushToast({ tone: "success", title: "Mission archive updated" });
      },
      saveSimulation: (name) => {
        set((state) => ({
          savedSimulations: uniqueAdd(state.savedSimulations, name),
          activities: prependActivity(
            state.activities,
            "simulation-saved",
            name,
          ),
          completedQuestSteps:
            name === "Orbit Builder"
              ? uniqueAdd(
                  uniqueAdd(state.completedQuestSteps, "orbit-builder"),
                  "save-experiment",
                )
              : state.completedQuestSteps,
        }));
        get().pushToast({
          tone: "success",
          title: "Simulation saved",
          description: `${name} is in your local experiment log.`,
        });
      },
      completeQuestStep: (id) => {
        if (get().completedQuestSteps.includes(id)) return;
        set((state) => ({
          completedQuestSteps: uniqueAdd(state.completedQuestSteps, id),
          activities: prependActivity(state.activities, "quest-step", id),
        }));
        get().pushToast({
          tone: "success",
          title: "Quest checkpoint complete",
          description: "Progress is stored locally.",
        });
      },
      addNotebookEntry: (draft) => {
        const entry = createNotebookEntry(draft);
        const linkedMoon = draft.linkedItem?.toLowerCase().includes("moon");
        set((state) => ({
          notebookEntries: [entry, ...state.notebookEntries],
          activities: prependActivity(
            state.activities,
            "notebook-created",
            entry.title,
          ),
          completedQuestSteps: linkedMoon
            ? uniqueAdd(state.completedQuestSteps, "moon-note")
            : state.completedQuestSteps,
        }));
        get().pushToast({
          tone: "success",
          title: "Notebook entry saved",
          description: "The note stays in this browser.",
        });
        return entry;
      },
      updateNotebookEntry: (id, patch) => {
        set((state) => ({
          notebookEntries: updateNotebookEntry(state.notebookEntries, id, patch),
        }));
        get().pushToast({ tone: "success", title: "Notebook entry updated" });
      },
      deleteNotebookEntry: (id) => {
        set((state) => ({
          notebookEntries: deleteNotebookEntry(state.notebookEntries, id),
        }));
        get().pushToast({ tone: "info", title: "Notebook entry deleted" });
      },
      importNotebookEntries: (entries) => {
        set({ notebookEntries: entries.slice(0, 500) });
        get().pushToast({
          tone: "success",
          title: "Notebook imported",
          description: "The validated import replaced your local notebook.",
        });
      },
      resetLocalData: () => {
        set({
          hasSeenIntro: false,
          explorerName: "Astra Explorer",
          activities: [],
          discoveredObjects: [],
          savedObjects: [],
          savedMissions: [],
          savedSimulations: [],
          completedQuestSteps: [],
          notebookEntries: initialEntries,
          settings: defaultSettings,
          toasts: [],
        });
        get().pushToast({
          tone: "info",
          title: "Local data reset",
          description: "AstraSetu returned to its first-run state.",
        });
      },
      pushToast: (toast) => {
        const id = makeId();
        set((state) => ({
          toasts: [{ ...toast, id }, ...state.toasts].slice(0, 4),
        }));
      },
      removeToast: (id) =>
        set((state) => ({
          toasts: state.toasts.filter((toast) => toast.id !== id),
        })),
    }),
    {
      name: "astrasetu-local-state",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted) => {
        const prior = (persisted ?? {}) as Partial<AstraState>;
        return {
          ...prior,
          activities: Array.isArray(prior.activities) ? prior.activities : [],
          settings: { ...defaultSettings, ...(prior.settings ?? {}) },
        } as AstraState;
      },
      partialize: (state) => ({
        hasSeenIntro: state.hasSeenIntro,
        explorerName: state.explorerName,
        activities: state.activities,
        discoveredObjects: state.discoveredObjects,
        savedObjects: state.savedObjects,
        savedMissions: state.savedMissions,
        savedSimulations: state.savedSimulations,
        completedQuestSteps: state.completedQuestSteps,
        notebookEntries: state.notebookEntries,
        settings: state.settings,
      }),
    },
  ),
);
