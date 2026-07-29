"use client";

import {
  BookOpenText,
  CheckCircle2,
  ChevronRight,
  Command,
  Database,
  GraduationCap,
  Info,
  MoreHorizontal,
  Settings,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { useLivingData } from "@/hooks/use-living-data";

const items = [
  { href: "/notebook", label: "Notebook", description: "Research notes and saved plans", icon: BookOpenText },
  { href: "/quests", label: "Quests", description: "Continue learning paths", icon: GraduationCap },
  { href: "/settings", label: "Settings", description: "Observer and performance", icon: Settings },
  { href: "/about", label: "About", description: "Sources and scientific method", icon: Info },
  { href: "/settings#providers", label: "Data status", description: "Provider health and freshness", icon: Database },
];

export function MoreSheet() {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { data } = useLivingData();
  const healthy = data?.providers.filter((provider) => provider.state === "healthy").length ?? 0;
  const cached = data?.providers.filter((provider) => provider.isFallback).length ?? 0;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const trigger = triggerRef.current;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key !== "Tab") return;
      const focusable = Array.from(document.querySelectorAll<HTMLElement>("[data-more-sheet] a, [data-more-sheet] button"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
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
      <button ref={triggerRef} className="astra-more-trigger" type="button" aria-label="Open more navigation" aria-expanded={open} onClick={() => setOpen(true)}>
        <MoreHorizontal /> <span>More</span>
      </button>
      {open ? (
        <div className="astra-sheet-layer">
          <button className="astra-sheet-scrim" type="button" aria-label="Close more navigation" onClick={() => setOpen(false)} />
          <section data-more-sheet className="astra-more-sheet" role="dialog" aria-modal="true" aria-labelledby="more-title">
            <div className="astra-sheet-handle" />
            <header><h2 id="more-title">More</h2><button ref={closeRef} type="button" aria-label="Close more navigation" onClick={() => setOpen(false)}><X /></button></header>
            <div className="astra-sheet-list">
              {items.map((item, index) => {
                const Icon = item.icon;
                return <Link key={item.href} className={index === 0 ? "active" : ""} href={item.href} onClick={() => setOpen(false)}><Icon /><span><strong>{item.label}</strong><small>{item.description}</small></span><ChevronRight /></Link>;
              })}
              <button type="button" onClick={() => { setOpen(false); window.dispatchEvent(new CustomEvent("astrasetu:open-palette")); }}><Command /><span><strong>Command palette</strong><small>Search and navigate</small></span><ChevronRight /></button>
            </div>
            <div className="astra-provider-summary">
              <CheckCircle2 /><span><strong>{healthy} healthy</strong> · {cached} cached<small>Last refresh {new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</small></span>
              <Link href="/settings#providers" onClick={() => setOpen(false)}>View all sources <ChevronRight /></Link>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
