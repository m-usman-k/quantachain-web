"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  RefreshCw,
  ShieldAlert,
  WifiOff,
  XCircle,
} from "lucide-react";

export function Card({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 ${className}`}
    >
      {(title || subtitle || action) && (
        <header className="mb-3.5 flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
          <div>
            {title && <h2 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const TONE_STYLES: Record<Tone, string> = {
  neutral: "border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]",
  success: "border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]",
  warning: "border-[var(--warning)]/40 bg-[var(--warning-soft)] text-[var(--warning)]",
  danger: "border-[var(--danger)]/40 bg-[var(--danger-soft)] text-[var(--danger)]",
  info: "border-[var(--info)]/40 bg-[var(--info-soft)] text-[var(--info)]",
};

export function Badge({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${TONE_STYLES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export type StatusKind =
  | "live"
  | "connecting"
  | "stale"
  | "degraded"
  | "disconnected"
  | "failed"
  | "not_assessed"
  | "unclassified"
  | "simulated";

const STATUS_META: Record<StatusKind, { tone: Tone; label: string; Icon: React.ComponentType<{ className?: string }> }> = {
  live: { tone: "success", label: "Live", Icon: CheckCircle2 },
  connecting: { tone: "info", label: "Connecting", Icon: Loader2 },
  stale: { tone: "warning", label: "Stale", Icon: Clock },
  degraded: { tone: "warning", label: "Degraded", Icon: AlertTriangle },
  disconnected: { tone: "danger", label: "Disconnected", Icon: WifiOff },
  failed: { tone: "danger", label: "Failed", Icon: XCircle },
  not_assessed: { tone: "neutral", label: "Not Assessed", Icon: Info },
  unclassified: { tone: "neutral", label: "Unclassified", Icon: Info },
  simulated: { tone: "info", label: "Simulated", Icon: ShieldAlert },
};

export function StatusPill({
  status,
  label,
  className = "",
}: {
  status: StatusKind;
  label?: string;
  className?: string;
}) {
  const meta = STATUS_META[status];
  const Icon = meta.Icon;
  return (
    <Badge tone={meta.tone} className={className}>
      <Icon className={`h-3.5 w-3.5 ${status === "connecting" ? "animate-spin" : ""}`} aria-hidden="true" />
      <span>{label ?? meta.label}</span>
    </Badge>
  );
}

export type DataStateKind = "loading" | "empty" | "partial" | "stale" | "disconnected" | "failed" | "unsupported";

const DATA_STATE_CONFIG: Record<
  DataStateKind,
  { title: string; tone: Tone; Icon: React.ComponentType<{ className?: string }> }
> = {
  loading: { title: "Loading records…", tone: "info", Icon: Loader2 },
  empty: { title: "No records available", tone: "neutral", Icon: Info },
  partial: { title: "Partial coverage", tone: "warning", Icon: AlertTriangle },
  stale: { title: "Data is stale", tone: "warning", Icon: Clock },
  disconnected: { title: "Backend disconnected", tone: "danger", Icon: WifiOff },
  failed: { title: "Request failed", tone: "danger", Icon: XCircle },
  unsupported: { title: "Unsupported in this release", tone: "neutral", Icon: Info },
};

export function DataState({
  state,
  title,
  message,
  onRetry,
}: {
  state: DataStateKind;
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  const cfg = DATA_STATE_CONFIG[state];
  const Icon = cfg.Icon;

  return (
    <div
      role="status"
      className="flex flex-col items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <Icon
          className={`mt-0.5 h-5 w-5 shrink-0 ${state === "loading" ? "animate-spin text-[var(--info)]" : ""} ${
            cfg.tone === "danger"
              ? "text-[var(--danger)]"
              : cfg.tone === "warning"
                ? "text-[var(--warning)]"
                : "text-[var(--text-muted)]"
          }`}
          aria-hidden="true"
        />
        <div>
          <p className="text-sm font-medium text-[var(--text-primary)]">{title ?? cfg.title}</p>
          {message && <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{message}</p>}
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  React.useEffect(() => {
    if (!open || loading) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-xl">
        <h3 id="confirm-dialog-title" className="text-base font-semibold text-[var(--text-primary)]">
          {title}
        </h3>
        {description && <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{description}</p>}
        {children && <div className="mt-3">{children}</div>}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold disabled:opacity-50 ${
              danger
                ? "bg-[var(--danger)] text-white hover:opacity-90"
                : "bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:bg-[var(--accent-hover)]"
            }`}
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function SimulationBanner() {
  return (
    <div
      role="note"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--info)]/40 bg-[var(--info-soft)] px-4 py-2.5 text-xs text-[var(--text-primary)]"
    >
      <div className="flex items-center gap-2">
        <StatusPill status="simulated" label="SIMULATION MODE" />
        <span>
          Virtual funds and simulated spot execution only. No real exchange orders, custody, or live capital are used.
        </span>
      </div>
      <span className="font-mono text-[11px] text-[var(--text-secondary)]">5s quote-age policy enforced</span>
    </div>
  );
}

export function DisclaimerFooter() {
  return (
    <footer className="mt-8 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-muted)]">
      QuantaChain presents timestamped market observations, locally analyzed news sentiment, volatility forecasts, and
      rule-based risk evidence with explicit coverage limits. Analytical outputs are not investment advice or a
      guarantee of profit or safety.
    </footer>
  );
}
