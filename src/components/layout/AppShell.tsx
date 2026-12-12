"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, Moon, Settings, ShieldCheck, Sun, TrendingUp, User, X } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { Footer } from "@/components/layout/Footer";
import { QuantaChainLogo } from "@/components/brand/QuantaChainLogo";

const NAV_ITEMS = [
  { href: "/markets", label: "markets" },
  { href: "/trading", label: "trade" },
  { href: "/wallets", label: "wallet" },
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
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    if (!profileOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [profileOpen]);

  const initials = (user?.full_name || user?.email || "U")
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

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

          <div className="flex shrink-0 items-center gap-2">
            {isAuthenticated && user ? (
              <div className="hidden items-center gap-2 sm:flex">
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-[12px] border border-[var(--accent-primary)]/35 bg-[var(--accent-soft)] px-3.5 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-primary)]/20"
                  >
                    Admin
                  </Link>
                )}

                <div ref={profileRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileOpen((v) => !v)}
                    aria-haspopup="menu"
                    aria-expanded={profileOpen}
                    aria-label="Open profile menu"
                    className={`relative flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                      profileOpen
                        ? "border-[var(--accent-primary)] text-[var(--accent-text)]"
                        : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-text)]"
                    }`}
                    style={{ background: "var(--gradient-surface)", boxShadow: "var(--material-edge)" }}
                  >
                    <User className="h-4 w-4" aria-hidden="true" />
                    <span
                      className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[var(--accent-primary)] ring-2 ring-[var(--bg-canvas)]"
                      aria-hidden="true"
                    />
                  </button>

                  {profileOpen && (
                    <div
                      role="menu"
                      className="sp-card absolute right-0 top-12 z-50 w-72 p-4"
                      style={{ boxShadow: "var(--material-edge), var(--elevation-3)" }}
                    >
                      <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-3.5">
                        <span
                          className="sp-mono flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-[var(--accent-on-primary)]"
                          style={{ background: "var(--gradient-action)" }}
                        >
                          {initials || "QC"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {user.full_name || user.email.split("@")[0]}
                          </div>
                          <div className="sp-mono truncate text-[11px] text-[var(--text-muted)]">{user.email}</div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <span className="sp-pill bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                          {user.role === "admin" ? "Admin" : "Researcher"}
                        </span>
                        <span
                          className={`sp-pill px-2.5 py-0.5 text-[10px] font-semibold ${
                            user.mfa_enabled
                              ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                              : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                          }`}
                        >
                          {user.mfa_enabled ? "MFA On" : "MFA Off"}
                        </span>
                      </div>

                      <div className="mt-3 space-y-1 border-t border-[var(--border-subtle)] pt-3 text-xs">
                        <Link
                          href="/settings"
                          role="menuitem"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]"
                        >
                          <Settings className="h-4 w-4" aria-hidden="true" />
                          <span>Profile &amp; Security</span>
                        </Link>
                        <Link
                          href="/trading"
                          role="menuitem"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]"
                        >
                          <TrendingUp className="h-4 w-4" aria-hidden="true" />
                          <span>Paper Trading</span>
                        </Link>
                        {isAdmin && (
                          <Link
                            href="/admin"
                            role="menuitem"
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-soft)]"
                          >
                            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                            <span>Admin Console</span>
                          </Link>
                        )}
                      </div>

                      <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProfileOpen(false);
                            void logout(false);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-xs font-medium text-[var(--danger)] transition-colors hover:bg-[var(--danger-soft)]"
                        >
                          <LogOut className="h-4 w-4" aria-hidden="true" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void logout(false)}
                  className="sp-btn-secondary inline-flex h-10 items-center justify-center whitespace-nowrap px-3.5 text-xs"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href="/auth/login"
                  className="sp-btn-secondary inline-flex h-10 items-center justify-center whitespace-nowrap px-4 text-xs"
                >
                  Log In
                </Link>
                <Link
                  href="/auth/register"
                  className="sp-btn-primary inline-flex h-10 items-center justify-center whitespace-nowrap px-4 text-xs"
                >
                  Sign Up
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-text)]"
              style={{ background: "var(--gradient-surface)", boxShadow: "var(--material-edge)" }}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)] lg:hidden"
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
                profile &amp; settings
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
                  className="sp-btn-secondary h-10 w-full text-xs"
                >
                  Sign Out
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/auth/login"
                    onClick={() => setMobileOpen(false)}
                    className="sp-btn-secondary inline-flex h-10 items-center justify-center text-xs"
                  >
                    Log In
                  </Link>
                  <Link
                    href="/auth/register"
                    onClick={() => setMobileOpen(false)}
                    className="sp-btn-primary inline-flex h-10 items-center justify-center text-xs"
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
