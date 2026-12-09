"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, DataState, StatusPill } from "@/components/ui/Primitives";
import { CandlestickChart } from "@/components/charts/CandlestickChart";
import {
  marketApi,
  type AssetRow,
  type CandleOut,
  type MarketDepthOut,
  type TechnicalIndicatorsOut,
} from "@/modules/market/api";
import { ApiError } from "@/lib/api-client";
import {
  BINANCE_NAMES,
  CANONICAL_SYMBOL_RANK,
  DEFAULT_BINANCE_SYMBOLS,
  baseSymbolFromPair,
  fetchBinanceDepth,
  fetchBinanceKlines,
  fetchBinanceTickers24h,
  useBinanceDepth,
  useBinanceKline,
  useBinanceTickers,
  useBinanceTrades,
  type BinanceLiveTicker,
} from "@/lib/binance";
import { formatCurrency, formatPercent, formatUsdCompact, formatUtcDate, isMarketStale } from "@/lib/format";
import { detectCandleGaps } from "@/lib/validators";

const INTERVALS = ["1m", "5m", "15m", "1h", "4h", "1d"] as const;
const TABS = ["hot", "gainers", "losers", "volume", "new"] as const;
const QUICK_PAIRS = ["BTC", "ETH", "SOL", "BNB", "XRP"] as const;

function makeFallbackRows(): AssetRow[] {
  return DEFAULT_BINANCE_SYMBOLS.map((sym, idx) => ({
    symbol: sym,
    name: BINANCE_NAMES[sym] ?? sym,
    image_url: null,
    rank: idx + 1,
    price: null,
    change_1h_pct: null,
    change_24h_pct: null,
    change_7d_pct: null,
    market_cap: null,
    volume_24h: null,
    high_24h: null,
    low_24h: null,
    price_updated_at: null,
    sentiment: { index: null, label: null, score: null, as_of: null },
  }));
}

export default function MarketsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("hot");
  const [symbol, setSymbol] = useState("BTC");
  const [interval, setInterval] = useState<(typeof INTERVALS)[number]>("1h");
  const [bookTab, setBookTab] = useState<"book" | "trades">("book");
  const [search, setSearch] = useState("");
  const [baseAssets, setBaseAssets] = useState<AssetRow[]>([]);
  const [restTickers, setRestTickers] = useState<Record<string, BinanceLiveTicker>>({});
  const [candles, setCandles] = useState<CandleOut[]>([]);
  const [indicators, setIndicators] = useState<TechnicalIndicatorsOut | null>(null);
  const [initialDepth, setInitialDepth] = useState<MarketDepthOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (typeof window !== "undefined") {
      const param = new URLSearchParams(window.location.search).get("symbol");
      if (param) {
        const cleaned = baseSymbolFromPair(param);
        if (cleaned) setSymbol(cleaned);
      }
    }
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [assetRows, candleRows, indRes, depthRes] = await Promise.all([
        marketApi.assets(tab, 25).catch(() => []),
        fetchBinanceKlines(symbol, interval, 200).catch(async () => {
          const fallback = await marketApi.candles(symbol, interval, 150).catch(() => ({ candles: [] }));
          return fallback.candles;
        }),
        marketApi.indicators(symbol, interval).catch(() => null),
        fetchBinanceDepth(symbol, 20).catch(() => marketApi.depth(symbol).catch(() => null)),
      ]);
      const rows = Array.isArray(assetRows) && assetRows.length > 0 ? assetRows : makeFallbackRows();
      setBaseAssets(rows);
      setCandles(candleRows);
      setIndicators(indRes);
      setInitialDepth(depthRes);

      const syms = Array.from(new Set([symbol, ...rows.map((r) => baseSymbolFromPair(r.symbol))]));
      const tickerMap = await fetchBinanceTickers24h(syms).catch(() => ({}));
      setRestTickers(tickerMap);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Failed to load market data"));
    } finally {
      setLoading(false);
    }
  }, [tab, symbol, interval]);

  useEffect(() => {
    void load();
  }, [load]);

  const trackedSymbols = useMemo(() => {
    const syms = baseAssets.map((a) => baseSymbolFromPair(a.symbol));
    return Array.from(new Set([symbol, ...QUICK_PAIRS, ...(syms.length > 0 ? syms : DEFAULT_BINANCE_SYMBOLS)]));
  }, [baseAssets, symbol]);

  const { tickers: wsTickers, status: tickerWsStatus, lastEventAt: tickerEventAt } = useBinanceTickers(trackedSymbols);
  const { liveCandle, status: klineWsStatus, lastEventAt: klineEventAt } = useBinanceKline(symbol, interval);
  const { depth: wsDepth, status: depthWsStatus } = useBinanceDepth(symbol, 20);
  const { trades: liveTrades } = useBinanceTrades(symbol, 22);

  const depth = wsDepth ?? initialDepth;

  const assets = useMemo(() => {
    const rows = baseAssets.length > 0 ? baseAssets : makeFallbackRows();
    const merged = rows.map((row) => {
      const sym = baseSymbolFromPair(row.symbol);
      const live = wsTickers[sym] ?? restTickers[sym];
      if (!live) return { ...row, symbol: sym };
      return {
        ...row,
        symbol: sym,
        price: live.price,
        change_24h_pct: live.change24hPct,
        high_24h: live.high24h,
        low_24h: live.low24h,
        volume_24h: live.volume24h,
        price_updated_at: live.updatedAt,
      };
    });
    if (tab === "gainers") {
      merged.sort((a, b) => (b.change_24h_pct ?? -Infinity) - (a.change_24h_pct ?? -Infinity));
    } else if (tab === "losers") {
      merged.sort((a, b) => (a.change_24h_pct ?? Infinity) - (b.change_24h_pct ?? Infinity));
    } else if (tab === "volume") {
      merged.sort((a, b) => (b.volume_24h ?? 0) - (a.volume_24h ?? 0));
    } else {
      merged.sort((a, b) => {
        const ra = CANONICAL_SYMBOL_RANK[a.symbol] ?? 999;
        const rb = CANONICAL_SYMBOL_RANK[b.symbol] ?? 999;
        return ra !== rb ? ra - rb : (b.market_cap ?? 0) - (a.market_cap ?? 0);
      });
    }
    return merged;
  }, [baseAssets, restTickers, wsTickers, tab]);

  const filteredAssets = assets.filter(
    (a) =>
      a.symbol.toLowerCase().includes(search.toLowerCase()) ||
      a.name.toLowerCase().includes(search.toLowerCase())
  );

  const activeTicker = wsTickers[symbol] ?? restTickers[symbol];
  const activeAsset = assets.find((a) => a.symbol === symbol);
  const latestCandle = liveCandle ?? candles[candles.length - 1];
  const displayPrice = liveCandle?.c ?? activeTicker?.price ?? activeAsset?.price ?? latestCandle?.c;
  const displayChange = activeTicker?.change24hPct ?? activeAsset?.change_24h_pct;
  const displayHigh = activeTicker?.high24h ?? activeAsset?.high_24h;
  const displayLow = activeTicker?.low24h ?? activeAsset?.low_24h;
  const displayVolume = activeTicker?.volume24h ?? activeAsset?.volume_24h;

  const lastWsEvent = klineEventAt ?? tickerEventAt;
  const isLive = klineWsStatus === "live" || tickerWsStatus === "live" || depthWsStatus === "live";
  const stale = !isLive || (lastWsEvent ? isMarketStale(lastWsEvent, nowMs) : false);
  const gapCount = detectCandleGaps(candles, interval);

  const asksSlice = depth?.asks.slice(0, 10) ?? [];
  const bidsSlice = depth?.bids.slice(0, 10) ?? [];
  const maxAskAmt = Math.max(...asksSlice.map((a) => a.amount), 0.0001);
  const maxBidAmt = Math.max(...bidsSlice.map((b) => b.amount), 0.0001);
  const totalBidVol = bidsSlice.reduce((sum, b) => sum + b.amount, 0);
  const totalAskVol = asksSlice.reduce((sum, a) => sum + a.amount, 0);
  const bidPressurePct = totalBidVol + totalAskVol > 0 ? (totalBidVol / (totalBidVol + totalAskVol)) * 100 : 50;

  return (
    <AppShell title="Markets">
      <div className="space-y-4">
        <div className="sp-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_PAIRS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSymbol(s)}
                  className={`rounded-[10px] px-3 py-1.5 text-xs font-bold transition-colors ${
                    symbol === s
                      ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                      : "bg-[var(--bg-rail)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {s}/USDT
                </button>
              ))}
              {!QUICK_PAIRS.includes(symbol as (typeof QUICK_PAIRS)[number]) && (
                <span className="rounded-[10px] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-bold text-[var(--accent-on-primary)]">
                  {symbol}/USDT
                </span>
              )}
            </div>

            <div className="tabular-nums">
              <div className="sp-mono text-xl font-bold text-[var(--accent-text)]">{formatCurrency(displayPrice)}</div>
              <div className="sp-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Binance Spot · Browser Direct</div>
            </div>

            <div className="sp-mono hidden gap-5 text-xs tabular-nums md:flex">
              <div>
                <div className="text-[10px] uppercase text-[var(--text-muted)]">24h Change</div>
                <div
                  className={
                    (displayChange ?? 0) >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"
                  }
                >
                  {formatPercent(displayChange)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[var(--text-muted)]">24h High</div>
                <div>{formatCurrency(displayHigh)}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[var(--text-muted)]">24h Low</div>
                <div>{formatCurrency(displayLow)}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[var(--text-muted)]">24h Volume</div>
                <div>{formatUsdCompact(displayVolume)}</div>
              </div>
            </div>
          </div>

          <StatusPill
            status={isLive && !stale ? "live" : klineWsStatus === "connecting" ? "connecting" : "stale"}
            label={isLive && !stale ? "Binance Live" : klineWsStatus === "connecting" ? "Connecting" : "Reconnecting"}
          />
        </div>

        {gapCount > 0 && (
          <DataState
            state="partial"
            title={`${gapCount} missing interval(s) in ${interval} candle series`}
            message="Unrecovered candle gaps remain flagged."
          />
        )}

        <div className="grid items-stretch gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Card
              className="flex h-full flex-col"
              title={`${symbol}/USDT Candlestick Chart`}
              subtitle={
                latestCandle
                  ? `${latestCandle.closed ? "Closed" : "Live Bar"} · ${formatUtcDate(latestCandle.t)}`
                  : undefined
              }
              action={
                <div className="flex flex-wrap gap-1 rounded-[12px] bg-[var(--bg-rail)] p-1">
                  {INTERVALS.map((iv) => (
                    <button
                      key={iv}
                      type="button"
                      onClick={() => setInterval(iv)}
                      className={`sp-mono rounded-[9px] px-2.5 py-1 text-xs font-medium ${
                        interval === iv
                          ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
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
                <DataState state="loading" title="Loading candles…" />
              ) : candles.length === 0 ? (
                <DataState state="empty" title="No candles loaded for this interval" onRetry={() => void load()} />
              ) : (
                <CandlestickChart candles={candles} liveCandle={liveCandle} height={440} />
              )}
            </Card>
          </div>

          <div className="lg:col-span-4">
            <Card
              className="flex h-full flex-col"
              title={bookTab === "book" ? "Order Book" : "Live Trades"}
              subtitle={depth ? `${depth.pair} · ${depth.source}` : undefined}
              action={
                <div className="flex gap-1 rounded-[10px] bg-[var(--bg-rail)] p-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setBookTab("book")}
                    className={`rounded-[8px] px-2.5 py-1 font-medium ${
                      bookTab === "book" ? "bg-[var(--accent-soft)] text-[var(--accent-text)]" : "text-[var(--text-muted)]"
                    }`}
                  >
                    Book
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookTab("trades")}
                    className={`rounded-[8px] px-2.5 py-1 font-medium ${
                      bookTab === "trades" ? "bg-[var(--accent-soft)] text-[var(--accent-text)]" : "text-[var(--text-muted)]"
                    }`}
                  >
                    Trades
                  </button>
                </div>
              }
            >
              {bookTab === "book" ? (
                !depth ? (
                  <DataState state="empty" title="Order book depth unavailable" />
                ) : (
                  <div className="sp-mono flex flex-1 flex-col justify-between space-y-2 text-xs tabular-nums">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                        <span className="text-[var(--accent-text)]">Bids {bidPressurePct.toFixed(0)}%</span>
                        <span className="text-[var(--danger)]">Asks {(100 - bidPressurePct).toFixed(0)}%</span>
                      </div>
                      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--danger-soft)]">
                        <div className="bg-[var(--accent-primary)] transition-all" style={{ width: `${bidPressurePct}%` }} />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 text-[10px] uppercase text-[var(--text-muted)]">
                      <span>Price</span>
                      <span className="text-right">Size ({symbol})</span>
                      <span className="text-right">Total</span>
                    </div>

                    <div className="space-y-0.5">
                      {[...asksSlice].reverse().map((a, i) => {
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
                              {formatUsdCompact(a.price * a.amount)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] px-2.5 py-2">
                      <span className="text-sm font-bold text-[var(--accent-text)]">
                        {formatCurrency(depth.mid ?? displayPrice)}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Spread: {depth.spread_pct !== null && depth.spread_pct !== undefined ? `${depth.spread_pct.toFixed(4)}%` : "-"}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      {bidsSlice.map((b, i) => {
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
                              {formatUsdCompact(b.price * b.amount)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )
              ) : liveTrades.length === 0 ? (
                <DataState state="loading" title="Connecting trade tape…" />
              ) : (
                <div className="sp-mono space-y-1.5 text-xs tabular-nums">
                  <div className="grid grid-cols-3 text-[10px] uppercase text-[var(--text-muted)]">
                    <span>Price</span>
                    <span className="text-right">Size ({symbol})</span>
                    <span className="text-right">Time</span>
                  </div>
                  <div className="max-h-[430px] space-y-0.5 overflow-y-auto">
                    {liveTrades.map((t) => (
                      <div key={t.id} className="grid grid-cols-3 items-center px-1 py-0.5">
                        <span className={t.isSell ? "text-[var(--danger)]" : "text-[var(--accent-text)]"}>
                          {formatCurrency(t.price)}
                        </span>
                        <span className="text-right">{t.qty.toFixed(4)}</span>
                        <span className="text-right text-[var(--text-muted)]">
                          {new Date(t.time).toISOString().slice(11, 19)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>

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
            <div className="sp-mono grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
              <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">RSI (14)</div>
                <div className="mt-1 tabular-nums text-sm font-semibold">{indicators.indicators.rsi_14?.toFixed(2) ?? "-"}</div>
              </div>
              <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">SMA (20)</div>
                <div className="mt-1 tabular-nums text-sm font-semibold">{formatCurrency(indicators.indicators.sma_20)}</div>
              </div>
              <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">EMA (50)</div>
                <div className="mt-1 tabular-nums text-sm font-semibold">{formatCurrency(indicators.indicators.ema_50)}</div>
              </div>
              <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">MACD Line</div>
                <div className="mt-1 tabular-nums text-sm font-semibold">{indicators.indicators.macd_line?.toFixed(4) ?? "-"}</div>
              </div>
              <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">24h Volatility</div>
                <div className="mt-1 tabular-nums text-sm font-semibold">
                  {indicators.indicators.volatility_24h_pct !== null && indicators.indicators.volatility_24h_pct !== undefined
                    ? `${indicators.indicators.volatility_24h_pct.toFixed(2)}%`
                    : "-"}
                </div>
              </div>
            </div>
          )}
        </Card>

        <Card
          title="All Tracked Markets"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="market-search"
                name="market-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search coin…"
                aria-label="Filter assets"
                className="sp-input px-3 py-1.5 text-xs"
              />
              <div className="flex gap-1 rounded-[10px] bg-[var(--bg-rail)] p-1">
                {TABS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`rounded-[8px] px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                      tab === t
                        ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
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
                <thead className="sp-mono border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2.5 pr-3">Name</th>
                    <th className="py-2.5 pr-3">Price</th>
                    <th className="py-2.5 pr-3">24h Change</th>
                    <th className="py-2.5 pr-3">24h Volume</th>
                    <th className="py-2.5 pr-3">Market Cap</th>
                    <th className="py-2.5">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                  {filteredAssets.map((row) => (
                    <tr
                      key={row.symbol}
                      onClick={() => setSymbol(baseSymbolFromPair(row.symbol))}
                      className="cursor-pointer transition-colors hover:bg-[var(--accent-soft)]/30"
                    >
                      <td className="py-3 pr-3">
                        <span className="font-semibold text-[var(--text-primary)]">{row.symbol}</span>
                        <span className="ml-2 text-[var(--text-muted)]">{row.name}</span>
                      </td>
                      <td className="sp-mono py-3 pr-3 font-medium">{formatCurrency(row.price)}</td>
                      <td
                        className={`sp-mono py-3 pr-3 font-medium ${
                          (row.change_24h_pct ?? 0) >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"
                        }`}
                      >
                        {formatPercent(row.change_24h_pct)}
                      </td>
                      <td className="sp-mono py-3 pr-3">{formatUsdCompact(row.volume_24h)}</td>
                      <td className="sp-mono py-3 pr-3">{formatUsdCompact(row.market_cap)}</td>
                      <td className="sp-mono py-3 text-[var(--text-muted)]">{formatUtcDate(row.price_updated_at)}</td>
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
