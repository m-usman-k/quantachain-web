"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, ConfirmDialog, DataState, SimulationBanner } from "@/components/ui/Primitives";
import { CandlestickChart } from "@/components/charts/CandlestickChart";
import { marketApi, type CandleOut, type MarketDepthOut } from "@/modules/market/api";
import {
  tradingApi,
  type FillOut,
  type OrderOut,
  type PortfolioHistoryPoint,
  type PortfolioOut,
  type TradingCapabilities,
} from "@/modules/trading/api";
import { ApiError } from "@/lib/api-client";
import {
  baseSymbolFromPair,
  fetchBinanceDepth,
  fetchBinanceKlines,
  useBinanceDepth,
  useBinanceKline,
  useBinanceTickers,
} from "@/lib/binance";
import { formatCompact, formatCurrency, formatNumber, formatPercent, formatUtcDate, isQuoteStale } from "@/lib/format";
import { validatePaperOrder } from "@/lib/validators";

const INTERVALS = ["1m", "5m", "15m", "1h", "4h", "1d"] as const;
const TRADING_PAIRS = ["BTC", "ETH"] as const;

export default function TradingPage() {
  const [capabilities, setCapabilities] = useState<TradingCapabilities | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioOut | null>(null);
  const [history, setHistory] = useState<PortfolioHistoryPoint[]>([]);
  const [orders, setOrders] = useState<OrderOut[]>([]);
  const [fills, setFills] = useState<FillOut[]>([]);
  const [candles, setCandles] = useState<CandleOut[]>([]);
  const [initialDepth, setInitialDepth] = useState<MarketDepthOut | null>(null);
  const [interval, setInterval] = useState<(typeof INTERVALS)[number]>("1h");
  const [bottomTab, setBottomTab] = useState<"positions" | "orders" | "fills" | "equity">("positions");
  const [symbol, setSymbol] = useState<"BTC" | "ETH">("BTC");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [orderType, setOrderType] = useState<"market" | "limit" | "stop_loss">("market");
  const [quantity, setQuantity] = useState("0.01");
  const [limitPrice, setLimitPrice] = useState("");
  const [stopPrice, setStopPrice] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [pendingClientOrderId, setPendingClientOrderId] = useState<string | null>(null);
  const [orderValidationError, setOrderValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (typeof window !== "undefined") {
      const param = new URLSearchParams(window.location.search).get("symbol");
      if (param) {
        const cleaned = baseSymbolFromPair(param);
        if (cleaned === "BTC" || cleaned === "ETH") {
          setSymbol(cleaned);
        }
      }
    }
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const loadMarket = useCallback(async () => {
    const [cRows, dRes] = await Promise.all([
      fetchBinanceKlines(symbol, interval, 150).catch(async () => {
        const fallback = await marketApi.candles(symbol, interval, 120).catch(() => ({ candles: [] }));
        return fallback.candles ?? [];
      }),
      fetchBinanceDepth(symbol, 20).catch(() => marketApi.depth(symbol).catch(() => null)),
    ]);
    setCandles(cRows);
    setInitialDepth(dRes);
  }, [symbol, interval]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cap, pf, hist, ordPage, fillPage] = await Promise.all([
        tradingApi.mode().catch(() => null),
        tradingApi.portfolio(),
        tradingApi.portfolioHistory().catch(() => ({ points: [] })),
        tradingApi.orders(20, 0),
        tradingApi.fills(20, 0),
      ]);
      setCapabilities(cap);
      setPortfolio(pf);
      setHistory(hist.points ?? []);
      setOrders(ordPage.items);
      setFills(fillPage.items);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Sign in to access paper trading."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadMarket();
  }, [loadMarket]);

  const { liveCandle, status: klineWsStatus, lastEventAt: klineEventAt } = useBinanceKline(symbol, interval);
  const { depth: wsDepth } = useBinanceDepth(symbol, 20);
  const { tickers: wsTickers, lastEventAt: tickerEventAt } = useBinanceTickers([...TRADING_PAIRS]);

  const depth = wsDepth ?? initialDepth;
  const activeQuoteAt = klineEventAt ?? tickerEventAt ?? portfolio?.updated_at;
  const quoteStale = activeQuoteAt ? isQuoteStale(activeQuoteAt, nowMs) : true;
  const activePosition = portfolio?.positions.find((p) => p.symbol === symbol);
  const latestCandle = liveCandle ?? candles[candles.length - 1];
  const lastPrice =
    liveCandle?.c ?? wsTickers[symbol]?.price ?? depth?.mid ?? latestCandle?.c ?? activePosition?.current_price;

  const handlePercentPreset = (pct: number) => {
    if (!portfolio) return;
    if (side === "sell" && activePosition) {
      setQuantity((activePosition.quantity * pct).toFixed(6).replace(/\.?0+$/, ""));
    } else if (side === "buy") {
      const refPrice = limitPrice ? Number(limitPrice) : lastPrice;
      if (refPrice && refPrice > 0) {
        setQuantity(((portfolio.cash * pct) / refPrice).toFixed(6).replace(/\.?0+$/, ""));
      }
    }
  };

  const handleOpenReview = () => {
    const check = validatePaperOrder({
      side,
      type: orderType,
      quantity: Number(quantity),
      limitPrice: limitPrice ? Number(limitPrice) : undefined,
      stopPrice: stopPrice ? Number(stopPrice) : undefined,
      availableCash: portfolio?.cash ?? 0,
      availablePositionQty: activePosition?.quantity ?? 0,
      referencePrice: lastPrice ?? null,
    });
    if (!check.valid) {
      setOrderValidationError(check.error);
      return;
    }
    setOrderValidationError(null);
    setPendingClientOrderId((prev) => prev || `qc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
    setReviewOpen(true);
  };

  const handleConfirmOrder = async () => {
    setSubmitting(true);
    setFeedback(null);
    try {
      const clientOrderId =
        pendingClientOrderId || `qc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await tradingApi.createOrder({
        symbol,
        side,
        type: orderType,
        quantity: Number(quantity),
        price: orderType === "limit" && limitPrice ? Number(limitPrice) : undefined,
        stop_price: orderType === "stop_loss" && stopPrice ? Number(stopPrice) : undefined,
        mode: "paper",
        client_order_id: clientOrderId,
      });
      setFeedback(`Paper order ${res.status}: ${res.side.toUpperCase()} ${res.quantity} ${res.symbol}`);
      setPendingClientOrderId(null);
      setReviewOpen(false);
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setFeedback("Duplicate order request reconciled.");
        setPendingClientOrderId(null);
        setReviewOpen(false);
        await load();
      } else {
        setFeedback(err instanceof ApiError ? err.message : "Order submission failed.");
        setReviewOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      await tradingApi.cancelOrder(orderId);
      await load();
    } catch (err) {
      setFeedback(err instanceof ApiError ? err.message : "Unable to cancel order.");
    }
  };

  const handleReset = async () => {
    setSubmitting(true);
    try {
      await tradingApi.resetPaper();
      setResetOpen(false);
      setFeedback("Paper account reset to starting virtual balance.");
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const maxAskAmt = Math.max(...(depth?.asks.slice(0, 7).map((a) => a.amount) ?? [1]), 0.0001);
  const maxBidAmt = Math.max(...(depth?.bids.slice(0, 7).map((b) => b.amount) ?? [1]), 0.0001);

  return (
    <AppShell title="Spot Paper Trading">
      <div className="space-y-4">
        <SimulationBanner />

        {feedback && (
          <div role="status" className="rounded border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-4 py-2 text-xs text-[var(--accent-text)]">
            {feedback}
          </div>
        )}

        {/* Pair Ticker + Virtual Equity Summary Bar */}
        <div className="sp-card flex flex-wrap items-center justify-between gap-4 px-5 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-5">
            <div className="flex gap-1">
              {TRADING_PAIRS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSymbol(s)}
                  className={`rounded px-3 py-1 font-bold ${
                    symbol === s
                      ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                      : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                  }`}
                >
                  {s}/USDT
                </button>
              ))}
            </div>
            <span className="tabular-nums text-base font-bold text-[var(--accent-text)]">
              {formatCurrency(lastPrice)}
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              {klineWsStatus === "live" ? "Binance Live" : "Connecting"}
            </span>
          </div>

          {portfolio && (
            <div className="flex flex-wrap items-center gap-5 tabular-nums">
              <div>
                <span className="text-[var(--text-muted)]">Equity: </span>
                <strong>{formatCurrency(portfolio.equity)}</strong>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Cash: </span>
                <strong>{formatCurrency(portfolio.cash)}</strong>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Unrealised: </span>
                <strong className={portfolio.unrealized_pnl >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}>
                  {formatCurrency(portfolio.unrealized_pnl)}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => setResetOpen(true)}
                className="sp-btn-secondary px-3 py-1.5 text-[11px]"
              >
                Reset Balance
              </button>
            </div>
          )}
        </div>

        {/* 3-Column Binance Spot Terminal: Order Book (3) | Candlestick Chart (6) | Order Ticket (3) */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <Card title="Order Book" subtitle={depth ? `${depth.pair} · ${depth.source}` : undefined}>
              {!depth ? (
                <DataState state="empty" title="Order book unavailable" />
              ) : (
                <div className="space-y-1 text-[11px] tabular-nums">
                  <div className="grid grid-cols-3 text-[var(--text-muted)]">
                    <span>Price</span>
                    <span className="text-right">Size</span>
                    <span className="text-right">Total</span>
                  </div>
                  <div className="space-y-0.5">
                    {depth.asks
                      .slice(0, 7)
                      .reverse()
                      .map((a, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            if (orderType === "limit") setLimitPrice(String(a.price));
                          }}
                          className="relative grid w-full grid-cols-3 px-1 py-0.5 text-left hover:bg-[var(--bg-hover)]/40"
                        >
                          <span
                            className="pointer-events-none absolute inset-y-0 right-0 bg-[var(--danger-soft)]"
                            style={{ width: `${Math.min(100, (a.amount / maxAskAmt) * 100)}%` }}
                          />
                          <span className="relative text-[var(--danger)]">{formatCurrency(a.price)}</span>
                          <span className="relative text-right">{a.amount.toFixed(4)}</span>
                          <span className="relative text-right text-[var(--text-muted)]">{formatCompact(a.price * a.amount)}</span>
                        </button>
                      ))}
                  </div>
                  <div className="border-y border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-1 text-center font-bold text-[var(--accent-text)]">
                    {formatCurrency(lastPrice)}
                  </div>
                  <div className="space-y-0.5">
                    {depth.bids.slice(0, 7).map((b, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          if (orderType === "limit") setLimitPrice(String(b.price));
                        }}
                        className="relative grid w-full grid-cols-3 px-1 py-0.5 text-left hover:bg-[var(--bg-hover)]/40"
                      >
                        <span
                          className="pointer-events-none absolute inset-y-0 right-0 bg-[var(--accent-soft)]"
                          style={{ width: `${Math.min(100, (b.amount / maxBidAmt) * 100)}%` }}
                        />
                        <span className="relative text-[var(--accent-text)]">{formatCurrency(b.price)}</span>
                        <span className="relative text-right">{b.amount.toFixed(4)}</span>
                        <span className="relative text-right text-[var(--text-muted)]">{formatCompact(b.price * b.amount)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          </div>

          <div className="lg:col-span-6">
            <Card
              title={`${symbol}/USDT`}
              action={
                <div className="flex gap-1 rounded bg-[var(--bg-elevated)] p-0.5">
                  {INTERVALS.map((iv) => (
                    <button
                      key={iv}
                      type="button"
                      onClick={() => setInterval(iv)}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                        interval === iv ? "bg-[var(--bg-hover)] text-[var(--accent-text)]" : "text-[var(--text-muted)]"
                      }`}
                    >
                      {iv}
                    </button>
                  ))}
                </div>
              }
            >
              {candles.length === 0 ? (
                <DataState state="empty" title="No candles loaded" />
              ) : (
                <CandlestickChart candles={candles} liveCandle={liveCandle} height={340} />
              )}
            </Card>
          </div>

          <div className="lg:col-span-3">
            <Card
              title="Spot Order"
              subtitle={capabilities ? `Fee ${(capabilities.paper_fee_rate * 100).toFixed(2)}%` : undefined}
            >
              {loading ? (
                <DataState state="loading" title="Loading account…" />
              ) : error ? (
                <DataState
                  state={error.isOffline ? "disconnected" : "failed"}
                  title={error.status === 401 ? "Sign in to trade" : "Account unavailable"}
                  message={error.message}
                  onRetry={() => void load()}
                />
              ) : (
                <div className="space-y-3 text-xs">
                  {quoteStale && (
                    <DataState
                      state="stale"
                      title="Quote older than 5s"
                      onRetry={() => void load()}
                    />
                  )}

                  <div className="grid grid-cols-2 gap-1 rounded bg-[var(--bg-elevated)] p-1">
                    <button
                      type="button"
                      onClick={() => setSide("buy")}
                      className={`rounded py-1.5 font-bold uppercase ${
                        side === "buy"
                          ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      Buy
                    </button>
                    <button
                      type="button"
                      onClick={() => setSide("sell")}
                      className={`rounded py-1.5 font-bold uppercase ${
                        side === "sell" ? "bg-[var(--danger)] text-white" : "text-[var(--text-muted)]"
                      }`}
                    >
                      Sell
                    </button>
                  </div>

                  <div className="flex gap-3 border-b border-[var(--border-subtle)]">
                    {(
                      [
                        { id: "market", label: "Market" },
                        { id: "limit", label: "Limit" },
                        { id: "stop_loss", label: "Stop-Loss" },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setOrderType(t.id)}
                        className={`border-b-2 pb-1.5 text-[11px] font-medium ${
                          orderType === t.id
                            ? "border-[var(--accent-primary)] text-[var(--accent-text)]"
                            : "border-transparent text-[var(--text-muted)]"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                    <span>Avbl</span>
                    <span className="tabular-nums text-[var(--text-primary)]">
                      {side === "buy"
                        ? `${formatCurrency(portfolio?.cash)} USDT`
                        : `${formatNumber(activePosition?.quantity ?? 0, 6)} ${symbol}`}
                    </span>
                  </div>

                  {orderType === "limit" && (
                    <div>
                      <label htmlFor="limit-price" className="block text-[11px] text-[var(--text-muted)]">
                        Price (USDT)
                      </label>
                      <input
                        id="limit-price"
                        type="number"
                        step="any"
                        value={limitPrice}
                        onChange={(e) => setLimitPrice(e.target.value)}
                        className="mt-1 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-rail)] px-3 py-2 tabular-nums"
                      />
                    </div>
                  )}

                  {orderType === "stop_loss" && (
                    <div>
                      <label htmlFor="stop-price" className="block text-[11px] text-[var(--text-muted)]">
                        Stop Price (USDT)
                      </label>
                      <input
                        id="stop-price"
                        type="number"
                        step="any"
                        value={stopPrice}
                        onChange={(e) => setStopPrice(e.target.value)}
                        className="mt-1 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-rail)] px-3 py-2 tabular-nums"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="order-qty" className="block text-[11px] text-[var(--text-muted)]">
                      Amount ({symbol})
                    </label>
                    <input
                      id="order-qty"
                      type="number"
                      step="any"
                      min="0.0001"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="mt-1 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-rail)] px-3 py-2 tabular-nums"
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-1">
                    {[0.25, 0.5, 0.75, 1].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => handlePercentPreset(pct)}
                        className="rounded bg-[var(--bg-elevated)] py-1 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                      >
                        {pct * 100}%
                      </button>
                    ))}
                  </div>

                  {orderValidationError && (
                    <p role="alert" className="text-[11px] text-[var(--danger)]">
                      {orderValidationError}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={orderType === "market" && quoteStale}
                    onClick={handleOpenReview}
                    className={`w-full py-2.5 font-bold uppercase disabled:opacity-50 ${
                      side === "buy"
                        ? "sp-btn-primary"
                        : "rounded-[12px] bg-[var(--danger)] text-[#1a0b0e] hover:opacity-90"
                    }`}
                  >
                    {side} {symbol}
                  </button>
                </div>
              )}
            </Card>
          </div>
        </div>

        {/* Bottom Full-Width Tabbed Ledger */}
        {portfolio && (
          <Card
            action={
              <div className="flex gap-4 border-b border-[var(--border-subtle)] text-xs">
                {(["positions", "orders", "fills", "equity"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setBottomTab(t)}
                    className={`border-b-2 pb-1.5 font-semibold capitalize ${
                      bottomTab === t
                        ? "border-[var(--accent-primary)] text-[var(--accent-text)]"
                        : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            }
          >
            {bottomTab === "positions" && (
              portfolio.positions.length === 0 ? (
                <DataState state="empty" title="No open virtual positions" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <tr>
                        <th className="py-2 pr-3">Symbol</th>
                        <th className="py-2 pr-3">Qty</th>
                        <th className="py-2 pr-3">Avg Entry</th>
                        <th className="py-2 pr-3">Market Value</th>
                        <th className="py-2">Unrealised PnL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                      {portfolio.positions.map((pos) => (
                        <tr key={pos.symbol}>
                          <td className="py-2 pr-3 font-semibold">{pos.symbol}</td>
                          <td className="py-2 pr-3">{formatNumber(pos.quantity, 4)}</td>
                          <td className="py-2 pr-3">{formatCurrency(pos.avg_entry_price)}</td>
                          <td className="py-2 pr-3">{formatCurrency(pos.market_value)}</td>
                          <td className={`py-2 ${pos.unrealized_pnl >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}`}>
                            {formatCurrency(pos.unrealized_pnl)} ({formatPercent(pos.unrealized_pnl_pct)})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}

            {bottomTab === "orders" && (
              orders.length === 0 ? (
                <DataState state="empty" title="No paper orders recorded yet" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <tr>
                        <th className="py-2 pr-3">Pair</th>
                        <th className="py-2 pr-3">Side / Type</th>
                        <th className="py-2 pr-3">Qty</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                      {orders.map((ord) => (
                        <tr key={ord.id}>
                          <td className="py-2 pr-3 font-semibold">{ord.pair}</td>
                          <td className="py-2 pr-3 uppercase">
                            <span className={ord.side === "buy" ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}>
                              {ord.side}
                            </span>{" "}
                            · {ord.type}
                          </td>
                          <td className="py-2 pr-3">{formatNumber(ord.quantity, 4)}</td>
                          <td className="py-2 pr-3">
                            <Badge tone={ord.status === "filled" ? "success" : "neutral"}>{ord.status}</Badge>
                          </td>
                          <td className="py-2">
                            {["open", "pending", "working"].includes(ord.status) ? (
                              <button
                                type="button"
                                onClick={() => void handleCancelOrder(ord.id)}
                                className="text-[var(--danger)] hover:underline"
                              >
                                Cancel
                              </button>
                            ) : (
                              <span className="text-[var(--text-muted)]">{formatUtcDate(ord.created_at)}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}

            {bottomTab === "fills" && (
              fills.length === 0 ? (
                <DataState state="empty" title="No fills recorded yet" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <tr>
                        <th className="py-2 pr-3">Symbol</th>
                        <th className="py-2 pr-3">Qty @ Price</th>
                        <th className="py-2 pr-3">Notional</th>
                        <th className="py-2 pr-3">Fee</th>
                        <th className="py-2">Realised PnL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                      {fills.map((f) => (
                        <tr key={f.id}>
                          <td className="py-2 pr-3 font-semibold uppercase">
                            <span className={f.side === "buy" ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}>
                              {f.side}
                            </span>{" "}
                            {f.symbol}
                          </td>
                          <td className="py-2 pr-3">
                            {formatNumber(f.quantity, 4)} @ {formatCurrency(f.price)}
                          </td>
                          <td className="py-2 pr-3">{formatCurrency(f.notional)}</td>
                          <td className="py-2 pr-3">{formatCurrency(f.fee)}</td>
                          <td className="py-2">{formatCurrency(f.realized_pnl)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}

            {bottomTab === "equity" && (
              history.length === 0 ? (
                <DataState state="empty" title="No equity history yet" />
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={history}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                      <XAxis dataKey="ts" tickFormatter={(v) => String(v).slice(5, 16)} stroke="var(--text-muted)" fontSize={11} />
                      <YAxis domain={["auto", "auto"]} stroke="var(--text-muted)" fontSize={11} width={72} orientation="right" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--bg-elevated)",
                          borderColor: "var(--border-strong)",
                          fontSize: "12px",
                        }}
                      />
                      <Line type="monotone" dataKey="equity" stroke="#0ECB81" dot={false} strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )
            )}
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={reviewOpen}
        title="Confirm Paper Order"
        description="Virtual paper-trading order. No real funds or exchange orders are sent."
        confirmLabel="Confirm Order"
        loading={submitting}
        onConfirm={() => void handleConfirmOrder()}
        onCancel={() => setReviewOpen(false)}
      >
        <div className="space-y-1 rounded bg-[var(--bg-elevated)] p-3 text-xs">
          <div>
            Asset: <strong>{symbol}</strong> · Side: <strong className="uppercase">{side}</strong>
          </div>
          <div>
            Type: <strong className="uppercase">{orderType}</strong> · Quantity: <strong>{quantity}</strong>
          </div>
          <div>Quote evaluated at: {formatUtcDate(activeQuoteAt)}</div>
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={resetOpen}
        title="Reset Paper Trading Account?"
        description="This resets your virtual balance and clears open paper positions."
        confirmLabel="Reset Balance"
        danger
        loading={submitting}
        onConfirm={() => void handleReset()}
        onCancel={() => setResetOpen(false)}
      />
    </AppShell>
  );
}
