"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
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
      setError(err instanceof ApiError ? err : new ApiError("Failed to load market overview"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const assets = overview?.assets ?? [];
  const stale = overview ? isMarketStale(overview.generated_at) : false;

  return (
    <AppShell title="Market Overview">
      {loading && <DataState state="loading" title="Loading markets…" />}

      {!loading && error && (
        <DataState
          state={error.isOffline ? "disconnected" : "failed"}
          title={error.isOffline ? "API unreachable" : "Unable to load market overview"}
          message={error.message}
          onRetry={() => void load()}
        />
      )}

      {!loading && !error && overview && (
        <div className="space-y-4">
          {stale && (
            <DataState
              state="stale"
              title="Market snapshot is outdated"
              message={`Last updated ${formatUtcDate(overview.generated_at)}`}
              onRetry={() => void load()}
            />
          )}

          {/* Binance-style Single Horizontal Stats Bar */}
          <div className="grid grid-cols-2 divide-y divide-[var(--border-subtle)] rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
            <div className="px-4 py-3">
              <div className="text-[11px] text-[var(--text-muted)]">Market Cap</div>
              <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                <span className="text-sm font-semibold">{formatCompact(overview.pulse.total_market_cap_usd)}</span>
                <span
                  className={`text-xs ${
                    (overview.pulse.market_cap_change_24h_pct ?? 0) >= 0
                      ? "text-[var(--accent-text)]"
                      : "text-[var(--danger)]"
                  }`}
                >
                  {formatPercent(overview.pulse.market_cap_change_24h_pct)}
                </span>
              </div>
            </div>

            <div className="px-4 py-3">
              <div className="text-[11px] text-[var(--text-muted)]">24h Volume</div>
              <div className="mt-1 tabular-nums text-sm font-semibold">
                {formatCompact(overview.pulse.total_volume_24h_usd)}
              </div>
            </div>

            <div className="px-4 py-3">
              <div className="text-[11px] text-[var(--text-muted)]">BTC Dominance</div>
              <div className="mt-1 tabular-nums text-sm font-semibold">
                {overview.pulse.btc_dominance_pct?.toFixed(1) ?? "—"}%
                <span className="ml-2 text-xs font-normal text-[var(--text-muted)]">
                  ETH {overview.pulse.eth_dominance_pct?.toFixed(1) ?? "—"}%
                </span>
              </div>
            </div>

            <div className="px-4 py-3">
              <div className="text-[11px] text-[var(--text-muted)]">Sentiment Index</div>
              <div className="mt-1 flex items-center gap-2 tabular-nums">
                <span className="text-sm font-semibold">{overview.global_sentiment.index?.toFixed(0) ?? "—"}</span>
                <Badge>{overview.global_sentiment.label ?? "—"}</Badge>
              </div>
            </div>

            <div className="px-4 py-3">
              <div className="text-[11px] text-[var(--text-muted)]">Market Feed</div>
              <div className="mt-1.5">
                <StatusPill
                  status={overview.ingestion_active ? "live" : "stale"}
                  label={overview.ingestion_active ? "Active" : "Syncing"}
                />
              </div>
            </div>
          </div>

          {/* Spot Markets Table */}
          <Card
            title="Spot Markets"
            action={
              <Link href="/markets" className="text-xs font-medium text-[var(--accent-text)] hover:underline">
                View All Markets
              </Link>
            }
          >
            {assets.length === 0 ? (
              <DataState state="empty" title="No market assets available" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Price</th>
                      <th className="py-2 pr-3">24h Change</th>
                      <th className="py-2 pr-3">24h Volume</th>
                      <th className="py-2 pr-3">Market Cap</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                    {assets.map((asset) => (
                      <tr key={asset.symbol} className="hover:bg-[var(--bg-hover)]">
                        <td className="py-2.5 pr-3">
                          <span className="font-semibold text-[var(--text-primary)]">{asset.symbol}</span>
                          <span className="ml-2 text-[var(--text-muted)]">{asset.name}</span>
                        </td>
                        <td className="py-2.5 pr-3 font-medium">{formatCurrency(asset.price)}</td>
                        <td
                          className={`py-2.5 pr-3 font-medium ${
                            (asset.change_24h_pct ?? 0) >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"
                          }`}
                        >
                          {formatPercent(asset.change_24h_pct)}
                        </td>
                        <td className="py-2.5 pr-3">{formatCompact(asset.volume_24h)}</td>
                        <td className="py-2.5 pr-3">{formatCompact(asset.market_cap)}</td>
                        <td className="py-2.5 text-right">
                          <Link href="/trading" className="font-medium text-[var(--accent-text)] hover:underline">
                            Trade
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* 24h Forecasts Table */}
          <Card
            title="24h Volatility & Price Forecasts"
            action={
              <Link href="/forecasts" className="text-xs font-medium text-[var(--accent-text)] hover:underline">
                Details
              </Link>
            }
          >
            {matrixRows.length === 0 ? (
              <DataState state="empty" title="No forecasts available" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 pr-3">Pair</th>
                      <th className="py-2 pr-3">Horizon</th>
                      <th className="py-2 pr-3">Target</th>
                      <th className="py-2 pr-3">Direction</th>
                      <th className="py-2">Model</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                    {matrixRows.map((row) => {
                      const h24 = row.horizons.find((h) => h.horizon === "24h") ?? row.horizons[0];
                      return (
                        <tr key={row.symbol} className="hover:bg-[var(--bg-hover)]">
                          <td className="py-2.5 pr-3 font-semibold">{row.pair}</td>
                          <td className="py-2.5 pr-3">{h24?.horizon ?? "—"}</td>
                          <td className="py-2.5 pr-3">{formatCurrency(h24?.target_price)}</td>
                          <td className="py-2.5 pr-3">
                            <Badge tone={h24?.direction === "up" ? "success" : h24?.direction === "down" ? "danger" : "neutral"}>
                              {h24?.direction ?? "—"}
                            </Badge>
                          </td>
                          <td className="py-2.5 text-[var(--text-muted)]">{h24?.model ?? "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
