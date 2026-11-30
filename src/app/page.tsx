"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, CandlestickChart, Newspaper, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, DataState, StatusPill } from "@/components/ui/Primitives";
import { marketApi, type MarketOverview } from "@/modules/market/api";
import { predictionApi, type MatrixRow } from "@/modules/prediction/api";
import { ApiError } from "@/lib/api-client";
import { formatCompact, formatCurrency, formatPercent, formatUtcDate, isMarketStale } from "@/lib/format";

export default function DashboardPage() {
  const [overview, setOverview] = useState<MarketOverview | null>(null);
  const [matrixRows, setMatrixRows] = useState<MatrixRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, matrix] = await Promise.all([
        marketApi.overview(),
        predictionApi.matrix().catch(() => null),
      ]);
      setOverview(ov);
      setMatrixRows(matrix?.rows ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Failed to load dashboard"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const primaryAssets = overview?.assets?.filter((a) => ["BTC", "ETH", "BTCUSDT", "ETHUSDT"].includes(a.symbol)) ?? [];
  const stale = overview ? isMarketStale(overview.generated_at) : false;

  return (
    <AppShell
      title="Research & Risk Overview"
      subtitle="Timestamped market observations, local sentiment, 24h volatility forecasts, and risk evidence"
    >
      {loading && <DataState state="loading" title="Loading market overview…" />}

      {!loading && error && (
        <DataState
          state={error.isOffline ? "disconnected" : "failed"}
          title={error.isOffline ? "Backend API unreachable" : "Unable to load overview"}
          message={error.message}
          onRetry={() => void load()}
        />
      )}

      {!loading && !error && overview && (
        <div className="space-y-6">
          {stale && (
            <DataState
              state="stale"
              title="Market snapshot is stale"
              message={`Last generated at ${formatUtcDate(overview.generated_at)}. Live updates require an active backend stream.`}
              onRetry={() => void load()}
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card title="Market Cap" subtitle="Observed global aggregate">
              <div className="tabular-nums text-2xl font-bold">
                {formatCompact(overview.pulse.total_market_cap_usd)}
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                24h change: {formatPercent(overview.pulse.market_cap_change_24h_pct)}
              </div>
            </Card>

            <Card title="24h Volume" subtitle="Reported exchange volume">
              <div className="tabular-nums text-2xl font-bold">
                {formatCompact(overview.pulse.total_volume_24h_usd)}
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                BTC Dom: {overview.pulse.btc_dominance_pct?.toFixed(1) ?? "—"}% · ETH:{" "}
                {overview.pulse.eth_dominance_pct?.toFixed(1) ?? "—"}%
              </div>
            </Card>

            <Card title="Vibe Index" subtitle="Local sentiment snapshot (0–100)">
              <div className="flex items-baseline gap-2">
                <span className="tabular-nums text-2xl font-bold">
                  {overview.global_sentiment.index?.toFixed(0) ?? "—"}
                </span>
                <Badge tone="info">{overview.global_sentiment.label ?? "Unavailable"}</Badge>
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                As of {formatUtcDate(overview.global_sentiment.as_of)}
              </div>
            </Card>

            <Card title="Ingestion Pipeline" subtitle="Background workers">
              <div className="flex items-center justify-between">
                <StatusPill
                  status={overview.ingestion_active ? "live" : "degraded"}
                  label={overview.ingestion_active ? "Active" : "Paused / Degraded"}
                />
              </div>
              <div className="mt-2 text-xs text-[var(--text-muted)]">
                Snapshot: {formatUtcDate(overview.generated_at)}
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card
              title="Scoped Primary Assets (BTC & ETH)"
              subtitle="Observed exchange prices — separate from forecasts"
              action={
                <Link href="/markets" className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline">
                  Markets <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            >
              {primaryAssets.length === 0 ? (
                <DataState state="empty" title="No primary assets returned" />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {primaryAssets.map((asset) => (
                    <div key={asset.symbol} className="flex items-center justify-between py-3">
                      <div>
                        <div className="font-semibold">{asset.symbol}</div>
                        <div className="text-xs text-[var(--text-muted)]">
                          Updated {formatUtcDate(asset.price_updated_at)}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-semibold">{formatCurrency(asset.price)}</div>
                        <div
                          className={`text-xs ${
                            (asset.change_24h_pct ?? 0) >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"
                          }`}
                        >
                          {formatPercent(asset.change_24h_pct)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card
              title="24h Volatility & Price Forecasts"
              subtitle="Inferred model outputs — distinct from observed market data"
              action={
                <Link href="/forecasts" className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline">
                  Forecasts <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            >
              {matrixRows.length === 0 ? (
                <DataState state="empty" title="No active forecasts published" message="Run forecast worker or inspect /forecasts for model status." />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {matrixRows.slice(0, 4).map((row) => {
                    const h24 = row.horizons.find((h) => h.horizon === "24h") ?? row.horizons[0];
                    if (!h24) return null;
                    return (
                      <div key={row.symbol} className="flex items-center justify-between py-3">
                        <div>
                          <div className="flex items-center gap-2 font-medium">
                            <span>{row.pair}</span>
                            <Badge>{h24.horizon}</Badge>
                          </div>
                          <div className="text-xs text-[var(--text-muted)]">
                            Model: {h24.model} · Cutoff {formatUtcDate(h24.created_at)}
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="font-semibold">{formatCurrency(h24.target_price)}</div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {h24.direction} ({formatPercent(h24.change_pct)})
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link href="/markets" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent-primary)]">
              <CandlestickChart className="h-5 w-5 text-[var(--accent-text)]" />
              <div className="mt-2 font-medium">Markets &amp; OHLCV</div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">Candles, order book depth, and live stream status.</p>
            </Link>
            <Link href="/sentiment" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent-primary)]">
              <Newspaper className="h-5 w-5 text-[var(--accent-text)]" />
              <div className="mt-2 font-medium">News &amp; Sentiment</div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">Published vs available times, grouped stories.</p>
            </Link>
            <Link href="/forecasts" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent-primary)]">
              <BarChart3 className="h-5 w-5 text-[var(--accent-text)]" />
              <div className="mt-2 font-medium">24h Forecasts</div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">Realised volatility &amp; baseline comparisons.</p>
            </Link>
            <Link href="/risk" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent-primary)]">
              <ShieldAlert className="h-5 w-5 text-[var(--accent-text)]" />
              <div className="mt-2 font-medium">Risk &amp; Contract Scan</div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">Category evidence, Slither findings, and alerts.</p>
            </Link>
          </div>
        </div>
      )}
    </AppShell>
  );
}
