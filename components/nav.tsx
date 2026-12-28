"use client";

import { ChartNoAxesColumn, Compass, Film, House, Layers, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE_NAME } from "@/lib/config";

const LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/library", label: "Library", icon: Film },
  { href: "/collections", label: "Collections", icon: Layers },
  { href: "/stats", label: "Stats", icon: ChartNoAxesColumn },
];

function useCurrent() {
  const pathname = usePathname();
  return (href: string) => ((href === "/" ? pathname === "/" : pathname.startsWith(href)) ? "page" : undefined);
}

export function Sidebar() {
  const current = useCurrent();
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line px-3 py-5 md:flex">
      <Link href="/" className="mb-6 px-3 text-xl font-extrabold tracking-tight">
        {SITE_NAME}
      </Link>
      <nav aria-label="Main" className="grid gap-1">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={current(href)}
            className="flex min-h-11 items-center gap-3 rounded-[10px] px-3 font-medium text-muted hover:text-ink aria-[current=page]:bg-raised aria-[current=page]:text-ink"
          >
            <Icon size={20} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}

export function TabBar() {
  const current = useCurrent();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      {LINKS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={current(href)}
          className="flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted aria-[current=page]:text-ink"
        >
          <Icon size={22} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
