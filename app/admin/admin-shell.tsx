"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { fmt } from "@/lib/time";
import {
  BarChart3,
  FilePlus2,
  KeyRound,
  ListChecks,
  LogOut,
  Menu,
  Package,
  Radio,
  Settings2,
  TvMinimal,
  UserCog,
  X,
} from "lucide-react";
import { logout } from "../login/actions";
import { useNow } from "@/lib/use-now";

type ShellUser = { display_name: string; username: string; role: "admin" | "encoder" };
type NavItem = { href: string; label: string; icon: typeof FilePlus2; adminOnly?: boolean; badge?: number };

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

export function AdminShell({
  user,
  events,
  openCount,
  children,
}: {
  user: ShellUser;
  events: { id: number; name: string }[];
  openCount: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isAdmin = user.role === "admin";
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMoreOpen(false), 0);
    return () => clearTimeout(t);
  }, [pathname]);

  const work: NavItem[] = [
    { href: "/admin", label: "Log incident", icon: FilePlus2 },
    { href: "/admin/incidents", label: "Incidents", icon: ListChecks, badge: openCount },
    { href: "/admin/resources", label: "Resources", icon: Package, adminOnly: true },
  ];
  const admin: NavItem[] = [
    { href: "/admin/event", label: "Event setup", icon: Settings2, adminOnly: true },
    { href: "/admin/users", label: "Accounts", icon: UserCog, adminOnly: true },
  ];
  const views: NavItem[] = [
    { href: "/", label: "Wall dashboard", icon: TvMinimal },
    { href: "/kpi", label: "KPI analytics", icon: BarChart3 },
  ];
  const visible = (items: NavItem[]) => items.filter((i) => !i.adminOnly || isAdmin);
  const isActive = (href: string) => (href === "/admin" || href === "/" ? pathname === href : pathname.startsWith(href));

  const navLink = (item: NavItem) => {
    const Icon = item.icon;
    const active = isActive(item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.95rem] font-semibold transition-colors ${
          active ? "bg-[#338ced]/15 text-white shadow-[inset_3px_0_0_#338ced]" : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
        }`}
      >
        <Icon size={19} aria-hidden />
        {item.label}
        {item.badge ? (
          <span className="ml-auto rounded-md bg-slate-800 px-2 py-px text-xs font-extrabold tabular-nums text-slate-100">{item.badge}</span>
        ) : item.adminOnly ? (
          <span className="ml-auto rounded border border-slate-700 px-1.5 text-[0.6rem] font-extrabold tracking-wider text-slate-500">ADMIN</span>
        ) : null}
      </Link>
    );
  };

  const section = (label: string, items: NavItem[]) =>
    items.length ? (
      <>
        <div className="px-3 pb-1.5 pt-4 text-[0.68rem] font-extrabold tracking-[0.12em] text-slate-500">{label}</div>
        {items.map(navLink)}
      </>
    ) : null;

  const userCard = (
    <div className="rounded-xl border border-slate-800 p-3">
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-800 text-sm font-extrabold">{initials(user.display_name)}</div>
        <div className="min-w-0">
          <div className="truncate text-sm font-bold">{user.display_name}</div>
          <div className={`text-[0.65rem] font-bold uppercase tracking-widest ${isAdmin ? "text-amber-400" : "text-sky-400"}`}>
            {isAdmin ? "CEDOC Admin" : "Encoder"}
          </div>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Link href="/account" className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-2 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white">
          <KeyRound size={13} aria-hidden /> Password
        </Link>
        <form action={logout} className="flex-1">
          <button type="submit" className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-rose-950/60 px-2 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-800 hover:text-white">
            <LogOut size={13} aria-hidden /> Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-white lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      {/* Side menu (computers) */}
      <aside className="sticky top-0 hidden h-screen flex-col gap-1 overflow-y-auto border-r border-slate-800/80 bg-[#0a1122] px-3.5 py-5 lg:flex">
        <Link href="/admin" className="flex items-center gap-2.5 px-2.5 pb-5 text-[1.35rem] font-black tracking-[0.16em]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#dc3c3d]" aria-hidden />
          CEDOC
        </Link>
        {visible(work).map(navLink)}
        {section("CEDOC ADMIN", visible(admin))}
        {section("VIEW", views)}
        <div className="mt-auto pt-4">{userCard}</div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-950/90 px-4 backdrop-blur lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/admin" className="flex items-center gap-2 text-lg font-black tracking-[0.14em] lg:hidden">
              <span className="h-2 w-2 rounded-full bg-[#dc3c3d]" aria-hidden />
              CEDOC
            </Link>
            <EventChip events={events} />
          </div>
          <TopClock />
        </header>
        <main className="flex-1 px-3 pb-28 pt-4 sm:px-4 lg:px-6 lg:pb-8 lg:pt-5">{children}</main>
      </div>

      {/* Bottom tabs (phones and tablets) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid h-[4.6rem] grid-cols-3 border-t border-slate-800 bg-[#0a1122] pb-2 lg:hidden" aria-label="Main">
        {[
          { href: "/admin", label: "Log", icon: FilePlus2 },
          { href: "/admin/incidents", label: "Incidents", icon: ListChecks, badge: openCount },
        ].map(({ href, label, icon: Icon, badge }) => {
          const active = isActive(href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`relative flex flex-col items-center justify-center gap-1 text-xs font-bold ${active ? "text-[#9dc8f7]" : "text-slate-500"}`}>
              <Icon size={23} aria-hidden />
              {label}
              {badge ? <span className="absolute left-[calc(50%+0.5rem)] top-2 rounded-full bg-[#338ced] px-1.5 text-[0.65rem] font-extrabold text-white tabular-nums">{badge}</span> : null}
            </Link>
          );
        })}
        <button type="button" onClick={() => setMoreOpen(true)} className="flex flex-col items-center justify-center gap-1 text-xs font-bold text-slate-500" aria-haspopup="dialog">
          <Menu size={23} aria-hidden />
          More
        </button>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-slate-950/70 lg:hidden" role="dialog" aria-modal="true" aria-label="More" onClick={() => setMoreOpen(false)}>
          <div className="w-full rounded-t-3xl border-t border-slate-700 bg-slate-900 p-4 pb-8" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-sm font-extrabold uppercase tracking-widest text-slate-400">More</span>
              <button type="button" onClick={() => setMoreOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800" aria-label="Close">
                <X size={20} />
              </button>
            </div>
            <div className="flex flex-col gap-1">
              {visible([work[2], ...admin, ...views]).map(navLink)}
            </div>
            <div className="mt-4">{userCard}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function EventChip({ events }: { events: { id: number; name: string }[] }) {
  if (events.length === 0) {
    return <span className="truncate rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-sm font-bold text-amber-300">No active event</span>;
  }
  return (
    <div className="flex min-w-0 items-center gap-2.5 text-[0.95rem] font-bold">
      <Radio size={17} className="hidden shrink-0 text-slate-400 sm:block" aria-hidden />
      <span className="truncate">{events[0].name}</span>
      <span className="shrink-0 rounded-md border border-[#0aac23]/45 bg-[#0aac23]/10 px-1.5 py-px text-[0.65rem] font-extrabold tracking-wider text-[#53c556]">ACTIVE</span>
      {events.length > 1 && <span className="shrink-0 text-xs font-semibold text-slate-400">+{events.length - 1} more</span>}
    </div>
  );
}

function TopClock() {
  const now = useNow(15_000);
  if (!now) return null;
  return <span className="hidden shrink-0 text-sm font-semibold tabular-nums text-slate-400 sm:inline">{fmt(now, "ddd, MMM D · h:mm A")}</span>;
}
