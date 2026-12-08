"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { DataState } from "@/components/ui/Primitives";
import { marketApi, type AssetRow, type MarketOverview, type NewsOut } from "@/modules/market/api";
import { ApiError } from "@/lib/api-client";
import { formatCompact, formatCurrency, formatPercent, formatUtcDate } from "@/lib/format";

const HOME_TABS = ["hot", "gainers", "losers", "volume"] as const;

export default function HomePage() {
  const [overview, setOverview] = useState<MarketOverview | null>(null);
  const [tab, setTab] = useState<(typeof HOME_TABS)[number]>("hot");
  const [tabAssets, setTabAssets] = useState<AssetRow[]>([]);
  const [news, setNews] = useState<NewsOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, rows, newsPage] = await Promise.all([
        marketApi.overview(10),
        marketApi.assets(tab, 12).catch(() => []),
        marketApi.news({ limit: 4, offset: 0 }).catch(() => ({ items: [], total: 0, limit: 4, offset: 0 })),
      ]);
      setOverview(ov);
      setTabAssets(Array.isArray(rows) ? rows : []);
      setNews(newsPage.items);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Failed to load market data"));
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    void load();
  }, [load]);

  const popularAssets = (overview?.assets ?? []).slice(0, 5);
  const tableAssets = tabAssets.length > 0 ? tabAssets : (overview?.assets ?? []);

  return (
    <AppShell title="QuantaChain">
      <div className="space-y-12">
        {/* Binance-style Split Hero Section */}
        <section className="grid items-start gap-8 pt-4 lg:grid-cols-12 lg:gap-12 lg:pt-8">
          <div className="space-y-6 lg:col-span-7">
            <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl sm:leading-[1.15]">
              Track, Analyze &amp; Simulate{" "}
              <span className="text-[var(--accent-text)]">Crypto Markets</span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              Real-time Binance spot feeds, Ethereum whale flow tracking, local news sentiment, 24-hour volatility
              forecasting, smart contract risk scanning, and simulated spot trading in one place.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/auth/register"
                className="rounded bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-hover)]"
              >
                Get Started
              </Link>
              <Link
                href="/markets"
                className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                Explore Markets
              </Link>
            </div>

            {overview && (
              <div className="flex flex-wrap gap-8 border-t border-[var(--border-subtle)] pt-6 tabular-nums">
                <div>
                  <div className="text-xs text-[var(--text-muted)]">Global Market Cap</div>
                  <div className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
                    {formatCompact(overview.pulse.total_market_cap_usd)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-muted)]">24h Spot Volume</div>
                  <div className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
                    {formatCompact(overview.pulse.total_volume_24h_usd)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-muted)]">BTC Dominance</div>
                  <div className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
                    {overview.pulse.btc_dominance_pct?.toFixed(1) ?? "—"}%
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Binance Popular Markets Panel + Latest News */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">Popular Markets</h2>
                <Link href="/markets" className="text-xs text-[var(--text-muted)] hover:text-[var(--accent-text)]">
                  View All &rsaquo;
                </Link>
              </div>

              {loading ? (
                <DataState state="loading" title="Loading markets…" />
              ) : error ? (
                <DataState
                  state={error.isOffline ? "disconnected" : "failed"}
                  message={error.message}
                  onRetry={() => void load()}
                />
              ) : popularAssets.length === 0 ? (
                <DataState state="empty" title="No market data" />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {popularAssets.map((a) => (
                    <Link
                      key={a.symbol}
                      href="/markets"
                      className="flex items-center justify-between py-2.5 text-xs hover:bg-[var(--bg-hover)]/40"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[10px] font-bold text-[var(--accent-text)]">
                          {a.symbol.slice(0, 3)}
                        </span>
                        <div>
                          <span className="font-semibold text-[var(--text-primary)]">{a.symbol}</span>
                          <span className="ml-1.5 text-[var(--text-muted)]">{a.name}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 tabular-nums">
                        <span className="font-medium text-[var(--text-primary)]">{formatCurrency(a.price)}</span>
                        <span
                          className={`w-16 text-right font-medium ${
                            (a.change_24h_pct ?? 0) >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"
                          }`}
                        >
                          {formatPercent(a.change_24h_pct)}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">Market News</h2>
                <Link href="/sentiment" className="text-xs text-[var(--text-muted)] hover:text-[var(--accent-text)]">
                  More &rsaquo;
                </Link>
              </div>
              {news.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No recent headlines ingested.</p>
              ) : (
                <div className="space-y-2.5">
                  {news.map((item) => (
                    <a
                      key={item.id}
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block text-xs text-[var(--text-secondary)] hover:text-[var(--accent-text)]"
                    >
                      <div className="line-clamp-1 font-medium text-[var(--text-primary)]">{item.title}</div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        {item.source_name} · {formatUtcDate(item.published_at)}
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Full-Width Spot Markets Table */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-6">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">Today&apos;s Crypto Prices</h2>
              <div className="flex gap-1">
                {HOME_TABS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`rounded px-3 py-1 text-xs font-medium capitalize ${
                      tab === t
                        ? "bg-[var(--bg-elevated)] text-[var(--accent-text)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <Link href="/markets" className="text-xs font-medium text-[var(--accent-text)] hover:underline">
              Full Chart &amp; Order Book &rsaquo;
            </Link>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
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
                  <tr key={a.symbol} className="hover:bg-[var(--bg-hover)]/60">
                    <td className="px-4 py-3">
                      <span className="font-semibold text-[var(--text-primary)]">{a.symbol}</span>
                      <span className="ml-2 text-[var(--text-muted)]">{a.name}</span>
                    </td>
                    <td className="px-4 py-3 font-medium">{formatCurrency(a.price)}</td>
                    <td
                      className={`px-4 py-3 font-medium ${
                        (a.change_24h_pct ?? 0) >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"
                      }`}
                    >
                      {formatPercent(a.change_24h_pct)}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{formatCompact(a.volume_24h)}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{formatCompact(a.market_cap)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link href="/trading" className="font-medium text-[var(--accent-text)] hover:underline">
                        Trade
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Clean 3-Column Platform Capabilities */}
        <section className="grid gap-8 border-t border-[var(--border-subtle)] pt-10 md:grid-cols-3">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">On-Chain &amp; Whale Tracking</h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
              Inspect large Ethereum transfers, exchange inflows/outflows, and wallet transfer clusters with explicit
              confirmation status.
            </p>
            <Link href="/onchain" className="mt-3 inline-block text-xs font-medium text-[var(--accent-text)] hover:underline">
              Open On-Chain &rsaquo;
            </Link>
          </div>
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">24h Volatility &amp; Sentiment</h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
              Compare realised volatility against EWMA, GARCH, and ensemble forecasts alongside timestamped news
              sentiment.
            </p>
            <Link href="/forecasts" className="mt-3 inline-block text-xs font-medium text-[var(--accent-text)] hover:underline">
              View Forecasts &rsaquo;
            </Link>
          </div>
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">Contract Risk &amp; Paper Trading</h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
              Scan Solidity contracts for known weaknesses, monitor DEX pairs, and test spot strategies with virtual
              balances.
            </p>
            <Link href="/trading" className="mt-3 inline-block text-xs font-medium text-[var(--accent-text)] hover:underline">
              Start Paper Trading &rsaquo;
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
