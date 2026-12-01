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

/** Main tab bar: a white outlined pill row, the active tab filled Carolina. */
export function GameNavigation() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="border-ink mb-8 flex flex-wrap gap-1 rounded-full border-2 bg-white p-1 shadow-[3px_3px_0_var(--ink)]"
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
              "font-display flex-1 rounded-full border-2 px-3 py-1.5 text-center text-sm font-semibold whitespace-nowrap transition-colors",
              active
                ? "bg-carolina border-ink text-ink"
                : "text-muted-foreground hover:text-ink hover:bg-secondary border-transparent",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
