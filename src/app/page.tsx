"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { DataState } from "@/components/ui/Primitives";
import { marketApi, type AssetRow, type MarketOverview, type NewsOut } from "@/modules/market/api";
import { ApiError } from "@/lib/api-client";
import {
  BINANCE_NAMES,
  CANONICAL_SYMBOL_RANK,
  DEFAULT_BINANCE_SYMBOLS,
  baseSymbolFromPair,
  fetchBinanceKlines,
  fetchBinanceTickers24h,
  useBinanceTickers,
  type BinanceLiveTicker,
} from "@/lib/binance";
import {
  cleanSourceName,
  formatCurrency,
  formatPercent,
  formatUsdCompact,
  formatUtcDate,
} from "@/lib/format";

const HOME_TABS = ["hot", "gainers", "losers", "volume"] as const;
const HERO_PAIRS = ["BTC", "ETH", "SOL"] as const;

function makeFallbackRows(): AssetRow[] {
  return DEFAULT_BINANCE_SYMBOLS.map((symbol, idx) => ({
    symbol,
    name: BINANCE_NAMES[symbol] ?? symbol,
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

function sortByPopularity(rows: AssetRow[]): AssetRow[] {
  return [...rows].sort((a, b) => {
    const rankA = CANONICAL_SYMBOL_RANK[a.symbol] ?? 999;
    const rankB = CANONICAL_SYMBOL_RANK[b.symbol] ?? 999;
    if (rankA !== rankB) return rankA - rankB;
    return (b.market_cap ?? 0) - (a.market_cap ?? 0);
  });
}

function buildSparkGeometry(values: number[], width = 360, height = 116) {
  if (values.length < 2) {
    return { line: "", area: "", lastX: width, lastY: height / 2 };
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const padY = 10;
  const usableH = height - padY * 2;
  const pts = values.map((v, idx) => {
    const x = (idx / (values.length - 1)) * width;
    const y = padY + (1 - (v - min) / span) * usableH;
    return { x, y };
  });
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  const area = `${line} L${width},${height} L0,${height} Z`;
  return { line, area, lastX: last.x, lastY: last.y };
}

export default function HomePage() {
  const [overview, setOverview] = useState<MarketOverview | null>(null);
  const [tab, setTab] = useState<(typeof HOME_TABS)[number]>("hot");
  const [heroPair, setHeroPair] = useState<(typeof HERO_PAIRS)[number]>("BTC");
  const [heroCloses, setHeroCloses] = useState<number[]>([]);
  const [baseAssets, setBaseAssets] = useState<AssetRow[]>([]);
  const [restTickers, setRestTickers] = useState<Record<string, BinanceLiveTicker>>({});
  const [news, setNews] = useState<NewsOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, rows, newsPage] = await Promise.all([
        marketApi.overview(10).catch(() => null),
        marketApi.assets("hot", 20).catch(() => []),
        marketApi.news({ limit: 4, offset: 0 }).catch(() => ({ items: [], total: 0, limit: 4, offset: 0 })),
      ]);
      setOverview(ov);
      const sourceRows =
        Array.isArray(rows) && rows.length > 0
          ? rows
          : ov?.assets && ov.assets.length > 0
          ? ov.assets
          : makeFallbackRows();
      setBaseAssets(sourceRows);
      setNews(newsPage.items);

      const syms = sourceRows.map((r) => baseSymbolFromPair(r.symbol));
      const initialTickers = await fetchBinanceTickers24h(syms).catch(() => ({}));
      setRestTickers(initialTickers);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Failed to load market data"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let active = true;
    void fetchBinanceKlines(heroPair, "15m", 32)
      .then((klines) => {
        if (active) setHeroCloses(klines.map((k) => k.c));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [heroPair]);

  const trackedSymbols = useMemo(() => {
    const syms = baseAssets.map((a) => baseSymbolFromPair(a.symbol));
    return syms.length > 0 ? syms : [...DEFAULT_BINANCE_SYMBOLS];
  }, [baseAssets]);

  const { tickers: wsTickers, status: binanceWsStatus } = useBinanceTickers(trackedSymbols);

  const mergedAssets = useMemo(() => {
    const rows = baseAssets.length > 0 ? baseAssets : makeFallbackRows();
    const mapped = rows.map((row) => {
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
    return sortByPopularity(mapped);
  }, [baseAssets, restTickers, wsTickers]);

  const tableAssets = useMemo(() => {
    const copy = [...mergedAssets];
    if (tab === "gainers") {
      copy.sort((a, b) => (b.change_24h_pct ?? -Infinity) - (a.change_24h_pct ?? -Infinity));
    } else if (tab === "losers") {
      copy.sort((a, b) => (a.change_24h_pct ?? Infinity) - (b.change_24h_pct ?? Infinity));
    } else if (tab === "volume") {
      copy.sort((a, b) => (b.volume_24h ?? 0) - (a.volume_24h ?? 0));
    }
    return copy.slice(0, 12);
  }, [mergedAssets, tab]);

  const heroAsset = mergedAssets.find((a) => a.symbol === heroPair);
  const heroLiveTicker = wsTickers[heroPair] ?? restTickers[heroPair];
  const heroPrice = heroLiveTicker?.price ?? heroAsset?.price;
  const heroChange = heroLiveTicker?.change24hPct ?? heroAsset?.change_24h_pct ?? 0;
  const heroHigh = heroLiveTicker?.high24h ?? heroAsset?.high_24h;
  const heroLow = heroLiveTicker?.low24h ?? heroAsset?.low_24h;
  const heroVol = heroLiveTicker?.volume24h ?? heroAsset?.volume_24h;

  const sparkValues = useMemo(() => {
    if (heroCloses.length === 0) return [];
    if (typeof heroPrice === "number" && heroPrice > 0) {
      return [...heroCloses.slice(0, -1), heroPrice];
    }
    return heroCloses;
  }, [heroCloses, heroPrice]);

  const spark = useMemo(() => buildSparkGeometry(sparkValues), [sparkValues]);
  const rangePct =
    typeof heroPrice === "number" &&
    typeof heroLow === "number" &&
    typeof heroHigh === "number" &&
    heroHigh > heroLow
      ? Math.min(100, Math.max(0, ((heroPrice - heroLow) / (heroHigh - heroLow)) * 100))
      : 50;

  return (
    <AppShell title="QuantaChain">
      <div className="space-y-16">
        {/* Simpleprog-style Split Hero (No Tables) */}
        <section className="grid items-center gap-10 pt-4 lg:grid-cols-12 lg:gap-12 lg:pt-8">
          <div className="space-y-6 lg:col-span-7">
            <div className="sp-kicker flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" aria-hidden="true" />
              <span>Real-Time Crypto Intelligence</span>
            </div>

            <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-[-0.045em] text-[var(--text-primary)] sm:text-6xl">
              Track, Analyze &amp; Simulate{" "}
              <span className="block text-[var(--accent-text)]">Crypto Markets</span>
            </h1>

            <p className="max-w-xl text-base leading-[1.75] text-[var(--text-secondary)]">
              Live Binance spot streams, multi-source data aggregation, Ethereum whale flow tracking, 24-hour
              volatility forecasting, and simulated spot execution in one workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/auth/register" className="sp-btn-primary px-5 py-3 text-sm">
                Get Started
              </Link>
              <Link href="/markets" className="sp-btn-secondary px-5 py-3 text-sm">
                Explore Markets
              </Link>
            </div>

            {overview && (
              <div className="sp-mono flex flex-wrap gap-8 border-t border-[var(--border-subtle)] pt-6 tabular-nums">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">Global Market Cap</div>
                  <div className="mt-1.5 text-lg font-semibold text-[var(--text-primary)]">
                    {formatUsdCompact(overview.pulse.total_market_cap_usd)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">24h Spot Volume</div>
                  <div className="mt-1.5 text-lg font-semibold text-[var(--text-primary)]">
                    {formatUsdCompact(overview.pulse.total_volume_24h_usd)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">BTC Dominance</div>
                  <div className="mt-1.5 text-lg font-semibold text-[var(--accent-text)]">
                    {overview.pulse.btc_dominance_pct?.toFixed(1) ?? "-"}%
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Live Market Pulse Visual Card */}
          <div className="lg:col-span-5">
            <div className="sp-card p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1 rounded-[12px] bg-[var(--bg-rail)] p-1">
                  {HERO_PAIRS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setHeroPair(p)}
                      className={`sp-mono rounded-[9px] px-3 py-1 text-xs font-semibold transition-colors ${
                        heroPair === p
                          ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <span className="sp-pill inline-flex items-center gap-1.5 border border-[var(--border-subtle)] bg-[var(--bg-rail)] px-2.5 py-1 text-[10px] text-[var(--text-secondary)]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      binanceWsStatus === "live" ? "bg-[var(--accent-primary)] animate-pulse" : "bg-[var(--text-muted)]"
                    }`}
                  />
                  {binanceWsStatus === "live" ? "Binance WS" : "Connecting"}
                </span>
              </div>

              <div className="mt-5 flex items-baseline justify-between gap-3">
                <div>
                  <div className="sp-kicker">{BINANCE_NAMES[heroPair] ?? heroPair} Spot</div>
                  <div className="font-display sp-mono mt-1 text-3xl font-bold tabular-nums text-[var(--text-primary)]">
                    {formatCurrency(heroPrice)}
                  </div>
                </div>
                <span
                  className={`sp-pill px-3 py-1 text-xs font-semibold tabular-nums ${
                    heroChange >= 0
                      ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "bg-[var(--danger-soft)] text-[var(--danger)]"
                  }`}
                >
                  {formatPercent(heroChange)}
                </span>
              </div>

              <div className="mt-5 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3">
                {spark.line ? (
                  <svg viewBox="0 0 360 116" className="h-28 w-full overflow-visible" aria-hidden="true">
                    <defs>
                      <linearGradient id="heroSparkFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path d={spark.area} fill="url(#heroSparkFill)" />
                    <path
                      d={spark.line}
                      fill="none"
                      stroke="var(--accent-primary)"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                    <circle cx={spark.lastX} cy={spark.lastY} r="4" fill="var(--accent-text)" />
                  </svg>
                ) : (
                  <div className="sp-mono flex h-28 items-center justify-center text-xs text-[var(--text-muted)]">
                    Loading live 15m curve…
                  </div>
                )}
              </div>

              <div className="sp-mono mt-4 space-y-1.5 text-[11px] tabular-nums">
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>24h Low: {formatCurrency(heroLow)}</span>
                  <span>24h High: {formatCurrency(heroHigh)}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-rail)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent-primary)] transition-all"
                    style={{ width: `${rangePct}%` }}
                  />
                </div>
              </div>

              <div className="sp-mono mt-5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 text-xs">
                <span className="text-[var(--text-muted)]">24h Vol: {formatUsdCompact(heroVol)}</span>
                <Link
                  href={`/markets?symbol=${encodeURIComponent(heroPair)}`}
                  className="font-medium text-[var(--accent-text)] hover:underline"
                >
                  Open Chart &rarr;
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width Live Spot Markets Table */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <div className="sp-kicker">Live Binance Feed</div>
                <h2 className="font-display mt-1 text-2xl font-bold text-[var(--text-primary)]">
                  Today&apos;s Crypto Prices
                </h2>
              </div>
              <div className="flex gap-1 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-1">
                {HOME_TABS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`rounded-[9px] px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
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
            <Link href="/markets" className="sp-mono text-xs font-medium text-[var(--accent-text)] hover:underline">
              Full Chart &amp; Order Book &rsaquo;
            </Link>
          </div>

          <div className="sp-card overflow-x-auto p-2">
            {loading ? (
              <div className="p-4">
                <DataState state="loading" title="Loading markets…" />
              </div>
            ) : error ? (
              <div className="p-4">
                <DataState
                  state={error.isOffline ? "disconnected" : "failed"}
                  message={error.message}
                  onRetry={() => void load()}
                />
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="sp-mono border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">24h Change</th>
                    <th className="px-4 py-3">24h Volume</th>
                    <th className="px-4 py-3">Market Cap</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                  {tableAssets.map((a) => (
                    <tr key={a.symbol} className="transition-colors hover:bg-[var(--accent-soft)]/30">
                      <td className="px-4 py-3.5">
                        <Link href={`/markets?symbol=${encodeURIComponent(a.symbol)}`} className="hover:text-[var(--accent-text)]">
                          <span className="font-semibold text-[var(--text-primary)]">{a.symbol}</span>
                          <span className="ml-2 text-[var(--text-muted)]">{a.name}</span>
                        </Link>
                      </td>
                      <td className="sp-mono px-4 py-3.5 font-medium">{formatCurrency(a.price)}</td>
                      <td
                        className={`sp-mono px-4 py-3.5 font-medium ${
                          (a.change_24h_pct ?? 0) >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"
                        }`}
                      >
                        {formatPercent(a.change_24h_pct)}
                      </td>
                      <td className="sp-mono px-4 py-3.5 text-[var(--text-secondary)]">{formatUsdCompact(a.volume_24h)}</td>
                      <td className="sp-mono px-4 py-3.5 text-[var(--text-secondary)]">{formatUsdCompact(a.market_cap)}</td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          href={`/trading?symbol=${encodeURIComponent(a.symbol)}`}
                          className="sp-pill bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-text)] hover:opacity-85"
                        >
                          Trade
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Simpleprog 3-Column Platform Cards */}
        <section className="grid gap-5 md:grid-cols-3">
          <div className="sp-card sp-card-hover flex flex-col justify-between p-6">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="sp-kicker">Market Intelligence</span>
                <span className="sp-pill bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] text-[var(--accent-text)]">
                  multi-source
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">Market &amp; On-Chain Feeds</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                Browser-direct Binance WebSocket streams paired with CoinGecko metrics, RSS/NewsAPI aggregation, and
                Ethereum whale flow tracking.
              </p>
            </div>
            <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
              <Link href="/markets" className="sp-mono text-xs font-medium text-[var(--accent-text)] hover:underline">
                Open Markets &rarr;
              </Link>
            </div>
          </div>

          <div className="sp-card sp-card-hover flex flex-col justify-between p-6">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="sp-kicker">Paper Trading</span>
                <span className="sp-pill bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] text-[var(--accent-text)]">
                  real-time
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">Spot Trading Terminal</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                Real-time TradingView candlesticks with EMA/SMA/Bollinger overlays, live order book depth, and simulated
                spot execution.
              </p>
            </div>
            <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
              <Link href="/trading" className="sp-mono text-xs font-medium text-[var(--accent-text)] hover:underline">
                Open Trading &rarr;
              </Link>
            </div>
          </div>

          <div className="sp-card sp-card-hover flex flex-col justify-between p-6">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="sp-kicker">Security &amp; Account</span>
                <span className="sp-pill bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] text-[var(--accent-text)]">
                  mfa + rbac
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">Auth &amp; API Controls</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                JWT + TOTP multi-factor authentication, session revocation, scoped API keys, and role-based system
                monitoring.
              </p>
            </div>
            <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
              <Link href="/settings" className="sp-mono text-xs font-medium text-[var(--accent-text)] hover:underline">
                Account &amp; Security &rarr;
              </Link>
            </div>
          </div>
        </section>

        {/* Latest Market News Grid */}
        {news.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="sp-kicker">Aggregated Headlines</div>
                <h2 className="font-display mt-1 text-2xl font-bold text-[var(--text-primary)]">Latest Market News</h2>
              </div>
              <Link href="/sentiment" className="sp-mono text-xs font-medium text-[var(--accent-text)] hover:underline">
                All News &amp; Sentiment &rsaquo;
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {news.map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="sp-card sp-card-hover block p-5"
                >
                  <div className="sp-mono text-[10px] uppercase tracking-wider text-[var(--accent-text)]">
                    {cleanSourceName(item.source_name)}
                  </div>
                  <div className="mt-1.5 line-clamp-2 text-sm font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </div>
                  <div className="sp-mono mt-2 text-[11px] text-[var(--text-muted)]">
                    {formatUtcDate(item.published_at)}
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
