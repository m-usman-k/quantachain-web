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
  const stale = wsStatus !== "live" || (lastEventAt ? isMarketStale(lastEventAt, nowMs) : false);
  const gapCount = detectCandleGaps(candles, interval);

  return (
    <AppShell
      title="Markets & Live Observations"
      subtitle="UI-02: Binance spot candles, order book depth, indicators, and feed freshness"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(["BTC", "ETH"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSymbol(s)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${symbol === s
                  ? "bg-[var(--accent-primary)] text-white"
                  : "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                  }`}
              >
                {s}USDT
              </button>
            ))}
            <span className="text-xs text-[var(--text-muted)]">Venue: Binance Spot · UTC</span>
          </div>

          <div className="flex items-center gap-2">
            <StatusPill
              status={wsStatus === "live" && !stale ? "live" : wsStatus === "connecting" ? "connecting" : "stale"}
              label={wsStatus === "live" && !stale ? "Feed Live" : "Feed Stale / Disconnected"}
            />
            {lastEventAt && (
              <span className="text-xs text-[var(--text-muted)]">Last event: {formatUtcDate(lastEventAt)}</span>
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

        <Card
          title={`${symbol}USDT Price & Candles (${interval})`}
          subtitle="Observed exchange candles — open vs closed status preserved"
          action={
            <div className="flex flex-wrap gap-1">
              {INTERVALS.map((iv) => (
                <button
                  key={iv}
                  type="button"
                  onClick={() => setInterval(iv)}
                  className={`rounded px-2 py-1 text-xs font-medium ${interval === iv
                    ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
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
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                <span>
                  Latest Close:{" "}
                  <strong className="tabular-nums text-[var(--text-primary)]">
                    {formatCurrency(
                      lastPayload?.symbol === symbol && typeof lastPayload.price === "number"
                        ? lastPayload.price
                        : latestCandle?.c
                    )}
                  </strong>
                </span>
                <span>
                  Candle Status:{" "}
                  <Badge tone={latestCandle?.closed ? "success" : "warning"}>
                    {latestCandle?.closed ? "Closed / Final" : "Open / In-Progress"}
                  </Badge>
                </span>
                <span>Time: {formatUtcDate(latestCandle?.t)}</span>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={candles}>
                    <defs>
                      <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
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
                      width={72}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--bg-elevated)",
                        borderColor: "var(--border-strong)",
                        fontSize: "12px",
                      }}
                    />
                    <Area type="monotone" dataKey="c" stroke="#10b981" fill="url(#priceFill)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card
            title="Technical Indicators"
            subtitle={`${symbol} · ${interval} (${indicators?.signal_summary ?? "neutral"})`}
          >
            {!indicators ? (
              <DataState state="empty" title="Indicators unavailable" />
            ) : (
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <div className="rounded-lg bg-[var(--bg-elevated)] p-3">
                  <div className="text-xs text-[var(--text-muted)]">RSI (14)</div>
                  <div className="mt-1 tabular-nums font-semibold">
                    {indicators.indicators.rsi_14?.toFixed(2) ?? "—"}
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--bg-elevated)] p-3">
                  <div className="text-xs text-[var(--text-muted)]">SMA (20)</div>
                  <div className="mt-1 tabular-nums font-semibold">
                    {formatCurrency(indicators.indicators.sma_20)}
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--bg-elevated)] p-3">
                  <div className="text-xs text-[var(--text-muted)]">EMA (50)</div>
                  <div className="mt-1 tabular-nums font-semibold">
                    {formatCurrency(indicators.indicators.ema_50)}
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--bg-elevated)] p-3">
                  <div className="text-xs text-[var(--text-muted)]">MACD Line</div>
                  <div className="mt-1 tabular-nums font-semibold">
                    {indicators.indicators.macd_line?.toFixed(4) ?? "—"}
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--bg-elevated)] p-3">
                  <div className="text-xs text-[var(--text-muted)]">24h Volatility</div>
                  <div className="mt-1 tabular-nums font-semibold">
                    {indicators.indicators.volatility_24h_pct !== null &&
                      indicators.indicators.volatility_24h_pct !== undefined
                      ? `${indicators.indicators.volatility_24h_pct.toFixed(2)}%`
                      : "—"}
                  </div>
                </div>
              </div>
            )}
          </Card>

          <Card
            title="Order Book Depth"
            subtitle={
              depth?.spread_pct !== undefined && depth?.spread_pct !== null
                ? `Pair: ${depth.pair} · Spread: ${depth.spread_pct.toFixed(4)}%`
                : "Timestamped bids & asks"
            }
          >
            {!depth ? (
              <DataState state="empty" title="Order book depth unavailable" />
            ) : (
              <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                <div>
                  <div className="mb-1.5 font-semibold text-[var(--accent-text)]">Bids</div>
                  <div className="space-y-1">
                    {depth.bids.slice(0, 6).map((b, i) => (
                      <div key={i} className="flex justify-between rounded bg-[var(--bg-elevated)] px-2 py-1">
                        <span>{formatCurrency(b.price)}</span>
                        <span className="text-[var(--text-muted)]">{b.amount.toFixed(4)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 font-semibold text-[var(--danger)]">Asks</div>
                  <div className="space-y-1">
                    {depth.asks.slice(0, 6).map((a, i) => (
                      <div key={i} className="flex justify-between rounded bg-[var(--bg-elevated)] px-2 py-1">
                        <span>{formatCurrency(a.price)}</span>
                        <span className="text-[var(--text-muted)]">{a.amount.toFixed(4)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>

        <Card
          title="Tracked Assets"
          subtitle="Filter by market tab or symbol"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter symbol…"
                aria-label="Filter assets"
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
              />
              <div className="flex gap-1">
                {TABS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`rounded px-2.5 py-1 text-xs capitalize ${tab === t ? "bg-[var(--accent-soft)] text-[var(--accent-text)]" : "text-[var(--text-muted)]"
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
                    <th className="py-2 pr-3">Symbol</th>
                    <th className="py-2 pr-3">Price</th>
                    <th className="py-2 pr-3">24h %</th>
                    <th className="py-2 pr-3">Volume 24h</th>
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
                      <td className="py-2.5 pr-3 font-semibold">{row.symbol}</td>
                      <td className="py-2.5 pr-3">{formatCurrency(row.price)}</td>
                      <td
                        className={`py-2.5 pr-3 ${(row.change_24h_pct ?? 0) >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"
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
