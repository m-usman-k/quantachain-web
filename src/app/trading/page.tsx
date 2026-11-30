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
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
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
      title="Paper Trading & Virtual Portfolio"
      subtitle="UI-09: Simulated spot execution, equity curve, weighted-average cost PnL, and 5s stale-quote block"
    >
      <div className="space-y-6">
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
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card title="Virtual Equity" subtitle={`Valued: ${formatUtcDate(portfolio.updated_at)}`}>
                <div className="tabular-nums text-2xl font-bold">{formatCurrency(portfolio.equity)}</div>
                <div className="mt-1 text-xs text-[var(--text-muted)]">
                  Cash: {formatCurrency(portfolio.cash)}
                </div>
              </Card>
              <Card title="Unrealised PnL" subtitle="Weighted-average cost basis">
                <div
                  className={`tabular-nums text-2xl font-bold ${
                    portfolio.unrealized_pnl >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"
                  }`}
                >
                  {formatCurrency(portfolio.unrealized_pnl)}
                </div>
              </Card>
              <Card title="Realised PnL" subtitle="Closed simulated fills">
                <div className="tabular-nums text-2xl font-bold">{formatCurrency(portfolio.realized_pnl)}</div>
                <div className="mt-1 text-xs text-[var(--text-muted)]">
                  Fees paid: {formatCurrency(portfolio.fees_paid)}
                </div>
              </Card>
              <Card
                title="Execution Policy"
                subtitle={capabilities ? `Fee: ${(capabilities.paper_fee_rate * 100).toFixed(2)}% · Slippage: ${capabilities.paper_slippage_bps} bps` : "Virtual spot"}
              >
                <button
                  type="button"
                  onClick={() => setResetOpen(true)}
                  className="rounded-lg border border-[var(--danger)]/50 bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger)] hover:opacity-90"
                >
                  Reset Paper Balance
                </button>
              </Card>
            </div>

            {history.length > 0 && (
              <Card title="Simulated Equity Curve" subtitle="Virtual portfolio equity over time">
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={history}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                      <XAxis dataKey="ts" tickFormatter={(v) => String(v).slice(5, 16)} stroke="var(--text-muted)" fontSize={11} />
                      <YAxis domain={["auto", "auto"]} stroke="var(--text-muted)" fontSize={11} width={72} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--bg-elevated)",
                          borderColor: "var(--border-strong)",
                          fontSize: "12px",
                        }}
                      />
                      <Line type="monotone" dataKey="equity" stroke="#10b981" dot={false} strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
              <Card title="Simulate Spot Order" subtitle="FR9.2 & BR-09: Review & confirm required">
                <div className="space-y-3 text-xs">
                  {quoteStale && (
                    <DataState
                      state="stale"
                      title="Quote older than 5 seconds"
                      message="BR-09: Refresh portfolio quote before submitting a simulated market fill."
                      onRetry={() => void load()}
                    />
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    {(["BTC", "ETH"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSymbol(s)}
                        className={`rounded-lg py-2 font-semibold ${
                          symbol === s
                            ? "bg-[var(--accent-primary)] text-white"
                            : "border border-[var(--border-strong)] bg-[var(--bg-elevated)]"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {(["buy", "sell"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSide(s)}
                        className={`rounded-lg py-2 font-semibold uppercase ${
                          side === s
                            ? s === "buy"
                              ? "bg-[var(--accent-primary)] text-white"
                              : "bg-[var(--danger)] text-white"
                            : "border border-[var(--border-strong)] bg-[var(--bg-elevated)]"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label htmlFor="order-type" className="block text-[var(--text-secondary)]">
                      Order type
                    </label>
                    <select
                      id="order-type"
                      value={orderType}
                      onChange={(e) => setOrderType(e.target.value as "market" | "limit" | "stop_loss")}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2"
                    >
                      <option value="market">Market</option>
                      <option value="limit">Limit</option>
                      <option value="stop_loss">Stop-Loss</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="order-qty" className="block text-[var(--text-secondary)]">
                      Quantity ({symbol})
                    </label>
                    <input
                      id="order-qty"
                      type="number"
                      step="any"
                      min="0.0001"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 tabular-nums"
                    />
                  </div>

                  {orderType === "limit" && (
                    <div>
                      <label htmlFor="limit-price" className="block text-[var(--text-secondary)]">
                        Limit Price (USD)
                      </label>
                      <input
                        id="limit-price"
                        type="number"
                        step="any"
                        value={limitPrice}
                        onChange={(e) => setLimitPrice(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 tabular-nums"
                      />
                    </div>
                  )}

                  {orderType === "stop_loss" && (
                    <div>
                      <label htmlFor="stop-price" className="block text-[var(--text-secondary)]">
                        Stop Trigger Price (USD)
                      </label>
                      <input
                        id="stop-price"
                        type="number"
                        step="any"
                        value={stopPrice}
                        onChange={(e) => setStopPrice(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 tabular-nums"
                      />
                    </div>
                  )}

                  {orderValidationError && (
                    <p role="alert" className="text-xs text-[var(--danger)]">
                      {orderValidationError}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={orderType === "market" && quoteStale}
                    onClick={handleOpenReview}
                    className="w-full rounded-lg bg-[var(--accent-primary)] py-2.5 font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
                  >
                    Review Simulated Order
                  </button>
                </div>
              </Card>

              <div className="space-y-6 lg:col-span-2">
                <Card title="Virtual Positions" subtitle="Spot-only positions (partial fills not modeled)">
                  {portfolio.positions.length === 0 ? (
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
                                className={`py-2 ${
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
                  )}
                </Card>

                <Card title="Simulated Orders" subtitle="Idempotent request IDs & state history">
                  {orders.length === 0 ? (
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
                                {ord.side} · {ord.type}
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
                  )}
                </Card>

                <Card title="Simulated Fills & Ledger" subtitle="FR9.6: Executed fills, fees, and realised PnL">
                  {fills.length === 0 ? (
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
                                {f.side} {f.symbol}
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
                  )}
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
        <div className="space-y-1 rounded-lg bg-[var(--bg-elevated)] p-3 text-xs">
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
