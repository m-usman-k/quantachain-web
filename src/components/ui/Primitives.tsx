"use client";

import React from "react";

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
    <section className={`rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 ${className}`}>
      {(title || subtitle || action) && (
        <header className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
          <div>
            {title && <h2 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h2>}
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
  neutral: "bg-[var(--bg-hover)] text-[var(--text-secondary)]",
  success: "bg-[var(--accent-soft)] text-[var(--accent-text)]",
  warning: "bg-[var(--bg-hover)] text-[var(--text-secondary)]",
  danger: "bg-[var(--danger-soft)] text-[var(--danger)]",
  info: "bg-[var(--bg-hover)] text-[var(--text-secondary)]",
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
      className={`inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium ${TONE_STYLES[tone]} ${className}`}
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

const STATUS_META: Record<StatusKind, { dot: string; label: string }> = {
  live: { dot: "bg-[var(--accent-primary)]", label: "Live" },
  connecting: { dot: "bg-[var(--text-muted)] animate-pulse", label: "Connecting" },
  stale: { dot: "bg-[var(--text-muted)]", label: "Stale" },
  degraded: { dot: "bg-[var(--text-muted)]", label: "Offline" },
  disconnected: { dot: "bg-[var(--danger)]", label: "Disconnected" },
  failed: { dot: "bg-[var(--danger)]", label: "Failed" },
  not_assessed: { dot: "bg-[var(--text-muted)]", label: "Not Assessed" },
  unclassified: { dot: "bg-[var(--text-muted)]", label: "Unclassified" },
  simulated: { dot: "bg-[var(--accent-primary)]", label: "Paper" },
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
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] ${className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      <span>{label ?? meta.label}</span>
    </span>
  );
}

export type DataStateKind = "loading" | "empty" | "partial" | "stale" | "disconnected" | "failed" | "unsupported";

const DATA_STATE_TITLES: Record<DataStateKind, string> = {
  loading: "Loading…",
  empty: "No records",
  partial: "Partial data",
  stale: "Stale data",
  disconnected: "Disconnected",
  failed: "Request failed",
  unsupported: "Unsupported",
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
  return (
    <div
      role="status"
      className="flex flex-col items-start justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-3 sm:flex-row sm:items-center"
    >
      <div>
        <p className="text-xs font-medium text-[var(--text-primary)]">{title ?? DATA_STATE_TITLES[state]}</p>
        {message && <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{message}</p>}
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-md rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5">
        <h3 id="confirm-dialog-title" className="text-sm font-semibold text-[var(--text-primary)]">
          {title}
        </h3>
        {description && <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{description}</p>}
        {children && <div className="mt-3">{children}</div>}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`rounded px-4 py-2 text-xs font-semibold disabled:opacity-50 ${
              danger
                ? "bg-[var(--danger)] text-white hover:opacity-90"
                : "bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:bg-[var(--accent-hover)]"
            }`}
          >
            {loading ? "Processing…" : confirmLabel}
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
      className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs text-[var(--text-secondary)]"
    >
      <div className="flex items-center gap-2">
        <span className="rounded bg-[var(--bg-hover)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
          SIMULATION MODE
        </span>
        <span>Virtual spot balances and simulated execution only.</span>
      </div>
      <span className="tabular-nums text-[11px] text-[var(--text-muted)]">5s quote-age check</span>
    </div>
  );
}

export function DisclaimerFooter() {
  return (
    <footer className="mt-8 border-t border-[var(--border-subtle)] pt-4 text-[11px] text-[var(--text-muted)]">
      QuantaChain — Cryptocurrency Research &amp; Risk Monitoring. Market data, forecasts, and risk indicators are
      analytical outputs and not financial advice.
    </footer>
  );
}
