"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Moon, Sun, X } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { Footer } from "@/components/layout/Footer";
import { QuantaChainLogo } from "@/components/brand/QuantaChainLogo";

const NAV_ITEMS = [
  { href: "/markets", label: "markets" },
  { href: "/trading", label: "trade" },
  { href: "/onchain", label: "on-chain" },
  { href: "/sentiment", label: "news" },
  { href: "/forecasts", label: "forecasts" },
  { href: "/risk", label: "risk" },
  { href: "/research", label: "research" },
];

export function AppShell({
  title,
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

  return (
    <div className="flex min-h-screen flex-col text-[var(--text-primary)]">
      <header
        className="sticky top-0 z-40 h-[76px] border-b border-[var(--border-subtle)] backdrop-blur-md"
        style={{ background: "color-mix(in srgb, var(--bg-canvas) 88%, transparent)" }}
      >
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-4 px-4 lg:px-8">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex shrink-0 items-center whitespace-nowrap">
              <QuantaChainLogo size={30} />
            </Link>

            <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
              {NAV_ITEMS.map(({ href, label }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`whitespace-nowrap rounded-[10px] px-3 py-2 text-[14px] font-semibold transition-colors ${
                      active
                        ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                        : "text-[var(--text-muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]"
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {isAuthenticated && user ? (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href="/settings"
                  className="max-w-[160px] truncate rounded-[10px] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]"
                >
                  {user.full_name || user.email}
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="sp-pill bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] hover:opacity-90"
                  >
                    admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void logout(false)}
                  className="sp-btn-secondary px-3.5 py-2 text-xs"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href="/auth/login"
                  className="sp-btn-secondary whitespace-nowrap px-4 py-2 text-xs"
                >
                  Log In
                </Link>
                <Link
                  href="/auth/register"
                  className="sp-btn-primary whitespace-nowrap px-4 py-2 text-xs"
                >
                  Sign Up
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-text)]"
              style={{ background: "var(--gradient-surface)", boxShadow: "var(--material-edge)" }}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)] lg:hidden"
              style={{ background: "var(--gradient-surface)", boxShadow: "var(--material-edge)" }}
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <aside className="fixed inset-y-0 right-0 flex w-72 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex h-[76px] items-center justify-between border-b border-[var(--border-subtle)] px-5">
              <QuantaChainLogo size={26} />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="rounded-[10px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Mobile navigation">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-[44px] items-center rounded-[10px] px-3 text-sm font-semibold ${
                  pathname === "/" ? "bg-[var(--accent-soft)] text-[var(--accent-text)]" : "text-[var(--text-secondary)]"
                }`}
              >
                home
              </Link>
              {NAV_ITEMS.map(({ href, label }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex min-h-[44px] items-center rounded-[10px] px-3 text-sm font-semibold ${
                      active
                        ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
              <Link
                href="/settings"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center rounded-[10px] px-3 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                settings
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-[10px] px-3 text-sm font-semibold text-[var(--accent-text)] hover:bg-[var(--bg-hover)]"
                >
                  admin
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
                  className="sp-btn-secondary w-full py-2.5 text-xs"
                >
                  Sign Out
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/auth/login"
                    onClick={() => setMobileOpen(false)}
                    className="sp-btn-secondary py-2.5 text-center text-xs"
                  >
                    Log In
                  </Link>
                  <Link
                    href="/auth/register"
                    onClick={() => setMobileOpen(false)}
                    className="sp-btn-primary py-2.5 text-center text-xs"
                  >
                    Sign Up
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 lg:px-8" aria-label={title}>
        {children}
      </main>

      <Footer />
    </div>
  );
}
