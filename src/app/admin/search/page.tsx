"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Code2, ExternalLink, Loader2, Search, X } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import { adminApi, type AdminGlobalSearchOut, type AdminSearchHit } from "@/modules/admin/api";
import { ApiError } from "@/lib/api-client";

export default function AdminGlobalSearchPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [result, setResult] = useState<AdminGlobalSearchOut | null>(null);
  const [expandedHit, setExpandedHit] = useState<string | null>(null);

  const runSearch = useCallback(async (qText: string, cat: string) => {
    const trimmed = qText.trim();
    if (!trimmed) {
      setResult(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.globalSearch(trimmed, cat === "all" ? undefined : cat, 25);
      setResult(res);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Global search failed"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const initialQ = sp.get("q") || "";
    const initialCat = sp.get("category") || "all";
    if (initialCat) setCategory(initialCat);
    if (initialQ) {
      setQuery(initialQ);
      void runSearch(initialQ, initialCat);
    }
  }, [runSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query, category);
  };

  return (
    <AdminShell
      title="Search Everything"
      subtitle="Instant search across every collection, user, KYC submission, wallet, order, feed, test, and server log"
    >
      <Card>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--accent)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search values, document keys (derivation_index), key:value (chain:tron), users, tx hashes, logs, tests, .env…"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] py-2.5 pl-10 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setResult(null);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                aria-label="Clear query"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button type="submit" disabled={loading || !query.trim()} className="sp-btn-primary px-5 py-2.5 text-sm">
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching...
              </span>
            ) : (
              "Search Everything"
            )}
          </button>
        </form>

        {result && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCategory("all");
                  void runSearch(query, "all");
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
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
                  onClick={() => {
                    setCategory(g.key);
                    void runSearch(query, g.key);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    category === g.key
                      ? "bg-[var(--accent)] text-black"
                      : "bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {g.label} ({g.count})
                </button>
              ))}
            </div>
            <span className="sp-mono text-xs text-[var(--text-muted)]">
              {result.total_matches} matches in {result.took_ms} ms
            </span>
          </div>
        )}
      </Card>

      <div className="mt-6 space-y-5">
        {loading && <DataState state="loading" title="Scanning all collections, logs, and tests…" />}
        {!loading && error && (
          <DataState state="failed" title="Search failed" message={error.message} />
        )}
        {!loading && !error && !result && (
          <DataState
            state="empty"
            title="Ready to search across the entire platform"
            message="Enter any email, wallet address, tx hash, symbol, order ID, test name, or keyword above, or press Ctrl+K anywhere in Admin."
          />
        )}
        {!loading && !error && result && result.groups.length === 0 && (
          <DataState
            state="empty"
            title={`No results for "${result.query}"`}
            message="Try a shorter keyword, wallet address, user email, symbol, or test name."
          />
        )}

        {!loading &&
          result?.groups.map((group) => (
            <Card
              key={group.key}
              title={`${group.label} (${group.count})`}
              action={
                <Link href={group.href} className="text-xs font-medium text-[var(--accent-text)] hover:underline">
                  Open section &rarr;
                </Link>
              }
            >
              <div className="space-y-2.5">
                {group.items.map((hit: AdminSearchHit, idx: number) => {
                  const hitKey = `${group.key}-${hit.id}-${idx}`;
                  const isExpanded = expandedHit === hitKey;
                  return (
                    <div
                      key={hitKey}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/40 p-3"
                    >
                      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">{hit.title}</span>
                            {hit.badge && <Badge>{hit.badge}</Badge>}
                            {hit.collection && (
                              <span className="sp-mono text-[11px] text-[var(--text-muted)]">{hit.collection}</span>
                            )}
                            {hit.timestamp && (
                              <span className="sp-mono text-[11px] text-[var(--text-muted)]">{hit.timestamp}</span>
                            )}
                          </div>
                          {hit.subtitle && (
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">{hit.subtitle}</p>
                          )}
                          {hit.snippet && (
                            <p className="sp-mono mt-1 text-xs text-[var(--text-muted)]">
                              <span className="text-[var(--accent-text)]">{hit.matched_field}:</span> {hit.snippet}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedHit(isExpanded ? null : hitKey)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                          >
                            <Code2 className="h-3.5 w-3.5" />
                            {isExpanded ? "Hide JSON" : "Inspect JSON"}
                          </button>
                          <Link
                            href={hit.href}
                            className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1.5 text-xs font-medium text-[var(--accent-text)] hover:brightness-110"
                          >
                            Open
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                      {isExpanded && (
                        <pre className="sp-mono mt-3 max-h-72 overflow-auto rounded-lg border border-[var(--border-subtle)] bg-black/60 p-3 text-xs text-[var(--text-secondary)]">
                          {JSON.stringify(hit.raw, null, 2)}
                        </pre>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
      </div>
    </AdminShell>
  );
}
