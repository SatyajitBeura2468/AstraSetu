"use client";

import {
  BarChart3,
  BookOpenText,
  Box,
  ChevronLeft,
  Command,
  Compass,
  FlaskConical,
  Home,
  ListChecks,
  MoonStar,
  NotebookPen,
  Orbit,
  Rocket,
  Satellite,
  Settings,
  Sparkles,
  Telescope,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const commandItems = [
  { href: "/command", label: "Command", icon: Home },
  { href: "/observatory", label: "Observatory", icon: Telescope },
  { href: "/lab", label: "Simulations", icon: Box },
  { href: "/missions", label: "Missions", icon: Rocket },
  { href: "/atlas", label: "Explorer", icon: Compass },
  { href: "/quests", label: "Discoveries", icon: Sparkles },
  { href: "/lab", label: "Data Lab", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

const observatoryItems = [
  { href: "/observatory", label: "Plan", icon: CalendarIcon },
  { href: "/observatory?mode=observe", label: "Observe", icon: Telescope },
  { href: "/observatory#sky", label: "Sky Map", icon: MoonStar },
  { href: "/observatory#events", label: "Event Radar", icon: Sparkles },
  { href: "/observatory#orbit", label: "Orbital Watch", icon: Orbit },
  { href: "/missions", label: "Missions", icon: Satellite },
  { href: "/notebook", label: "My Plans", icon: BookOpenText },
  { href: "/notebook", label: "Notebook", icon: NotebookPen },
];

function CalendarIcon(props: React.ComponentProps<typeof Telescope>) {
  return <ListChecks {...props} />;
}

export function CommandRail() {
  const pathname = usePathname();
  const isObservatory = pathname === "/observatory";
  const items = isObservatory ? observatoryItems : commandItems;

  return (
    <nav className={cn("astra-rail", isObservatory && "astra-rail--observatory")} aria-label="Primary">
      <Link className="astra-rail-brand" href="/">
        <span>Now in</span><strong>AstraSetu</strong><small>{isObservatory ? "OBSERVATORY" : "COMMAND DECK"}</small>
      </Link>
      {isObservatory ? <p className="astra-rail-section">OBSERVATORY</p> : null}
      <div className="astra-rail-links">
        {items.map((item, index) => {
          const active = pathname === item.href || (isObservatory && index === 0);
          const Icon = item.icon;
          return (
            <Link key={`${item.href}-${item.label}`} className={cn(active && "active")} href={item.href} aria-current={active ? "page" : undefined}>
              <Icon aria-hidden /><span>{item.label}</span>
            </Link>
          );
        })}
      </div>
      {isObservatory ? <p className="astra-local-note"><strong>LOCAL ONLY</strong>All data on this device</p> : null}
      <button className="astra-rail-collapse" type="button" aria-label="Collapse navigation"><ChevronLeft /></button>
    </nav>
  );
}

export function MobileNavigation() {
  const pathname = usePathname();
  const items = [
    { href: "/command", label: "Command", icon: Command },
    { href: "/atlas", label: "Atlas", icon: Orbit },
    { href: "/missions", label: "Missions", icon: Rocket },
    { href: "/observatory", label: "Sky", icon: Telescope },
    { href: "/lab", label: "Lab", icon: FlaskConical },
  ];
  return (
    <nav className="astra-mobile-nav" aria-label="Primary mobile">
      {items.map((item) => {
        const active = pathname === item.href;
        const Icon = item.icon;
        return <Link key={item.href} className={active ? "active" : ""} href={item.href} aria-current={active ? "page" : undefined}><Icon /><span>{item.label}</span></Link>;
      })}
    </nav>
  );
}
