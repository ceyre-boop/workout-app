"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dumbbell, Flame, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "Coaches", icon: Dumbbell },
  { href: "/train", label: "Train", icon: Flame },
  { href: "/log", label: "Progress", icon: TrendingUp },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="safe-bottom sticky bottom-0 z-40 border-t border-border bg-bg/95 backdrop-blur"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-between px-2">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/"
              ? !pathname.startsWith("/log") && !pathname.startsWith("/train")
              : pathname.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 px-2 py-2 text-[11px] font-body uppercase tracking-[0.15em] transition-colors",
                  active ? "text-text" : "text-text-muted hover:text-text",
                )}
              >
                <Icon size={22} strokeWidth={active ? 2.4 : 1.8} aria-hidden className={active ? "text-primary" : undefined} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
