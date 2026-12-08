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
    <section className={`sp-card p-5 ${className}`}>
      {(title || subtitle || action) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div>
            {title && <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">{title}</h2>}
            {subtitle && <p className="sp-mono mt-0.5 text-[11px] text-[var(--text-muted)]">{subtitle}</p>}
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
  neutral: "bg-[var(--bg-elevated)] text-[var(--text-secondary)]",
  success: "bg-[var(--accent-soft)] text-[var(--accent-text)]",
  warning: "bg-[var(--warning-soft)] text-[var(--warning)]",
  danger: "bg-[var(--danger-soft)] text-[var(--danger)]",
  info: "bg-[var(--info-soft)] text-[var(--info)]",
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
      className={`sp-pill inline-flex items-center px-2.5 py-0.5 text-[10px] font-medium tracking-wide ${TONE_STYLES[tone]} ${className}`}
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
  stale: { dot: "bg-[var(--warning)]", label: "Stale" },
  degraded: { dot: "bg-[var(--warning)]", label: "Offline" },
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
    <span
      className={`sp-pill inline-flex items-center gap-1.5 border border-[var(--border-subtle)] bg-[var(--bg-rail)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] ${className}`}
    >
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
      className="flex flex-col items-start justify-between gap-2 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] px-4 py-3 sm:flex-row sm:items-center"
    >
      <div>
        <p className="text-xs font-medium text-[var(--text-primary)]">{title ?? DATA_STATE_TITLES[state]}</p>
        {message && <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{message}</p>}
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="sp-btn-secondary px-3 py-1.5 text-xs"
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div
        className="sp-card w-full max-w-md p-6"
        style={{ boxShadow: "var(--material-edge), var(--elevation-3)" }}
      >
        <h3 id="confirm-dialog-title" className="font-display text-base font-semibold text-[var(--text-primary)]">
          {title}
        </h3>
        {description && <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">{description}</p>}
        {children && <div className="mt-3">{children}</div>}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="sp-btn-secondary px-4 py-2 text-xs disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 text-xs font-semibold disabled:opacity-50 ${
              danger
                ? "rounded-[12px] bg-[var(--danger)] text-[#1a0b0e] hover:opacity-90"
                : "sp-btn-primary"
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
      className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs text-[var(--text-secondary)]"
      style={{ boxShadow: "var(--material-edge)" }}
    >
      <div className="flex items-center gap-2.5">
        <span className="sp-pill bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
          SIMULATION MODE
        </span>
        <span>Virtual spot balances and simulated execution only.</span>
      </div>
      <span className="sp-mono tabular-nums text-[11px] text-[var(--text-muted)]">5s quote-age check</span>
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
