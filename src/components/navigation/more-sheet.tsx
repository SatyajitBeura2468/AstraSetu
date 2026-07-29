"use client";

import {
  Activity,
  Command,
  Info,
  ListChecks,
  MoreHorizontal,
  NotebookPen,
  Settings,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const items = [
  { href: "/notebook", label: "Notebook", icon: NotebookPen },
  { href: "/quests", label: "Learning quests", icon: ListChecks },
  { href: "/settings", label: "Settings & data", icon: Settings },
  { href: "/about", label: "About AstraSetu", icon: Info },
];

export function MoreSheet() {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const trigger = triggerRef.current;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key !== "Tab") return;
      const focusable = Array.from(
        document.querySelectorAll<HTMLElement>("[data-more-sheet] a, [data-more-sheet] button"),
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      (previous ?? trigger)?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        className="fixed right-4 top-4 z-50 grid h-11 w-11 place-items-center rounded-full border border-white/12 bg-[#071022]/90 text-white shadow-astro backdrop-blur-xl md:hidden"
        type="button"
        aria-label="Open more navigation"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <MoreHorizontal className="h-5 w-5" />
      </button>
      {open ? (
        <div className="fixed inset-0 z-[80] md:hidden" role="presentation">
          <button
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            type="button"
            aria-label="Close more navigation"
            onClick={() => setOpen(false)}
          />
          <section
            data-more-sheet
            className="absolute inset-x-0 bottom-0 rounded-t-[1.8rem] border border-white/12 bg-[#071022] px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-4 shadow-astro"
            role="dialog"
            aria-modal="true"
            aria-labelledby="more-title"
          >
            <div className="mx-auto mb-4 h-1 w-12 rounded-full bg-white/20" />
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-aurora">
                  AstraSetu
                </p>
                <h2 id="more-title" className="mt-1 font-display text-2xl font-semibold">
                  More instruments
                </h2>
              </div>
              <button
                ref={closeRef}
                className="grid h-11 w-11 place-items-center rounded-full border border-white/12 text-slate-300"
                type="button"
                aria-label="Close more navigation"
                onClick={() => setOpen(false)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    className="flex min-h-24 flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm font-semibold text-white transition hover:border-orbit/40 hover:bg-orbit/10"
                    href={item.href}
                    onClick={() => setOpen(false)}
                  >
                    <Icon className="h-5 w-5 text-orbit" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-solar/25 bg-solar/[0.07] text-sm font-semibold text-solar"
                type="button"
                onClick={() => {
                  setOpen(false);
                  window.dispatchEvent(new CustomEvent("astrasetu:open-palette"));
                }}
              >
                <Command className="h-4 w-4" /> Search
              </button>
              <Link
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-aurora/25 bg-aurora/[0.07] text-sm font-semibold text-aurora"
                href="/settings#providers"
                onClick={() => setOpen(false)}
              >
                <Activity className="h-4 w-4" /> Data status
              </Link>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
