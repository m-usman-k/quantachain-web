"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import { marketApi, type NewsOut, type SocialOut } from "@/modules/market/api";
import {
  sentimentApi,
  type CorrelationOut,
  type GeoEventOut,
  type GeoHeatmapOut,
  type SentimentOverviewOut,
  type SentimentSnapshotOut,
  type TextAnalyzeOut,
} from "@/modules/sentiment/api";
import { ApiError } from "@/lib/api-client";
import { formatUtcDate } from "@/lib/format";

export default function SentimentPage() {
  const [symbol, setSymbol] = useState("BTC");
  const [sourceFilter, setSourceFilter] = useState("");
  const [overview, setOverview] = useState<SentimentOverviewOut | null>(null);
  const [history, setHistory] = useState<SentimentSnapshotOut[]>([]);
  const [heatmap, setHeatmap] = useState<GeoHeatmapOut | null>(null);
  const [events, setEvents] = useState<GeoEventOut[]>([]);
  const [correlation, setCorrelation] = useState<CorrelationOut | null>(null);
  const [news, setNews] = useState<NewsOut[]>([]);
  const [social, setSocial] = useState<SocialOut[]>([]);
  const [textInput, setTextInput] = useState("");
  const [textResult, setTextResult] = useState<TextAnalyzeOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, hist, map, evtPage, corr, newsPage, socialPage] = await Promise.all([
        sentimentApi.overview(),
        sentimentApi.history(symbol, 48).catch(() => []),
        sentimentApi.heatmap().catch(() => null),
        sentimentApi.events(10, 0).catch(() => ({ items: [], total: 0, limit: 10, offset: 0 })),
        sentimentApi.correlation(symbol).catch(() => null),
        marketApi.news({ symbol, limit: 15, offset: 0 }).catch(() => ({ items: [], total: 0, limit: 15, offset: 0 })),
        marketApi.social({ symbol, limit: 10, offset: 0 }).catch(() => ({ items: [], total: 0, limit: 10, offset: 0 })),
      ]);
      setOverview(ov);
      setHistory(Array.isArray(hist) ? hist : []);
      setHeatmap(map);
      setEvents(evtPage.items);
      setCorrelation(corr);
      setNews(newsPage.items);
      setSocial(socialPage.items);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Failed to load sentiment data"));
    } finally {
      setLoading(false);
    }
  }, [symbol]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    try {
      const res = await sentimentApi.analyzeText(textInput.trim(), symbol);
      setTextResult(res);
    } catch {
      setTextResult(null);
    }
  };

  const filteredNews = news.filter(
    (n) =>
      !sourceFilter.trim() ||
      n.source_name.toLowerCase().includes(sourceFilter.toLowerCase()) ||
      n.title.toLowerCase().includes(sourceFilter.toLowerCase())
  );

  return (
    <AppShell
      title="News & Sentiment Analysis"
      subtitle="UI-04: Local classifier scores, geopolitical events, social signals, and publication vs availability times"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {(["BTC", "ETH"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSymbol(s)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  symbol === s
                    ? "bg-[var(--accent-primary)] text-white"
                    : "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            FR4.4: Observed time-series association — not proven causal price effect
          </span>
        </div>

        {loading && <DataState state="loading" title="Loading sentiment snapshots…" />}

        {!loading && error && (
          <DataState
            state={error.isOffline ? "disconnected" : "failed"}
            message={error.message}
            onRetry={() => void load()}
          />
        )}

        {!loading && !error && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Card title="Market Vibe Index" subtitle="0 (Extreme Fear) – 100 (Extreme Greed)">
                {!overview ? (
                  <DataState state="empty" title="No News / Snapshot unavailable" />
                ) : (
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="tabular-nums text-3xl font-bold">{overview.vibe_index}</span>
                      <Badge tone="info">{overview.label}</Badge>
                    </div>
                    <p className="mt-2 text-xs text-[var(--text-muted)]">
                      Sample size: {overview.sample_size} · Updated {formatUtcDate(overview.updated_at)}
                    </p>
                  </div>
                )}
              </Card>

              <Card title="Asset Sentiment Leaders" subtitle="Top bullish & bearish assets">
                {!overview ? (
                  <DataState state="empty" title="No breakdown available" />
                ) : (
                  <div className="space-y-2 text-xs">
                    <div>
                      <span className="text-[var(--text-muted)]">Top Bullish: </span>
                      <strong className="text-[var(--accent-text)]">
                        {overview.top_bullish.length > 0 ? overview.top_bullish.join(", ") : "—"}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)]">Top Bearish: </span>
                      <strong className="text-[var(--danger)]">
                        {overview.top_bearish.length > 0 ? overview.top_bearish.join(", ") : "—"}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)]">Fear &amp; Greed: </span>
                      <strong>
                        {overview.fear_greed_index ?? "—"} ({overview.fear_greed_label ?? "—"})
                      </strong>
                    </div>
                  </div>
                )}
              </Card>

              <Card title={`Sentiment / Price Correlation (${symbol})`} subtitle="Pearson r (observed association)">
                {!correlation ? (
                  <DataState state="empty" title="Insufficient paired history" />
                ) : (
                  <div>
                    <div className="tabular-nums text-3xl font-bold">{correlation.correlation.toFixed(3)}</div>
                    <p className="mt-2 text-xs text-[var(--text-muted)]">
                      {correlation.interpretation} · Window: {correlation.window_days}d · Samples:{" "}
                      {correlation.sample_count}
                    </p>
                  </div>
                )}
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card title="Sentiment History" subtitle={`${symbol} index trajectory`}>
                {history.length === 0 ? (
                  <DataState state="empty" title="No sentiment history available" />
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={history}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                        <XAxis
                          dataKey="ts"
                          tickFormatter={(v) => String(v).slice(11, 16)}
                          stroke="var(--text-muted)"
                          fontSize={11}
                        />
                        <YAxis domain={[0, 100]} stroke="var(--text-muted)" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "var(--bg-elevated)",
                            borderColor: "var(--border-strong)",
                            fontSize: "12px",
                          }}
                        />
                        <Line type="monotone" dataKey="index" stroke="#10b981" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card title="Geopolitical & Sector Heatmap" subtitle="Sector sentiment across geopolitical events">
                {!heatmap || heatmap.sectors.length === 0 ? (
                  <DataState state="empty" title="No geopolitical cells recorded" />
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {heatmap.sectors.slice(0, 9).map((cell) => (
                      <div
                        key={cell.sector}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs"
                      >
                        <div className="font-semibold">{cell.sector}</div>
                        <div className="text-[var(--text-muted)]">{cell.status}</div>
                        <div className="mt-1 flex items-center justify-between tabular-nums">
                          <span
                            className={cell.average_sentiment >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}
                          >
                            {cell.average_sentiment.toFixed(2)}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)]">{cell.event_count} evt.</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            <Card title="On-Demand Text Classifier" subtitle="Evaluate asset-specific headline or paragraph">
              <form onSubmit={handleAnalyze} className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={`Paste a ${symbol} news headline or paragraph…`}
                  className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
                >
                  Classify Text
                </button>
              </form>
              {textResult && (
                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-[var(--bg-elevated)] p-3 text-xs">
                  <Badge tone={textResult.sentiment_score >= 0 ? "success" : "danger"}>
                    {textResult.sentiment_label}
                  </Badge>
                  <span>Score: {textResult.sentiment_score.toFixed(3)}</span>
                  <span>Confidence: {(textResult.confidence * 100).toFixed(1)}%</span>
                  <span className="text-[var(--text-muted)]">Model: {textResult.model}</span>
                </div>
              )}
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card
                title="Geopolitical & Regulatory Events"
                subtitle="FR4.4: Event categories with observed market associations"
              >
                {events.length === 0 ? (
                  <DataState state="empty" title="No geopolitical events recorded" />
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)] text-xs">
                    {events.map((ev) => (
                      <div key={ev.id} className="py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-sm">{ev.title}</strong>
                          <Badge>{ev.category}</Badge>
                        </div>
                        <p className="mt-1 text-[var(--text-secondary)]">{ev.summary}</p>
                        <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                          {ev.region || ev.regions.join(", ") || "Global"} · {formatUtcDate(ev.published_at)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card title="Deduplicated Social Signals" subtitle="FR2.4: Sanitized community posts">
                {social.length === 0 ? (
                  <DataState state="empty" title="No social signals recorded" />
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)] text-xs">
                    {social.map((post) => (
                      <div key={post.id} className="py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <a href={post.url} target="_blank" rel="noreferrer" className="font-medium hover:text-[var(--accent-text)]">
                            {post.title}
                          </a>
                          <Badge>{post.platform}</Badge>
                        </div>
                        <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                          Score: {post.score} · Comments: {post.comments} · {formatUtcDate(post.posted_at)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            <Card
              title="Grouped News Evidence"
              subtitle="FR2.5 & BR-04: Publication time and availability/analysis time remain distinct"
              action={
                <input
                  type="search"
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  placeholder="Filter source or headline…"
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
                />
              }
            >
              {filteredNews.length === 0 ? (
                <DataState
                  state="empty"
                  title="No news articles available for this filter"
                  message="No-news coverage is distinct from neutral sentiment."
                />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {filteredNews.map((item) => (
                    <article key={item.id} className="py-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-text)]"
                        >
                          {item.title}
                        </a>
                        <Badge
                          tone={
                            item.analysis.status !== "done"
                              ? "neutral"
                              : (item.analysis.sentiment_score ?? 0) > 0.1
                                ? "success"
                                : (item.analysis.sentiment_score ?? 0) < -0.1
                                  ? "danger"
                                  : "warning"
                          }
                        >
                          {item.analysis.status !== "done"
                            ? "Uncertain / Pending"
                            : item.analysis.sentiment_label || "Neutral"}
                        </Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-[var(--text-muted)]">
                        <span>Source: {item.source_name}</span>
                        <span>Published: {formatUtcDate(item.published_at)}</span>
                        <span>Analyzed/Available: {formatUtcDate(item.analysis.analyzed_at)}</span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
