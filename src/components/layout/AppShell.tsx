"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { useWebSocket } from "@/lib/ws-client";
import { StatusPill, DisclaimerFooter } from "@/components/ui/Primitives";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/markets", label: "Markets" },
  { href: "/trading", label: "Trade" },
  { href: "/onchain", label: "On-chain" },
  { href: "/sentiment", label: "News" },
  { href: "/forecasts", label: "Forecasts" },
  { href: "/risk", label: "Risk" },
  { href: "/research", label: "Research" },
  { href: "/settings", label: "Settings" },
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
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Binance-style 64px Horizontal Top Navigation */}
      <header className="sticky top-0 z-40 h-16 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 font-bold tracking-wide">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 2L16.5 6.5L12 11L7.5 6.5L12 2Z" fill="#0ECB81" />
                <path d="M17.5 7.5L22 12L17.5 16.5L13 12L17.5 7.5Z" fill="#0ECB81" />
                <path d="M6.5 7.5L11 12L6.5 16.5L2 12L6.5 7.5Z" fill="#0ECB81" />
                <path d="M12 13L16.5 17.5L12 22L7.5 17.5L12 13Z" fill="#0ECB81" />
              </svg>
              <span className="text-sm font-bold tracking-wider text-[var(--accent-text)]">QUANTACHAIN</span>
            </Link>

            <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
              {NAV_ITEMS.map(({ href, label }) => {
                const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`relative flex h-16 items-center px-3 text-[13px] font-medium transition-colors ${
                      active
                        ? "text-[var(--accent-text)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span>{label}</span>
                    {active && (
                      <span className="absolute inset-x-3 bottom-0 h-0.5 bg-[var(--accent-primary)]" aria-hidden="true" />
                    )}
                  </Link>
                );
              })}

              {isAdmin && (
                <Link
                  href="/admin"
                  className="ml-1 inline-flex items-center gap-1 rounded bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-text)] hover:opacity-90"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Admin
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <StatusPill
                status={wsStatus}
                label={
                  wsStatus === "live"
                    ? "Stream Live"
                    : wsStatus === "connecting"
                      ? "Connecting"
                      : wsStatus === "degraded"
                        ? "Degraded"
                        : "Offline"
                }
              />
            </div>

            <Link
              href="/settings#alerts"
              className="rounded-md p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              aria-label="Alerts and notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-md p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {isAuthenticated && user ? (
              <div className="hidden items-center gap-2 sm:flex">
                <span className="max-w-[140px] truncate text-xs font-medium text-[var(--text-secondary)]">
                  {user.full_name || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void logout(false)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href="/auth/login"
                  className="rounded-md px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  Log In
                </Link>
                <Link
                  href="/auth/register"
                  className="rounded-md bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-hover)]"
                >
                  Register
                </Link>
              </div>
            )}

            <button
              type="button"
              className="rounded-md p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <aside className="fixed inset-y-0 right-0 flex w-72 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
              <span className="text-sm font-bold text-[var(--accent-text)]">QUANTACHAIN</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Mobile navigation">
              {NAV_ITEMS.map(({ href, label }) => {
                const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium ${
                      active
                        ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center gap-2 rounded-md px-3 text-sm font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-soft)]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Admin Console
                </Link>
              )}
            </nav>
            <div className="border-t border-[var(--border-subtle)] p-4">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void logout(false);
                  }}
                  className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] py-2 text-xs font-medium"
                >
                  Sign out
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/auth/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md border border-[var(--border-strong)] py-2 text-center text-xs font-medium"
                  >
                    Log In
                  </Link>
                  <Link
                    href="/auth/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md bg-[var(--accent-primary)] py-2 text-center text-xs font-semibold text-[var(--accent-on-primary)]"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Sub-header Page Context Bar */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/50">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-[var(--text-primary)] sm:text-base">{title}</h1>
            {subtitle && <p className="truncate text-[11px] text-[var(--text-muted)]">{subtitle}</p>}
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-5">
        {children}
        <DisclaimerFooter />
      </main>
    </div>
  );
}
