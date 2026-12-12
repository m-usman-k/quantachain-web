"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ExternalLink, Loader2, RefreshCw, Search } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import { adminApi, type LiveFeedResponse } from "@/modules/admin/api";
import { ApiError } from "@/lib/api-client";
import { formatUtcDate } from "@/lib/format";

const PLATFORMS = ["all", "rss", "newsapi", "reddit", "x", "bluesky"] as const;

export default function AdminLiveFeedsPage() {
  const [platform, setPlatform] = useState<(typeof PLATFORMS)[number]>("all");
  const [symbol, setSymbol] = useState("");
  const [q, setQ] = useState("");
  const [live, setLive] = useState(true);
  const [data, setData] = useState<LiveFeedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [runningJob, setRunningJob] = useState<string | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await adminApi.liveFeeds({
          platform,
          symbol: symbol.trim() || undefined,
          q: q.trim() || undefined,
          limit: 80,
        });
        setData(res);
      } catch (err) {
        if (!silent) setError(err instanceof ApiError ? err : new ApiError("Failed to load live feeds"));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [platform, symbol, q]
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => void load(true), 5000);
    return () => window.clearInterval(id);
  }, [live, load]);

  const triggerJob = async (name: string) => {
    setRunningJob(name);
    try {
      await adminApi.runJob(name);
      window.setTimeout(() => void load(true), 2500);
    } finally {
      setRunningJob(null);
    }
  };

  const counts = data?.platform_counts_24h ?? {};

  return (
    <AdminShell
      title="Live Ingestion Feeds"
      subtitle="Real-time stream monitor across RSS news feeds, NewsAPI, Reddit, X, and Bluesky"
    >
      <div className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-5">
          {(["rss", "newsapi", "reddit", "x", "bluesky"] as const).map((p) => (
            <Card key={p} title={p.toUpperCase()} subtitle="Items (24h)">
              <div className="tabular-nums text-2xl font-bold">{counts[p] ?? 0}</div>
            </Card>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {PLATFORMS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPlatform(p)}
                className={`rounded-[10px] px-3 py-1.5 text-xs font-semibold uppercase transition-colors ${
                  platform === p
                    ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="Symbol (BTC)"
              className="sp-input h-9 w-28 px-3 text-xs"
            />
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Filter text..."
                className="sp-input h-9 w-44 pl-8 pr-3 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => setLive((v) => !v)}
              className="sp-btn-secondary inline-flex h-9 items-center gap-2 px-3 text-xs"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  live ? "animate-pulse bg-[var(--accent-primary)]" : "bg-[var(--text-muted)]"
                }`}
              />
              {live ? "Live 5s" : "Paused"}
            </button>
            <button
              type="button"
              disabled={runningJob !== null}
              onClick={() => void triggerJob("news_fetch")}
              className="sp-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-xs"
            >
              {runningJob === "news_fetch" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Scrape News
            </button>
            <button
              type="button"
              disabled={runningJob !== null}
              onClick={() => void triggerJob("social_fetch")}
              className="sp-btn-primary inline-flex h-9 items-center gap-1.5 px-3 text-xs"
            >
              {runningJob === "social_fetch" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Scrape Social
            </button>
          </div>
        </div>

        <Card title={`Feed Stream (${data?.items.length ?? 0} items)`}>
          {loading && <DataState state="loading" title="Loading live feeds..." />}
          {!loading && error && <DataState state="failed" message={error.message} onRetry={() => void load(false)} />}
          {!loading && !error && (data?.items.length ?? 0) === 0 && (
            <DataState state="empty" title="No feed items match the current filter" />
          )}
          {!loading && !error && (data?.items.length ?? 0) > 0 && (
            <div className="divide-y divide-[var(--border-subtle)]">
              {data!.items.map((item) => (
                <div key={`${item.platform}-${item.id}`} className="flex flex-col gap-1.5 py-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          item.platform === "rss" || item.platform === "newsapi"
                            ? "info"
                            : item.platform === "reddit"
                            ? "warning"
                            : "success"
                        }
                      >
                        {item.platform.toUpperCase()}
                      </Badge>
                      <span className="font-semibold text-[var(--text-secondary)]">{item.source_name}</span>
                      {item.symbols.slice(0, 4).map((s) => (
                        <span
                          key={s}
                          className="sp-mono rounded bg-[var(--bg-rail)] px-1.5 py-0.5 text-[10px] text-[var(--accent-text)]"
                        >
                          {s}
                        </span>
                      ))}
                      {item.sentiment_label && (
                        <Badge
                          tone={
                            item.sentiment_label.toLowerCase().includes("bull") ||
                            item.sentiment_label.toLowerCase().includes("pos")
                              ? "success"
                              : item.sentiment_label.toLowerCase().includes("bear") ||
                                item.sentiment_label.toLowerCase().includes("neg")
                              ? "danger"
                              : "neutral"
                          }
                        >
                          {item.sentiment_label}
                        </Badge>
                      )}
                    </div>
                    <span className="sp-mono text-[10px] text-[var(--text-muted)]">
                      {formatUtcDate(item.published_at)}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--text-primary)]">{item.title}</div>
                      {item.summary && item.summary !== item.title && (
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--text-muted)]">{item.summary}</p>
                      )}
                    </div>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 rounded-[8px] border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--accent-text)]"
                        aria-label="Open source"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
