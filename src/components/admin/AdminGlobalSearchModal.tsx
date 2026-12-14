"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Code2, ExternalLink, Loader2, Search, X } from "lucide-react";
import { adminApi, type AdminGlobalSearchOut, type AdminSearchHit } from "@/modules/admin/api";
import { ApiError } from "@/lib/api-client";

const QUICK_PAGES = [
  { href: "/admin", title: "System Health", subtitle: "CPU, RAM, MongoDB ping, provider quotas & test email alert", badge: "PAGE" },
  { href: "/admin/search", title: "Search Everything", subtitle: "Full-page global search across all collections, logs & tests", badge: "PAGE" },
  { href: "/admin/sources", title: "Sources & Jobs", subtitle: "Background scheduler jobs, pause/resume & ingestion sources", badge: "PAGE" },
  { href: "/admin/feeds", title: "Live Feeds", subtitle: "RSS, NewsAPI, Reddit, X and Bluesky ingested stream", badge: "PAGE" },
  { href: "/admin/dataset", title: "Dataset Explorer", subtitle: "Browse, filter and export all MongoDB collections", badge: "PAGE" },
  { href: "/admin/kyc", title: "KYC Review", subtitle: "Approve or reject government ID identity verifications", badge: "PAGE" },
  { href: "/admin/withdrawals", title: "Withdrawals", subtitle: "Approve on-chain withdrawals & check hot-wallet gas", badge: "PAGE" },
  { href: "/admin/models", title: "Models & Policies", subtitle: "Toggle LSTM/ensemble predictors and parameter overrides", badge: "PAGE" },
  { href: "/admin/users", title: "Users", subtitle: "Search accounts, roles, MFA reset, revoke sessions & delete", badge: "PAGE" },
  { href: "/admin/audit", title: "Audit & Logs", subtitle: "Tamper-evident hash-chained audit logs & server logs", badge: "PAGE" },
  { href: "/admin/env", title: "Environment (.env)", subtitle: "Active .env & runtime configuration variables", badge: "PAGE" },
  { href: "/admin/tests", title: "Test Runner", subtitle: "555+ automated tests across Pytest, Vitest, Playwright, Selenium, Cypress", badge: "PAGE" },
];

export function AdminGlobalSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AdminGlobalSearchOut | null>(null);
  const [expandedHit, setExpandedHit] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResult(null);
      setError(null);
      setLoading(false);
      return;
    }

    const handle = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await adminApi.globalSearch(trimmed, category === "all" ? undefined : category, 8);
        setResult(res);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Search failed");
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => window.clearTimeout(handle);
  }, [open, query, category]);

  const matchingPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return QUICK_PAGES.slice(0, 6);
    return QUICK_PAGES.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.href.toLowerCase().includes(q)
    );
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 p-4 pt-[8vh] backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Global Admin Search"
    >
      <div
        className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-[var(--accent)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search values, document keys (derivation_index), key:value (chain:tron), users, logs, .env…"
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--accent)]" />}
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            ESC
          </button>
        </div>

        {result && result.groups.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/40 px-4 py-2">
            <button
              type="button"
              onClick={() => setCategory("all")}
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
                category === "all"
                  ? "bg-[var(--accent)] text-black"
                  : "bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              All ({result.total_matches})
            </button>
            {result.groups.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => setCategory(g.key)}
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
                  category === g.key
                    ? "bg-[var(--accent)] text-black"
                    : "bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {g.label} ({g.count})
              </button>
            ))}
          </div>
        )}

        <div className="max-h-[60vh] overflow-y-auto p-3">
          {error && (
            <div className="mb-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
              {error}
            </div>
          )}

          {matchingPages.length > 0 && (
            <div className="mb-4">
              <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Admin Pages
              </div>
              <div className="space-y-1">
                {matchingPages.map((p) => (
                  <Link
                    key={p.href}
                    href={p.href}
                    onClick={onClose}
                    className="flex items-center justify-between rounded-xl px-3 py-2 transition-colors hover:bg-[var(--bg-hover)]"
                  >
                    <div>
                      <div className="text-sm font-medium text-[var(--text-primary)]">{p.title}</div>
                      <div className="text-xs text-[var(--text-muted)]">{p.subtitle}</div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[var(--text-muted)]" />
                  </Link>
                ))}
              </div>
            </div>
          )}

          {query.trim() && result && result.groups.length === 0 && !loading && (
            <div className="py-8 text-center text-sm text-[var(--text-muted)]">
              No records matched &ldquo;{query}&rdquo; across collections, logs, or tests.
            </div>
          )}

          {result?.groups.map((group) => (
            <div key={group.key} className="mb-4 last:mb-0">
              <div className="flex items-center justify-between px-2 pb-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                  {group.label} ({group.count})
                </span>
                <Link
                  href={group.href}
                  onClick={onClose}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-text)]"
                >
                  Open section &rarr;
                </Link>
              </div>
              <div className="space-y-1.5">
                {group.items.map((hit: AdminSearchHit, idx: number) => {
                  const hitKey = `${group.key}-${hit.id}-${idx}`;
                  const isExpanded = expandedHit === hitKey;
                  return (
                    <div
                      key={hitKey}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/50 p-2.5 transition-colors hover:border-[var(--accent)]/40"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                              {hit.title}
                            </span>
                            {hit.badge && (
                              <span className="rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                                {hit.badge}
                              </span>
                            )}
                            {hit.collection && (
                              <span className="sp-mono text-[10px] text-[var(--text-muted)]">
                                {hit.collection}
                              </span>
                            )}
                          </div>
                          {hit.subtitle && (
                            <div className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                              {hit.subtitle}
                            </div>
                          )}
                          {hit.snippet && (
                            <div className="sp-mono mt-1 truncate text-[11px] text-[var(--text-muted)]">
                              <span className="text-[var(--accent-text)]">{hit.matched_field}:</span> {hit.snippet}
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setExpandedHit(isExpanded ? null : hitKey)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                          >
                            <Code2 className="h-3 w-3" />
                            {isExpanded ? "Hide" : "JSON"}
                          </button>
                          <Link
                            href={hit.href}
                            onClick={onClose}
                            className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent-text)] hover:brightness-110"
                          >
                            Open
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                      {isExpanded && (
                        <pre className="sp-mono mt-2 max-h-48 overflow-auto rounded-lg border border-[var(--border-subtle)] bg-black/50 p-2.5 text-[11px] text-[var(--text-secondary)]">
                          {JSON.stringify(hit.raw, null, 2)}
                        </pre>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-base)]/50 px-4 py-2.5 text-xs text-[var(--text-muted)]">
          <div>
            {result
              ? `${result.total_matches} matches in ${result.took_ms} ms`
              : "Type anything to search across all 47 collections, tests, and logs"}
          </div>
          <Link
            href={query.trim() ? `/admin/search?q=${encodeURIComponent(query.trim())}` : "/admin/search"}
            onClick={onClose}
            className="inline-flex items-center gap-1 font-medium text-[var(--accent-text)] hover:underline"
          >
            Open Full Search Page
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
