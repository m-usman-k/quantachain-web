"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Cpu,
  Database,
  FileSearch,
  Lock,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Card, DataState } from "@/components/ui/Primitives";

const ADMIN_NAV = [
  { href: "/admin", label: "Health", Icon: Activity },
  { href: "/admin/sources", label: "Sources & Jobs", Icon: Database },
  { href: "/admin/models", label: "Models & Policies", Icon: Cpu },
  { href: "/admin/users", label: "Users", Icon: Users },
  { href: "/admin/audit", label: "Audit & Logs", Icon: FileSearch },
];

export function AdminShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, loading, isAdmin } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <DataState state="loading" title="Verifying administrator session…" />
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="mx-auto flex min-h-screen max-w-xl items-center justify-center p-6">
        <Card title="Administrator Access Required" subtitle="BR-01: Server-enforced Role-Based Access Control">
          <div className="flex items-start gap-3 text-sm text-[var(--text-secondary)]">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--danger)]" aria-hidden="true" />
            <div>
              <p>
                This console is restricted to authenticated administrators with MFA verified. Ordinary user accounts
                cannot access administrative controls.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href="/"
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  Return to Dashboard
                </Link>
                <Link
                  href="/auth/login"
                  className="rounded-md bg-[var(--accent-primary)] px-3 py-2 text-xs font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-hover)]"
                >
                  Sign in as Admin
                </Link>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:flex-row">
      <aside className="w-full border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-4">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
            <span>Admin Console</span>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            App
          </Link>
        </div>

        <nav className="flex gap-1 overflow-x-auto p-3 lg:flex-col" aria-label="Administrator navigation">
          {ADMIN_NAV.map(({ href, label, Icon }) => {
            const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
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
        </nav>
      </aside>

      <div className="min-w-0 flex-1 p-4 sm:p-6">
        <header className="mb-6 border-b border-[var(--border-subtle)] pb-4">
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">{title}</h1>
          {subtitle && <p className="mt-1 text-xs text-[var(--text-muted)]">{subtitle}</p>}
        </header>
        {children}
      </div>
    </div>
  );
}
