"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/utils/cn";

const LINKS = [
  { href: "/", label: "Daily" },
  { href: "/unlimited", label: "Unlimited" },
  { href: "/archive", label: "Archive" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/stats", label: "Stats" },
];

/** Main tab bar, styled like the lit segments of an arena scoreboard. */
export function GameNavigation() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="scoreboard mb-8 flex flex-wrap gap-1 p-1.5"
    >
      {LINKS.map(({ href, label }) => {
        const active =
          href === "/" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "font-display flex-1 rounded-md px-3 py-2 text-center text-sm whitespace-nowrap transition-colors",
              active
                ? "bg-carolina text-navy shadow-[0_0_16px_-2px_rgb(123_175_212/0.8)]"
                : "text-muted-foreground hover:text-foreground hover:bg-white/5",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
