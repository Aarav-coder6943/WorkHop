"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { LogoMark, Wordmark } from "@/components/Logo";
import {
  BellIcon,
  BookmarkIcon,
  BuildingIcon,
  ChartIcon,
  ChatIcon,
  DocIcon,
  MapIcon,
  PlusIcon,
  UserIcon,
} from "@/components/icons";
import { useToast } from "@/components/Toaster";
import { initials } from "@/lib/format";
import { cn } from "@/lib/cn";
import { timeAgo } from "@/lib/format";

export type NavKey =
  | "map"
  | "applications"
  | "vacancies"
  | "saved"
  | "career"
  | "messages"
  | "profile"
  | "employer-profile";

interface NavItem {
  key: NavKey;
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const CANDIDATE_NAV: NavItem[] = [
  { key: "map", href: "/map", label: "Map", icon: MapIcon },
  { key: "applications", href: "/applications", label: "Applications", icon: DocIcon },
  { key: "saved", href: "/saved", label: "Saved", icon: BookmarkIcon },
  { key: "career", href: "/career", label: "Career", icon: ChartIcon },
  { key: "messages", href: "/messages", label: "Messages", icon: ChatIcon },
  { key: "profile", href: "/profile", label: "Profile", icon: UserIcon },
];

const EMPLOYER_NAV: NavItem[] = [
  { key: "map", href: "/map", label: "Map", icon: MapIcon },
  { key: "vacancies", href: "/employer", label: "Vacancies", icon: BuildingIcon },
  { key: "messages", href: "/messages", label: "Messages", icon: ChatIcon },
  { key: "employer-profile", href: "/employer/profile", label: "Profile", icon: UserIcon },
];

interface AppShellProps {
  active: NavKey;
  user: { role: "candidate" | "employer"; name: string; email: string };
  children: React.ReactNode;
  /** Map page: no padding, content fills the shell. */
  fullBleed?: boolean;
  title?: string;
}

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  link: string;
  readAt: string | null;
  createdAt: string;
}

export function AppShell({
  active,
  user,
  children,
  fullBleed = false,
  title,
}: AppShellProps) {
  const nav = user.role === "candidate" ? CANDIDATE_NAV : EMPLOYER_NAV;
  const mobileNav = nav.filter((item) =>
    user.role === "candidate"
      ? ["map", "applications", "saved", "messages", "profile"].includes(item.key)
      : ["map", "vacancies", "messages", "employer-profile"].includes(item.key),
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-canvas text-ink">
      {/* Desktop rail */}
      <aside className="hidden w-[76px] shrink-0 flex-col items-center border-r border-line bg-surface/80 py-4 lg:flex">
        <Link href="/map" aria-label="WorkHop home" className="mb-5">
          <LogoMark size={36} />
        </Link>
        <nav className="flex flex-1 flex-col items-center gap-1.5">
          {nav.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active === item.key ? "page" : undefined}
              className={cn(
                "group flex w-[62px] flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10.5px] font-semibold transition",
                active === item.key
                  ? "bg-primary-soft text-primary-strong"
                  : "text-ink-soft hover:bg-surface-muted hover:text-ink",
              )}
            >
              <item.icon size={19} />
              {item.label}
            </Link>
          ))}
        </nav>
        <span
          className={cn(
            "rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-wider",
            user.role === "candidate" ? "bg-primary-soft text-primary-strong" : "bg-accent-soft text-accent",
          )}
        >
          {user.role === "candidate" ? "You" : "Hiring"}
        </span>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="z-40 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface/85 px-3 backdrop-blur-md sm:px-5">
          <Link href="/map" className="lg:hidden">
            <LogoMark size={30} />
          </Link>
          <span className="hidden lg:inline">
            <Wordmark size="sm" />
          </span>
          <span className="mx-1 hidden h-6 w-px bg-line sm:block" />
          <h1 className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-soft">
            {title ?? (active === "map" ? "Explore opportunities" : "")}
          </h1>

          {user.role === "employer" ? (
            <Link href="/employer/new" className="btn btn-primary btn-sm hidden sm:inline-flex">
              <PlusIcon size={15} /> Post a job
            </Link>
          ) : null}

          <NotificationsButton />

          <AccountMenu user={user} />
        </header>

        {/* Content */}
        <main
          className={cn(
            "relative min-h-0 flex-1",
            !fullBleed && "thin-scroll overflow-y-auto",
          )}
        >
          {children}
        </main>

        {/* Mobile bottom nav */}
        <nav className="z-40 flex h-16 shrink-0 items-stretch border-t border-line bg-surface/95 backdrop-blur-md lg:hidden">
          {mobileNav.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active === item.key ? "page" : undefined}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition",
                active === item.key ? "text-primary-strong" : "text-ink-soft",
              )}
            >
              <span
                className={cn(
                  "grid h-7 w-12 place-items-center rounded-full transition",
                  active === item.key && "bg-primary-soft",
                )}
              >
                <item.icon size={18} />
              </span>
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}

function NotificationsButton() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [unread, setUnread] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);

  // Fetched inside the effect so the 45s poller always holds a fresh closure.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch("/api/notifications");
        if (!response.ok || cancelled) return;
        const data = (await response.json()) as {
          notifications: NotificationItem[];
          unread: number;
        };
        if (cancelled) return;
        setItems(data.notifications);
        setUnread(data.unread);
      } catch {
        /* network failure keeps the previous state */
      }
    };

    void load();
    const timer = window.setInterval(load, 45_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const markAll = async () => {
    const response = await fetch("/api/notifications", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    if (response.ok) {
      const data = (await response.json()) as {
        notifications: NotificationItem[];
        unread: number;
      };
      setItems(data.notifications);
      setUnread(data.unread);
    }
  };

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
        className="relative grid size-9 place-items-center rounded-xl border border-line bg-surface text-ink-soft transition hover:text-ink"
      >
        <BellIcon size={17} />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[9px] font-bold leading-4 text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="panel absolute right-0 top-11 z-50 w-[min(21rem,calc(100vw-1.5rem))] overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="text-sm font-semibold">Notifications</span>
            {unread > 0 ? (
              <button
                type="button"
                onClick={markAll}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Mark all read
              </button>
            ) : null}
          </div>
          <div className="thin-scroll max-h-80 overflow-y-auto">
            {!items ? (
              <p className="px-4 py-6 text-sm text-ink-soft">Loading…</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-6 text-sm text-ink-soft">
                No notifications yet. Application updates and messages appear here.
              </p>
            ) : (
              items.map((item) => (
                <Link
                  key={item.id}
                  href={item.link}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "block border-b border-line/60 px-4 py-3 transition last:border-0 hover:bg-surface-muted",
                    !item.readAt && "bg-[#faf6ec]",
                  )}
                >
                  <span className="flex items-start gap-2">
                    {!item.readAt ? (
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" />
                    ) : null}
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{item.title}</span>
                      <span className="block text-xs text-ink-soft">{item.body}</span>
                      <span className="mt-0.5 block text-[11px] text-ink-faint">
                        {timeAgo(item.createdAt)}
                      </span>
                    </span>
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AccountMenu({ user }: { user: { role: string; name: string; email: string } }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { push } = useToast();
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const signOut = async () => {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    push("Signed out", "info");
    router.replace("/login");
  };

  const profileHref = user.role === "employer" ? "/employer/profile" : "/profile";

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Account menu"
        className="flex items-center gap-2 rounded-xl border border-line bg-surface py-1 pl-1 pr-2 transition hover:border-line-strong"
      >
        <span className="grid size-7 place-items-center rounded-lg bg-primary text-[11px] font-bold text-[#fbfaf5]">
          {initials(user.name || user.email)}
        </span>
        <span className="hidden text-xs font-semibold sm:block">
          {user.name || user.email}
        </span>
      </button>

      {open ? (
        <div className="panel absolute right-0 top-11 z-50 w-56 overflow-hidden p-1.5">
          <div className="border-b border-line px-3 py-2.5">
            <p className="truncate text-sm font-semibold">{user.name || "Account"}</p>
            <p className="truncate text-xs text-ink-soft">{user.email}</p>
          </div>
          <Link
            href={profileHref}
            onClick={() => setOpen(false)}
            className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-surface-muted"
          >
            <UserIcon size={16} /> Profile
          </Link>
          <Link
            href="/messages"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-surface-muted"
          >
            <ChatIcon size={16} /> Messages
          </Link>
          <button
            type="button"
            disabled={signingOut}
            onClick={signOut}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-danger hover:bg-danger-soft"
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
