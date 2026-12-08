"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, DataState, StatusPill } from "@/components/ui/Primitives";
import {
  marketApi,
  type AssetRow,
  type CandleOut,
  type MarketDepthOut,
  type TechnicalIndicatorsOut,
} from "@/modules/market/api";
import { ApiError } from "@/lib/api-client";
import { formatCompact, formatCurrency, formatPercent, formatUtcDate, isMarketStale } from "@/lib/format";
import { detectCandleGaps } from "@/lib/validators";
import { useWebSocket } from "@/lib/ws-client";

const INTERVALS = ["1m", "5m", "15m", "1h", "4h", "1d"] as const;
const TABS = ["hot", "gainers", "losers", "volume", "new"] as const;

export default function MarketsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("hot");
  const [symbol, setSymbol] = useState("BTC");
  const [interval, setInterval] = useState<(typeof INTERVALS)[number]>("1h");
  const [search, setSearch] = useState("");
  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [candles, setCandles] = useState<CandleOut[]>([]);
  const [indicators, setIndicators] = useState<TechnicalIndicatorsOut | null>(null);
  const [depth, setDepth] = useState<MarketDepthOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const { status: wsStatus, lastEventAt, lastPayload } = useWebSocket<{ price?: number; symbol?: string }>({
    path: `/ws/market?symbols=${symbol}`,
    enabled: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [assetRows, candleRes, indRes, depthRes] = await Promise.all([
        marketApi.assets(tab, 25),
        marketApi.candles(symbol, interval, 96).catch(() => ({ candles: [], count: 0, symbol, interval })),
        marketApi.indicators(symbol, interval).catch(() => null),
        marketApi.depth(symbol).catch(() => null),
      ]);
      setAssets(Array.isArray(assetRows) ? assetRows : []);
      setCandles(candleRes.candles);
      setIndicators(indRes);
      setDepth(depthRes);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Failed to load market data"));
    } finally {
      setLoading(false);
    }
  }, [tab, symbol, interval]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredAssets = assets.filter(
    (a) =>
      a.symbol.toLowerCase().includes(search.toLowerCase()) ||
      a.name.toLowerCase().includes(search.toLowerCase())
  );

  const latestCandle = candles[candles.length - 1];
  const activeAsset = assets.find((a) => a.symbol === symbol);
  const displayPrice =
    lastPayload?.symbol === symbol && typeof lastPayload.price === "number"
      ? lastPayload.price
      : activeAsset?.price ?? latestCandle?.c;
  const stale = wsStatus !== "live" || (lastEventAt ? isMarketStale(lastEventAt, nowMs) : false);
  const gapCount = detectCandleGaps(candles, interval);

  const maxAskAmt = Math.max(...(depth?.asks.slice(0, 8).map((a) => a.amount) ?? [1]), 0.0001);
  const maxBidAmt = Math.max(...(depth?.bids.slice(0, 8).map((b) => b.amount) ?? [1]), 0.0001);

  return (
    <AppShell
      title="Markets & Exchange Terminal"
      subtitle="UI-02: Live Binance spot candles, stacked order book depth, technical indicators, and feed freshness"
    >
      <div className="space-y-4">
        {/* Binance-style Ticker Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-1.5">
              {(["BTC", "ETH"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSymbol(s)}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                    symbol === s
                      ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                      : "bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {s}/USDT
                </button>
              ))}
            </div>

            <div className="tabular-nums">
              <div className="text-lg font-bold text-[var(--accent-text)]">{formatCurrency(displayPrice)}</div>
              <div className="text-[11px] text-[var(--text-muted)]">Binance Spot · UTC</div>
            </div>

            <div className="hidden gap-5 text-xs tabular-nums md:flex">
              <div>
                <div className="text-[11px] text-[var(--text-muted)]">24h Change</div>
                <div
                  className={
                    (activeAsset?.change_24h_pct ?? 0) >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"
                  }
                >
                  {formatPercent(activeAsset?.change_24h_pct)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--text-muted)]">24h High</div>
                <div>{formatCurrency(activeAsset?.high_24h)}</div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--text-muted)]">24h Low</div>
                <div>{formatCurrency(activeAsset?.low_24h)}</div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--text-muted)]">24h Volume</div>
                <div>{formatCompact(activeAsset?.volume_24h)}</div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <StatusPill
              status={wsStatus === "live" && !stale ? "live" : wsStatus === "connecting" ? "connecting" : "stale"}
              label={wsStatus === "live" && !stale ? "Feed Live" : "Feed Stale / Offline"}
            />
            {lastEventAt && (
              <span className="hidden text-[11px] text-[var(--text-muted)] sm:inline">
                {formatUtcDate(lastEventAt)}
              </span>
            )}
          </div>
        </div>

        {wsStatus === "degraded" && (
          <DataState
            state="disconnected"
            title="Live market stream interrupted"
            message="PER-07: Previously stored observations remain viewable with their timestamps while reconnecting."
            onRetry={() => void load()}
          />
        )}

        {gapCount > 0 && (
          <DataState
            state="partial"
            title={`${gapCount} missing interval gap(s) detected in ${interval} candle series`}
            message="FR2.1 & FR2.2: Unrecovered candle gaps remain explicitly flagged rather than interpolated."
          />
        )}

        {/* 2-Column Binance Exchange Grid: Chart (8 cols) + Stacked Order Book (4 cols) */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Card
              title={`${symbol}/USDT Chart`}
              subtitle={
                latestCandle
                  ? `Candle: ${latestCandle.closed ? "Closed / Final" : "Open / In-Progress"} · ${formatUtcDate(latestCandle.t)}`
                  : "Observed exchange candles"
              }
              action={
                <div className="flex flex-wrap gap-1 rounded-md bg-[var(--bg-elevated)] p-0.5">
                  {INTERVALS.map((iv) => (
                    <button
                      key={iv}
                      type="button"
                      onClick={() => setInterval(iv)}
                      className={`rounded px-2.5 py-1 text-xs font-medium ${
                        interval === iv
                          ? "bg-[var(--bg-hover)] text-[var(--accent-text)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {iv}
                    </button>
                  ))}
                </div>
              }
            >
              {loading ? (
                <DataState state="loading" title="Loading candle series…" />
              ) : candles.length === 0 ? (
                <DataState state="empty" title="No candles stored for this interval" onRetry={() => void load()} />
              ) : (
                <div className="h-[340px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={candles}>
                      <defs>
                        <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0ECB81" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#0ECB81" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                      <XAxis
                        dataKey="t"
                        tickFormatter={(v) => String(v).slice(11, 16)}
                        stroke="var(--text-muted)"
                        fontSize={11}
                      />
                      <YAxis
                        domain={["auto", "auto"]}
                        tickFormatter={(v) => `$${Number(v).toLocaleString()}`}
                        stroke="var(--text-muted)"
                        fontSize={11}
                        width={76}
                        orientation="right"
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--bg-elevated)",
                          borderColor: "var(--border-strong)",
                          fontSize: "12px",
                        }}
                      />
                      <Area type="monotone" dataKey="c" stroke="#0ECB81" fill="url(#priceFill)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {/* Stacked Binance Order Book (Red Asks Top -> Mid Spread -> Green Bids Bottom) */}
          <div className="lg:col-span-4">
            <Card
              title="Order Book"
              subtitle={depth ? `${depth.pair} · ${depth.source}` : "Live exchange depth"}
            >
              {!depth ? (
                <DataState state="empty" title="Order book depth unavailable" />
              ) : (
                <div className="space-y-1.5 text-xs tabular-nums">
                  <div className="grid grid-cols-3 text-[11px] text-[var(--text-muted)]">
                    <span>Price (USDT)</span>
                    <span className="text-right">Amount ({symbol})</span>
                    <span className="text-right">Total</span>
                  </div>

                  {/* Asks (Red) */}
                  <div className="space-y-0.5">
                    {depth.asks
                      .slice(0, 8)
                      .reverse()
                      .map((a, i) => {
                        const pct = Math.min(100, (a.amount / maxAskAmt) * 100);
                        return (
                          <div key={i} className="relative grid grid-cols-3 items-center px-1.5 py-0.5">
                            <span
                              className="pointer-events-none absolute inset-y-0 right-0 bg-[var(--danger-soft)]"
                              style={{ width: `${pct}%` }}
                            />
                            <span className="relative text-[var(--danger)]">{formatCurrency(a.price)}</span>
                            <span className="relative text-right">{a.amount.toFixed(4)}</span>
                            <span className="relative text-right text-[var(--text-muted)]">
                              {formatCompact(a.price * a.amount)}
                            </span>
                          </div>
                        );
                      })}
                  </div>

                  {/* Mid Price / Spread Divider */}
                  <div className="flex items-center justify-between border-y border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5">
                    <span className="text-sm font-bold text-[var(--accent-text)]">
                      {formatCurrency(depth.mid ?? displayPrice)}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Spread: {depth.spread_pct !== null && depth.spread_pct !== undefined ? `${depth.spread_pct.toFixed(4)}%` : "—"}
                    </span>
                  </div>

                  {/* Bids (Green) */}
                  <div className="space-y-0.5">
                    {depth.bids.slice(0, 8).map((b, i) => {
                      const pct = Math.min(100, (b.amount / maxBidAmt) * 100);
                      return (
                        <div key={i} className="relative grid grid-cols-3 items-center px-1.5 py-0.5">
                          <span
                            className="pointer-events-none absolute inset-y-0 right-0 bg-[var(--accent-soft)]"
                            style={{ width: `${pct}%` }}
                          />
                          <span className="relative text-[var(--accent-text)]">{formatCurrency(b.price)}</span>
                          <span className="relative text-right">{b.amount.toFixed(4)}</span>
                          <span className="relative text-right text-[var(--text-muted)]">
                            {formatCompact(b.price * b.amount)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>

        {/* Technical Indicators Strip */}
        <Card
          title="Technical Indicators"
          subtitle={`${symbol}/USDT · ${interval}`}
          action={
            indicators && (
              <Badge tone={indicators.signal_summary === "bullish" ? "success" : indicators.signal_summary === "bearish" ? "danger" : "neutral"}>
                {indicators.signal_summary}
              </Badge>
            )
          }
        >
          {!indicators ? (
            <DataState state="empty" title="Indicators unavailable" />
          ) : (
            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
              <div className="rounded-md bg-[var(--bg-elevated)] p-2.5">
                <div className="text-[var(--text-muted)]">RSI (14)</div>
                <div className="mt-1 tabular-nums text-sm font-semibold">{indicators.indicators.rsi_14?.toFixed(2) ?? "—"}</div>
              </div>
              <div className="rounded-md bg-[var(--bg-elevated)] p-2.5">
                <div className="text-[var(--text-muted)]">SMA (20)</div>
                <div className="mt-1 tabular-nums text-sm font-semibold">{formatCurrency(indicators.indicators.sma_20)}</div>
              </div>
              <div className="rounded-md bg-[var(--bg-elevated)] p-2.5">
                <div className="text-[var(--text-muted)]">EMA (50)</div>
                <div className="mt-1 tabular-nums text-sm font-semibold">{formatCurrency(indicators.indicators.ema_50)}</div>
              </div>
              <div className="rounded-md bg-[var(--bg-elevated)] p-2.5">
                <div className="text-[var(--text-muted)]">MACD Line</div>
                <div className="mt-1 tabular-nums text-sm font-semibold">{indicators.indicators.macd_line?.toFixed(4) ?? "—"}</div>
              </div>
              <div className="rounded-md bg-[var(--bg-elevated)] p-2.5">
                <div className="text-[var(--text-muted)]">24h Volatility</div>
                <div className="mt-1 tabular-nums text-sm font-semibold">
                  {indicators.indicators.volatility_24h_pct !== null && indicators.indicators.volatility_24h_pct !== undefined
                    ? `${indicators.indicators.volatility_24h_pct.toFixed(2)}%`
                    : "—"}
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* Binance Markets Table */}
        <Card
          title="All Tracked Markets"
          subtitle="Click any row to load chart and order book"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search coin…"
                aria-label="Filter assets"
                className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
              />
              <div className="flex gap-1 border-b border-[var(--border-subtle)]">
                {TABS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`border-b-2 px-2.5 py-1.5 text-xs font-medium capitalize transition-colors ${
                      tab === t
                        ? "border-[var(--accent-primary)] text-[var(--accent-text)]"
                        : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          }
        >
          {error ? (
            <DataState
              state={error.isOffline ? "disconnected" : "failed"}
              message={error.message}
              onRetry={() => void load()}
            />
          ) : filteredAssets.length === 0 ? (
            <DataState state="empty" title="No matching assets" />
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
                    <th className="py-2">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                  {filteredAssets.map((row) => (
                    <tr
                      key={row.symbol}
                      onClick={() => setSymbol(row.symbol.replace(/USDT$/i, ""))}
                      className="cursor-pointer hover:bg-[var(--bg-hover)]"
                    >
                      <td className="py-2.5 pr-3">
                        <span className="font-semibold text-[var(--text-primary)]">{row.symbol}</span>
                        <span className="ml-2 text-[var(--text-muted)]">{row.name}</span>
                      </td>
                      <td className="py-2.5 pr-3 font-medium">{formatCurrency(row.price)}</td>
                      <td
                        className={`py-2.5 pr-3 font-medium ${
                          (row.change_24h_pct ?? 0) >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"
                        }`}
                      >
                        {formatPercent(row.change_24h_pct)}
                      </td>
                      <td className="py-2.5 pr-3">{formatCompact(row.volume_24h)}</td>
                      <td className="py-2.5 pr-3">{formatCompact(row.market_cap)}</td>
                      <td className="py-2.5 text-[var(--text-muted)]">{formatUtcDate(row.price_updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
