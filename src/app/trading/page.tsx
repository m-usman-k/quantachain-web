"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, ConfirmDialog, DataState, SimulationBanner } from "@/components/ui/Primitives";
import {
  tradingApi,
  type FillOut,
  type OrderOut,
  type PortfolioHistoryPoint,
  type PortfolioOut,
  type TradingCapabilities,
} from "@/modules/trading/api";
import { ApiError } from "@/lib/api-client";
import { formatCurrency, formatNumber, formatPercent, formatUtcDate, isQuoteStale } from "@/lib/format";
import { validatePaperOrder } from "@/lib/validators";

export default function TradingPage() {
  const [capabilities, setCapabilities] = useState<TradingCapabilities | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioOut | null>(null);
  const [history, setHistory] = useState<PortfolioHistoryPoint[]>([]);
  const [orders, setOrders] = useState<OrderOut[]>([]);
  const [fills, setFills] = useState<FillOut[]>([]);
  const [bottomTab, setBottomTab] = useState<"positions" | "orders" | "fills">("positions");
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
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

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
      setError(err instanceof ApiError ? err : new ApiError("Sign in to access your paper portfolio."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const quoteStale = portfolio ? isQuoteStale(portfolio.updated_at, nowMs) : true;
  const activePosition = portfolio?.positions.find((p) => p.symbol === symbol);

  const handlePercentPreset = (pct: number) => {
    if (!portfolio) return;
    if (side === "sell" && activePosition) {
      setQuantity((activePosition.quantity * pct).toFixed(6).replace(/\.?0+$/, ""));
    } else if (side === "buy") {
      const refPrice = limitPrice ? Number(limitPrice) : activePosition?.current_price;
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
      referencePrice: activePosition?.current_price ?? null,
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
        setFeedback("Duplicate order request reconciled — refreshing existing order state.");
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

  return (
    <AppShell
      title="Spot Paper Trading Terminal"
      subtitle="UI-09: Binance-style spot ticket, weighted-average cost PnL, and 5s stale-quote protection"
    >
      <div className="space-y-4">
        <SimulationBanner />

        {feedback && (
          <div role="status" className="rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-4 py-2.5 text-xs text-[var(--accent-text)]">
            {feedback}
          </div>
        )}

        {loading && <DataState state="loading" title="Loading virtual portfolio…" />}

        {!loading && error && (
          <DataState
            state={error.isOffline ? "disconnected" : "failed"}
            title={error.status === 401 ? "Sign in required for paper trading" : "Unable to load paper portfolio"}
            message={error.message}
            onRetry={() => void load()}
          />
        )}

        {!loading && !error && portfolio && (
          <>
            {/* KPI Bar */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card title="Virtual Equity" subtitle={`Valued: ${formatUtcDate(portfolio.updated_at)}`}>
                <div className="tabular-nums text-xl font-bold">{formatCurrency(portfolio.equity)}</div>
                <div className="mt-1 text-xs text-[var(--text-muted)]">Available Cash: {formatCurrency(portfolio.cash)}</div>
              </Card>
              <Card title="Unrealised PnL" subtitle="Weighted-average cost">
                <div
                  className={`tabular-nums text-xl font-bold ${
                    portfolio.unrealized_pnl >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"
                  }`}
                >
                  {formatCurrency(portfolio.unrealized_pnl)}
                </div>
              </Card>
              <Card title="Realised PnL" subtitle="Closed simulated fills">
                <div className="tabular-nums text-xl font-bold">{formatCurrency(portfolio.realized_pnl)}</div>
                <div className="mt-1 text-xs text-[var(--text-muted)]">Fees paid: {formatCurrency(portfolio.fees_paid)}</div>
              </Card>
              <Card
                title="Execution Policy"
                subtitle={capabilities ? `Fee: ${(capabilities.paper_fee_rate * 100).toFixed(2)}% · Slippage: ${capabilities.paper_slippage_bps} bps` : "Virtual spot"}
              >
                <button
                  type="button"
                  onClick={() => setResetOpen(true)}
                  className="rounded-md border border-[var(--danger)]/50 bg-[var(--danger-soft)] px-3 py-1.5 text-xs font-medium text-[var(--danger)] hover:opacity-90"
                >
                  Reset Paper Balance
                </button>
              </Card>
            </div>

            {/* Binance Terminal Grid: Left 8 Cols (Equity Chart + Tabbed Ledger) | Right 4 Cols (Order Ticket) */}
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                <Card title="Simulated Equity Curve" subtitle="Virtual portfolio equity over time">
                  {history.length === 0 ? (
                    <DataState state="empty" title="No equity history points yet" />
                  ) : (
                    <div className="h-60 w-full">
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
                  )}
                </Card>

                {/* Tabbed Bottom Ledger (Positions / Open Orders / Trade Fills) */}
                <Card
                  action={
                    <div className="flex gap-2 border-b border-[var(--border-subtle)] text-xs">
                      {(["positions", "orders", "fills"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setBottomTab(t)}
                          className={`border-b-2 pb-1.5 font-semibold capitalize transition-colors ${
                            bottomTab === t
                              ? "border-[var(--accent-primary)] text-[var(--accent-text)]"
                              : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {t} ({t === "positions" ? portfolio.positions.length : t === "orders" ? orders.length : fills.length})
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
                                <td
                                  className={`py-2 font-medium ${
                                    pos.unrealized_pnl >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"
                                  }`}
                                >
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
                                  <Badge tone={ord.status === "filled" ? "success" : "info"}>{ord.status}</Badge>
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
                </Card>
              </div>

              {/* Right 4 Cols: Binance Spot Order Ticket */}
              <div className="lg:col-span-4">
                <Card title="Spot Order Ticket" subtitle="FR9.2 & BR-09: Review & confirm required">
                  <div className="space-y-3.5 text-xs">
                    {quoteStale && (
                      <DataState
                        state="stale"
                        title="Quote older than 5 seconds"
                        message="BR-09: Refresh quote before submitting a simulated market fill."
                        onRetry={() => void load()}
                      />
                    )}

                    {/* Pair selector */}
                    <div className="grid grid-cols-2 gap-1.5 rounded-md bg-[var(--bg-elevated)] p-1">
                      {(["BTC", "ETH"] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSymbol(s)}
                          className={`rounded py-1.5 font-semibold ${
                            symbol === s
                              ? "bg-[var(--bg-hover)] text-[var(--accent-text)]"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          {s}/USDT
                        </button>
                      ))}
                    </div>

                    {/* Buy / Sell Segmented Control */}
                    <div className="grid grid-cols-2 gap-1.5 rounded-md bg-[var(--bg-elevated)] p-1">
                      <button
                        type="button"
                        onClick={() => setSide("buy")}
                        className={`rounded py-2 font-bold uppercase transition-colors ${
                          side === "buy"
                            ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        Buy {symbol}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSide("sell")}
                        className={`rounded py-2 font-bold uppercase transition-colors ${
                          side === "sell"
                            ? "bg-[var(--danger)] text-white"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        Sell {symbol}
                      </button>
                    </div>

                    {/* Order Type Underline Tabs */}
                    <div className="flex gap-4 border-b border-[var(--border-subtle)]">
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
                          className={`border-b-2 pb-1.5 font-medium ${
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
                          ? `${formatCurrency(portfolio.cash)} USDT`
                          : `${formatNumber(activePosition?.quantity ?? 0, 6)} ${symbol}`}
                      </span>
                    </div>

                    {orderType === "limit" && (
                      <div>
                        <label htmlFor="limit-price" className="block text-[var(--text-secondary)]">
                          Price (USDT)
                        </label>
                        <input
                          id="limit-price"
                          type="number"
                          step="any"
                          value={limitPrice}
                          onChange={(e) => setLimitPrice(e.target.value)}
                          className="mt-1 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 tabular-nums"
                        />
                      </div>
                    )}

                    {orderType === "stop_loss" && (
                      <div>
                        <label htmlFor="stop-price" className="block text-[var(--text-secondary)]">
                          Stop Trigger (USDT)
                        </label>
                        <input
                          id="stop-price"
                          type="number"
                          step="any"
                          value={stopPrice}
                          onChange={(e) => setStopPrice(e.target.value)}
                          className="mt-1 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 tabular-nums"
                        />
                      </div>
                    )}

                    <div>
                      <label htmlFor="order-qty" className="block text-[var(--text-secondary)]">
                        Amount ({symbol})
                      </label>
                      <input
                        id="order-qty"
                        type="number"
                        step="any"
                        min="0.0001"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 tabular-nums"
                      />
                    </div>

                    {/* 25% 50% 75% 100% Quick Presets */}
                    <div className="grid grid-cols-4 gap-1.5">
                      {[0.25, 0.5, 0.75, 1].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => handlePercentPreset(pct)}
                          className="rounded bg-[var(--bg-elevated)] py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                        >
                          {pct * 100}%
                        </button>
                      ))}
                    </div>

                    {orderValidationError && (
                      <p role="alert" className="text-xs text-[var(--danger)]">
                        {orderValidationError}
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={orderType === "market" && quoteStale}
                      onClick={handleOpenReview}
                      className={`w-full rounded-md py-2.5 font-bold uppercase transition-colors disabled:opacity-50 ${
                        side === "buy"
                          ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:bg-[var(--accent-hover)]"
                          : "bg-[var(--danger)] text-white hover:opacity-90"
                      }`}
                    >
                      Review {side} {symbol}
                    </button>
                  </div>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={reviewOpen}
        title="Review & Confirm Simulated Order"
        description="FR9.2: This is a virtual paper-trading order. No real funds or exchange orders are transmitted."
        confirmLabel="Confirm Paper Order"
        loading={submitting}
        onConfirm={() => void handleConfirmOrder()}
        onCancel={() => setReviewOpen(false)}
      >
        <div className="space-y-1 rounded-md bg-[var(--bg-elevated)] p-3 text-xs">
          <div>
            Asset: <strong>{symbol}</strong> · Side: <strong className="uppercase">{side}</strong>
          </div>
          <div>
            Type: <strong className="uppercase">{orderType}</strong> · Quantity: <strong>{quantity}</strong>
          </div>
          <div>Quote evaluated at: {formatUtcDate(portfolio?.updated_at)}</div>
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
