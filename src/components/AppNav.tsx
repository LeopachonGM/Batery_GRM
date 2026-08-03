"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BatteryCharging, CalendarDays, MapPinned, Radio } from "lucide-react";

const LINKS = [
  {
    href: "/vivo",
    label: "Tiempo real",
    hint: "En vivo",
    icon: Radio,
  },
  {
    href: "/",
    label: "Por día",
    hint: "primer → último",
    icon: CalendarDays,
  },
  {
    href: "/carga",
    label: "En carga",
    hint: "CHARGING",
    icon: BatteryCharging,
  },
  {
    href: "/mapa",
    label: "Mapa",
    hint: "GPS",
    icon: MapPinned,
  },
] as const;

export function AppNav() {
  const pathname = usePathname();

  return (
    <nav className="inline-flex flex-wrap rounded-full border border-[var(--line)] bg-white/80 p-1 backdrop-blur-sm">
      {LINKS.map(({ href, label, hint, icon: Icon }) => {
        const active =
          href === "/"
            ? pathname === "/"
            : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              active
                ? "bg-[var(--accent)] text-white shadow-sm"
                : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
            <span
              className={`hidden sm:inline ${active ? "text-white/80" : "text-[var(--muted)]"}`}
            >
              · {hint}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
