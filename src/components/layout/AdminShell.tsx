"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Banknote,
  Cpu,
  Database,
  FileSearch,
  FlaskConical,
  Lock,
  Radio,
  ShieldCheck,
  Table2,
  Users,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Card, DataState } from "@/components/ui/Primitives";
import { QuantaChainMark } from "@/components/brand/QuantaChainLogo";

const ADMIN_NAV = [
  { href: "/admin", label: "Health", Icon: Activity },
  { href: "/admin/sources", label: "Sources & Jobs", Icon: Database },
  { href: "/admin/feeds", label: "Live Feeds", Icon: Radio },
  { href: "/admin/dataset", label: "Dataset Explorer", Icon: Table2 },
  { href: "/admin/kyc", label: "KYC Review", Icon: ShieldCheck },
  { href: "/admin/withdrawals", label: "Withdrawals", Icon: Banknote },
  { href: "/admin/models", label: "Models & Policies", Icon: Cpu },
  { href: "/admin/users", label: "Users", Icon: Users },
  { href: "/admin/audit", label: "Audit & Logs", Icon: FileSearch },
  { href: "/admin/tests", label: "Test Runner", Icon: FlaskConical },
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
        <Card title="Administrator Access Required" subtitle="Server-enforced Role-Based Access Control">
          <div className="flex items-start gap-3 text-sm text-[var(--text-secondary)]">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--danger)]" aria-hidden="true" />
            <div>
              <p>
                This console is restricted to authenticated administrators with MFA verified. Ordinary user accounts
                cannot access administrative controls.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/" className="sp-btn-secondary px-4 py-2 text-xs">
                  Return to Dashboard
                </Link>
                <Link href="/auth/login" className="sp-btn-primary px-4 py-2 text-xs">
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
    <div className="flex min-h-screen flex-col text-[var(--text-primary)] lg:flex-row">
      <aside
        className="w-full border-b border-[var(--border-subtle)] lg:w-64 lg:border-b-0 lg:border-r"
        style={{ background: "var(--gradient-rail)" }}
      >
        <div className="flex h-[76px] items-center justify-between border-b border-[var(--border-subtle)] px-5">
          <div className="flex items-center gap-2.5 font-semibold">
            <QuantaChainMark size={26} />
            <span className="font-display text-sm">Admin Console</span>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-[10px] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]"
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
                className={`flex shrink-0 items-center gap-2.5 rounded-[12px] px-3.5 py-2.5 text-sm font-medium transition-colors ${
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

      <div className="min-w-0 flex-1 p-5 sm:p-8">
        <header className="mb-6 border-b border-[var(--border-subtle)] pb-4">
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">{title}</h1>
          {subtitle && <p className="sp-mono mt-1 text-xs text-[var(--text-muted)]">{subtitle}</p>}
        </header>
        {children}
      </div>
    </div>
  );
}
