"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/utils/cn";

export function GameNavigation() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="mb-8 flex flex-wrap gap-2 border-b pb-3">
      {[
        { href: "/", label: "Daily" },
        { href: "/unlimited", label: "Unlimited" },
        { href: "/archive", label: "Archive" },
        { href: "/leaderboard", label: "Leaderboard" },
        { href: "/stats", label: "Stats" },
      ].map(({ href, label }) => {
        const active =
          href === "/" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "hover:bg-accent rounded-md px-3 py-2 text-sm font-medium",
              active && "bg-accent text-accent-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}