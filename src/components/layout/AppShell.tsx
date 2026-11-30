"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  CandlestickChart,
  LayoutDashboard,
  Link2,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Newspaper,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { useWebSocket } from "@/lib/ws-client";
import { StatusPill, DisclaimerFooter } from "@/components/ui/Primitives";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/markets", label: "Markets", Icon: CandlestickChart },
  { href: "/onchain", label: "On-chain", Icon: Link2 },
  { href: "/sentiment", label: "News", Icon: Newspaper },
  { href: "/forecasts", label: "Forecasts", Icon: BarChart3 },
  { href: "/risk", label: "Risk", Icon: ShieldAlert },
  { href: "/research", label: "Research", Icon: Bot },
  { href: "/trading", label: "Paper portfolio", Icon: Briefcase },
  { href: "/settings", label: "Settings", Icon: Settings },
];

export function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { status: wsStatus } = useWebSocket({ path: "/ws/market?symbols=BTC,ETH", enabled: true });

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-white">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>QuantaChain</span>
          </Link>
          <button
            type="button"
            className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ href, label, Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}

          {isAdmin && (
            <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[var(--accent-text)] hover:bg-[var(--accent-soft)]"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Admin Console</span>
              </Link>
            </div>
          )}
        </nav>

        <div className="border-t border-[var(--border-subtle)] p-3 text-xs">
          {isAuthenticated && user ? (
            <div className="space-y-2">
              <div className="truncate font-medium text-[var(--text-primary)]">{user.full_name || user.email}</div>
              <div className="flex items-center justify-between text-[var(--text-muted)]">
                <span className="uppercase">{user.role}</span>
                <button
                  type="button"
                  onClick={() => void logout(false)}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <Link
              href="/auth/login"
              className="flex items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-3 py-2 font-medium text-white hover:bg-[var(--accent-hover)]"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Sign in
            </Link>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-[var(--text-primary)]">{title}</h1>
              {subtitle && <p className="hidden truncate text-xs text-[var(--text-muted)] sm:block">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <StatusPill
              status={wsStatus}
              label={
                wsStatus === "live"
                  ? "Market Stream Live"
                  : wsStatus === "connecting"
                    ? "Connecting"
                    : wsStatus === "degraded"
                      ? "Stream Degraded"
                      : "Stream Disconnected"
              }
            />
            <Link
              href="/settings#alerts"
              className="rounded-lg border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              aria-label="Alerts and notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {children}
          <DisclaimerFooter />
        </main>
      </div>
    </div>
  );
}
