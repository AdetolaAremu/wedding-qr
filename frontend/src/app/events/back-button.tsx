"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function BackButton() {
  const pathname = usePathname();
  const destination = backDestination(pathname);

  if (!destination) return null;

  return <Link aria-label="Go back" className="grid size-10 shrink-0 place-items-center rounded-full border border-ink/15 bg-white/60 text-xl text-ink transition hover:border-wine/30 hover:text-wine" href={destination}>←</Link>;
}

function backDestination(pathname: string): string | null {
  if (["/", "/admin", "/events", "/login"].includes(pathname) || pathname.startsWith("/admit/")) return null;
  if (pathname === "/admin/events/new" || pathname === "/events/new") return "/admin";

  const adminEvent = pathname.match(/^\/admin\/events\/(\d+)(?:\/(.+))?$/);
  if (adminEvent) return adminEvent[2] ? `/admin/events/${adminEvent[1]}` : "/admin";

  const legacyEvent = pathname.match(/^\/events\/(\d+)(?:\/(.+))?$/);
  if (legacyEvent) return legacyEvent[2] ? `/events/${legacyEvent[1]}` : "/events";

  return "/admin";
}
