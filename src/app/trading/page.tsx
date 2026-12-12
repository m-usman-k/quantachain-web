"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Check, Copy, KeyRound, Loader2, ShieldAlert, Wallet, X } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { Badge, Card, ConfirmDialog, DataState } from "@/components/ui/Primitives";
import { CandlestickChart } from "@/components/charts/CandlestickChart";
import { marketApi, type CandleOut, type MarketDepthOut } from "@/modules/market/api";
import {
  tradingApi,
  type ExchangeKeyOut,
  type FillOut,
  type OrderOut,
  type PortfolioHistoryPoint,
  type PortfolioOut,
  type TradingCapabilities,
  type UsdtDepositAddressOut,
} from "@/modules/trading/api";
import { ApiError } from "@/lib/api-client";
import {
  baseSymbolFromPair,
  fetchBinanceDepth,
  fetchBinanceKlines,
  useBinanceDepth,
  useBinanceKline,
  useBinanceTickers,
  useBinanceTrades,
} from "@/lib/binance";
import {
  formatCurrency,
  formatNumber,
  formatPercent,
  formatUsdCompact,
  formatUtcDate,
  isQuoteStale,
} from "@/lib/format";
import { validatePaperOrder } from "@/lib/validators";

const INTERVALS = ["1m", "5m", "15m", "1h", "4h", "1d"] as const;
const TRADING_PAIRS = ["BTC", "ETH", "SOL", "BNB", "XRP"] as const;
const USDT_NETWORKS = ["TRC20", "BEP20", "ERC20", "SOL", "ARBITRUM"] as const;
const SUPPORTED_EXCHANGES = ["binance", "okx", "bybit", "kraken", "coinbase", "kucoin", "bitget", "gate"] as const;

export default function TradingPage() {
  const { user } = useAuth();
  const kycStatus = user?.kyc_status ?? "not_submitted";
  const kycApproved = kycStatus === "approved";
  const [capabilities, setCapabilities] = useState<TradingCapabilities | null>(null);
  const [exchangeKeys, setExchangeKeys] = useState<ExchangeKeyOut[]>([]);
  const [selectedKeyId, setSelectedKeyId] = useState<string | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioOut | null>(null);
  const [history, setHistory] = useState<PortfolioHistoryPoint[]>([]);
  const [orders, setOrders] = useState<OrderOut[]>([]);
  const [fills, setFills] = useState<FillOut[]>([]);
  const [candles, setCandles] = useState<CandleOut[]>([]);
  const [initialDepth, setInitialDepth] = useState<MarketDepthOut | null>(null);
  const [bookTab, setBookTab] = useState<"book" | "trades">("book");
  const [interval, setInterval] = useState<(typeof INTERVALS)[number]>("1h");
  const [bottomTab, setBottomTab] = useState<"positions" | "orders" | "fills" | "equity">("positions");
  const [symbol, setSymbol] = useState<string>("BTC");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [orderType, setOrderType] = useState<"market" | "limit" | "stop_loss">("market");
  const [quantity, setQuantity] = useState("0.01");
  const [limitPrice, setLimitPrice] = useState("");
  const [stopPrice, setStopPrice] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [depositNetwork, setDepositNetwork] = useState<(typeof USDT_NETWORKS)[number]>("TRC20");
  const [depositInfo, setDepositInfo] = useState<UsdtDepositAddressOut | null>(null);
  const [depositLoading, setDepositLoading] = useState(false);
  const [depositError, setDepositError] = useState<string | null>(null);
  const [copiedAddr, setCopiedAddr] = useState(false);

  const [newExchange, setNewExchange] = useState<string>("binance");
  const [newLabel, setNewLabel] = useState("");
  const [newApiKey, setNewApiKey] = useState("");
  const [newSecret, setNewSecret] = useState("");
  const [newPassphrase, setNewPassphrase] = useState("");
  const [keySubmitting, setKeySubmitting] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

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
        if (cleaned) setSymbol(cleaned);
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

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const [cap, keys, pf, hist, ordPage, fillPage] = await Promise.all([
        tradingApi.mode().catch(() => null),
        tradingApi.listExchangeKeys().catch(() => []),
        tradingApi.portfolio("live"),
        tradingApi.portfolioHistory("live").catch(() => ({ points: [] })),
        tradingApi.orders(20, 0, "live"),
        tradingApi.fills(20, 0, "live"),
      ]);
      setCapabilities(cap);
      const safeKeys = Array.isArray(keys) ? keys : [];
      setExchangeKeys(safeKeys);
      setSelectedKeyId((prev) => (prev && safeKeys.some((k) => k.id === prev) ? prev : safeKeys[0]?.id ?? null));
      setPortfolio(pf);
      setHistory(hist.points ?? []);
      setOrders(ordPage.items);
      setFills(fillPage.items);
    } catch (err) {
      if (!silent) {
        setError(err instanceof ApiError ? err : new ApiError("Sign in to access live spot trading."));
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
    const id = window.setInterval(() => {
      void load(true);
    }, 5000);
    return () => window.clearInterval(id);
  }, [load]);

  useEffect(() => {
    void loadMarket();
  }, [loadMarket]);

  const activeKey = useMemo(
    () => exchangeKeys.find((k) => k.id === selectedKeyId) ?? exchangeKeys[0] ?? null,
    [exchangeKeys, selectedKeyId]
  );

  const loadDepositAddress = useCallback(
    async (keyId: string, net: string) => {
      setDepositLoading(true);
      setDepositError(null);
      setDepositInfo(null);
      try {
        const res = await tradingApi.usdtDepositAddress(keyId, net);
        setDepositInfo(res);
      } catch (err) {
        setDepositError(err instanceof ApiError ? err.message : "Failed to fetch USDT deposit address.");
      } finally {
        setDepositLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (depositOpen && activeKey) {
      void loadDepositAddress(activeKey.id, depositNetwork);
    }
  }, [depositOpen, activeKey, depositNetwork, loadDepositAddress]);

  const tickerSymbols = useMemo(() => Array.from(new Set([...TRADING_PAIRS, symbol])), [symbol]);

  const { liveCandle, status: klineWsStatus, lastEventAt: klineEventAt } = useBinanceKline(symbol, interval);
  const { depth: wsDepth } = useBinanceDepth(symbol, 20);
  const { trades: liveTrades } = useBinanceTrades(symbol, 20);
  const { tickers: wsTickers, lastEventAt: tickerEventAt } = useBinanceTickers(tickerSymbols);

  const depth = wsDepth ?? initialDepth;
  const activeQuoteAt = klineEventAt ?? tickerEventAt ?? portfolio?.updated_at;
  const quoteStale = activeQuoteAt ? isQuoteStale(activeQuoteAt, nowMs) : true;

  const livePortfolio = useMemo(() => {
    if (!portfolio) return null;
    let totalUnrealized = 0;
    let totalPositionValue = 0;
    const positions = portfolio.positions.map((pos) => {
      const livePx =
        (pos.symbol === symbol ? liveCandle?.c : undefined) ??
        wsTickers[pos.symbol]?.price ??
        pos.current_price ??
        pos.avg_entry_price;
      const mv = pos.quantity * livePx;
      const cost = pos.quantity * pos.avg_entry_price;
      const uPnl = mv - cost;
      const uPnlPct = cost > 0 ? (uPnl / cost) * 100 : 0;
      totalPositionValue += mv;
      totalUnrealized += uPnl;
      return {
        ...pos,
        current_price: livePx,
        market_value: mv,
        unrealized_pnl: uPnl,
        unrealized_pnl_pct: uPnlPct,
      };
    });
    return {
      ...portfolio,
      positions,
      unrealized_pnl: totalUnrealized,
      equity: portfolio.cash + totalPositionValue,
    };
  }, [portfolio, wsTickers, liveCandle, symbol]);

  const activePosition = livePortfolio?.positions.find((p) => p.symbol === symbol);
  const latestCandle = liveCandle ?? candles[candles.length - 1];
  const lastPrice =
    liveCandle?.c ?? wsTickers[symbol]?.price ?? depth?.mid ?? latestCandle?.c ?? activePosition?.current_price;

  const effectivePrice =
    orderType === "limit" && limitPrice
      ? Number(limitPrice)
      : orderType === "stop_loss" && stopPrice
      ? Number(stopPrice)
      : lastPrice ?? 0;
  const estTotal = Number(quantity || 0) * effectivePrice;
  const feeRate = capabilities?.paper_fee_rate ?? 0.001;
  const estFee = estTotal * feeRate;

  const handlePercentPreset = (pct: number) => {
    if (!livePortfolio) return;
    if (side === "sell" && activePosition) {
      setQuantity((activePosition.quantity * pct).toFixed(6).replace(/\.?0+$/, ""));
    } else if (side === "buy") {
      const refPrice = limitPrice ? Number(limitPrice) : lastPrice;
      if (refPrice && refPrice > 0) {
        setQuantity(((livePortfolio.cash * pct) / refPrice).toFixed(6).replace(/\.?0+$/, ""));
      }
    }
  };

  const handleOpenReview = () => {
    if (!kycApproved) {
      setOrderValidationError("Complete KYC verification in Settings before placing live orders.");
      return;
    }
    if (!activeKey) {
      setConnectOpen(true);
      return;
    }
    const check = validatePaperOrder({
      side,
      type: orderType,
      quantity: Number(quantity),
      limitPrice: limitPrice ? Number(limitPrice) : undefined,
      stopPrice: stopPrice ? Number(stopPrice) : undefined,
      availableCash: livePortfolio?.cash ?? Number.MAX_SAFE_INTEGER,
      availablePositionQty: activePosition?.quantity ?? Number.MAX_SAFE_INTEGER,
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
    if (!activeKey) return;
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
        mode: "live",
        exchange: activeKey.exchange,
        client_order_id: clientOrderId,
      });
      setFeedback(`Live order ${res.status}: ${res.side.toUpperCase()} ${res.quantity} ${res.symbol} on ${res.exchange.toUpperCase()}`);
      setPendingClientOrderId(null);
      setReviewOpen(false);
      await load(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setFeedback("Duplicate order request reconciled.");
        setPendingClientOrderId(null);
        setReviewOpen(false);
        await load(false);
      } else {
        setFeedback(err instanceof ApiError ? err.message : "Live order submission failed.");
        setReviewOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      await tradingApi.cancelOrder(orderId);
      await load(false);
    } catch (err) {
      setFeedback(err instanceof ApiError ? err.message : "Unable to cancel order.");
    }
  };

  const handleAddKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setKeyError(null);
    setKeySubmitting(true);
    try {
      const created = await tradingApi.addExchangeKey({
        exchange: newExchange,
        label: newLabel.trim() || undefined,
        api_key: newApiKey.trim(),
        secret: newSecret.trim(),
        passphrase: newPassphrase.trim() || undefined,
        testnet: false,
      });
      setNewApiKey("");
      setNewSecret("");
      setNewPassphrase("");
      setNewLabel("");
      setSelectedKeyId(created.id);
      setFeedback(`Connected ${created.exchange.toUpperCase()} (${created.key_preview}).`);
      await load(false);
    } catch (err) {
      setKeyError(err instanceof ApiError ? err.message : "Failed to connect exchange key.");
    } finally {
      setKeySubmitting(false);
    }
  };

  const handleCopyAddress = async () => {
    if (!depositInfo?.address) return;
    try {
      await navigator.clipboard.writeText(depositInfo.address);
      setCopiedAddr(true);
      window.setTimeout(() => setCopiedAddr(false), 2000);
    } catch {
      setDepositError("Clipboard denied. Copy the address manually.");
    }
  };

  const asksSlice = depth?.asks.slice(0, 8) ?? [];
  const bidsSlice = depth?.bids.slice(0, 8) ?? [];
  const maxAskAmt = Math.max(...asksSlice.map((a) => a.amount), 0.0001);
  const maxBidAmt = Math.max(...bidsSlice.map((b) => b.amount), 0.0001);
  const totalBidVol = bidsSlice.reduce((sum, b) => sum + b.amount, 0);
  const totalAskVol = asksSlice.reduce((sum, a) => sum + a.amount, 0);
  const bidPressurePct = totalBidVol + totalAskVol > 0 ? (totalBidVol / (totalBidVol + totalAskVol)) * 100 : 50;

  return (
    <AppShell title="Live Spot Trading">
      <div className="space-y-4">
        {!kycApproved && (
          <div className="sp-card flex flex-wrap items-center justify-between gap-3 border-[var(--warning)]/40 bg-[var(--warning)]/10 px-5 py-3 text-xs">
            <div className="flex items-center gap-2.5 text-[var(--text-primary)]">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--warning)]" aria-hidden="true" />
              <span>
                <strong>KYC Verification Required for Live Trading:</strong>{" "}
                {kycStatus === "pending"
                  ? "Your identity submission is pending admin review. Live orders, exchange keys, and USDT deposits remain locked until approved."
                  : kycStatus === "rejected"
                  ? "Your previous KYC submission was rejected. Please resubmit updated documents to unlock live trading."
                  : "Submit your identity verification documents for admin review before placing live orders, connecting exchange keys, or depositing USDT."}
              </span>
            </div>
            <Link href="/settings?tab=kyc" className="sp-btn-primary inline-flex h-9 items-center px-3.5 text-xs">
              {kycStatus === "pending" ? "View KYC Status" : "Complete KYC"}
            </Link>
          </div>
        )}

        {/* Live Exchange Connection & USDT Deposit Bar */}
        <div
          role="note"
          className="sp-card flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="sp-pill bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--accent-text)]">
              LIVE SPOT
            </span>
            {activeKey ? (
              <span className="sp-mono text-[var(--text-secondary)]">
                Exchange: <strong className="uppercase text-[var(--text-primary)]">{activeKey.exchange}</strong> ({activeKey.key_preview})
              </span>
            ) : (
              <span className="text-[var(--text-secondary)]">
                Connect your exchange API key to deposit USDT and execute real spot orders.
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!kycApproved}
              onClick={() => {
                if (!kycApproved) return;
                if (!activeKey) {
                  setConnectOpen(true);
                } else {
                  setDepositOpen(true);
                }
              }}
              className="sp-btn-primary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs disabled:opacity-50"
            >
              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
              Deposit USDT
            </button>
            <button
              type="button"
              disabled={!kycApproved}
              onClick={() => {
                if (kycApproved) setConnectOpen(true);
              }}
              className="sp-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs disabled:opacity-50"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {activeKey ? "Manage Exchange" : "Connect Exchange"}
            </button>
          </div>
        </div>

        {feedback && (
          <div role="status" className="rounded-[12px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-4 py-2.5 text-xs text-[var(--accent-text)]">
            {feedback}
          </div>
        )}

        {/* Pair Ticker + Live Portfolio Summary Bar */}
        <div className="sp-card flex flex-wrap items-center justify-between gap-4 px-5 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex flex-wrap gap-1">
              {TRADING_PAIRS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSymbol(s)}
                  className={`rounded-[10px] px-3 py-1.5 font-bold transition-colors ${
                    symbol === s
                      ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                      : "bg-[var(--bg-rail)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {s}/USDT
                </button>
              ))}
              {!TRADING_PAIRS.includes(symbol as (typeof TRADING_PAIRS)[number]) && (
                <span className="rounded-[10px] bg-[var(--accent-primary)] px-3 py-1.5 font-bold text-[var(--accent-on-primary)]">
                  {symbol}/USDT
                </span>
              )}
            </div>
            <span className="sp-mono tabular-nums text-base font-bold text-[var(--accent-text)]">
              {formatCurrency(lastPrice)}
            </span>
            <span className="sp-mono inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  klineWsStatus === "live" ? "bg-[var(--accent-primary)]" : "bg-[var(--warning)]"
                }`}
              />
              {klineWsStatus === "live" ? "Binance Live" : "Connecting"}
            </span>
          </div>

          {livePortfolio && (
            <div className="sp-mono flex flex-wrap items-center gap-5 tabular-nums">
              <div>
                <span className="text-[var(--text-muted)]">Equity: </span>
                <strong>{formatCurrency(livePortfolio.equity)}</strong>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">USDT Avbl: </span>
                <strong>{formatCurrency(livePortfolio.cash)}</strong>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Unrealised: </span>
                <strong className={livePortfolio.unrealized_pnl >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}>
                  {formatCurrency(livePortfolio.unrealized_pnl)}
                </strong>
              </div>
            </div>
          )}
        </div>

        {/* 3-Column Equal-Height Terminal */}
        <div className="grid items-stretch gap-4 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <Card
              className="flex h-full flex-col"
              title={bookTab === "book" ? "Order Book" : "Live Trades"}
              subtitle={depth ? `${depth.pair}` : undefined}
              action={
                <div className="flex gap-1 rounded-[10px] bg-[var(--bg-rail)] p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setBookTab("book")}
                    className={`rounded-[7px] px-2 py-1 font-medium ${
                      bookTab === "book" ? "bg-[var(--accent-soft)] text-[var(--accent-text)]" : "text-[var(--text-muted)]"
                    }`}
                  >
                    Book
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookTab("trades")}
                    className={`rounded-[7px] px-2 py-1 font-medium ${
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
                  <DataState state="empty" title="Order book unavailable" />
                ) : (
                  <div className="sp-mono flex flex-1 flex-col justify-between space-y-2 text-[11px] tabular-nums">
                    <div>
                      <div className="mb-1 flex justify-between text-[10px]">
                        <span className="text-[var(--accent-text)]">Bid {bidPressurePct.toFixed(0)}%</span>
                        <span className="text-[var(--danger)]">Ask {(100 - bidPressurePct).toFixed(0)}%</span>
                      </div>
                      <div className="flex h-1 w-full overflow-hidden rounded-full bg-[var(--danger-soft)]">
                        <div className="bg-[var(--accent-primary)] transition-all" style={{ width: `${bidPressurePct}%` }} />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 text-[10px] uppercase text-[var(--text-muted)]">
                      <span>Price</span>
                      <span className="text-right">Size</span>
                      <span className="text-right">Total</span>
                    </div>

                    <div className="space-y-0.5">
                      {[...asksSlice].reverse().map((a, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            setOrderType("limit");
                            setLimitPrice(String(a.price));
                          }}
                          className="relative grid w-full grid-cols-3 px-1 py-0.5 text-left hover:bg-[var(--bg-hover)]/40"
                        >
                          <span
                            className="pointer-events-none absolute inset-y-0 right-0 bg-[var(--danger-soft)]"
                            style={{ width: `${Math.min(100, (a.amount / maxAskAmt) * 100)}%` }}
                          />
                          <span className="relative text-[var(--danger)]">{formatCurrency(a.price)}</span>
                          <span className="relative text-right">{a.amount.toFixed(4)}</span>
                          <span className="relative text-right text-[var(--text-muted)]">{formatUsdCompact(a.price * a.amount)}</span>
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center justify-between rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] px-2 py-1.5">
                      <span className="font-bold text-[var(--accent-text)]">{formatCurrency(depth.mid ?? lastPrice)}</span>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {depth.spread_pct !== null && depth.spread_pct !== undefined ? `${depth.spread_pct.toFixed(4)}%` : "-"}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      {bidsSlice.map((b, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            setOrderType("limit");
                            setLimitPrice(String(b.price));
                          }}
                          className="relative grid w-full grid-cols-3 px-1 py-0.5 text-left hover:bg-[var(--bg-hover)]/40"
                        >
                          <span
                            className="pointer-events-none absolute inset-y-0 right-0 bg-[var(--accent-soft)]"
                            style={{ width: `${Math.min(100, (b.amount / maxBidAmt) * 100)}%` }}
                          />
                          <span className="relative text-[var(--accent-text)]">{formatCurrency(b.price)}</span>
                          <span className="relative text-right">{b.amount.toFixed(4)}</span>
                          <span className="relative text-right text-[var(--text-muted)]">{formatUsdCompact(b.price * b.amount)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              ) : liveTrades.length === 0 ? (
                <DataState state="loading" title="Connecting trade tape..." />
              ) : (
                <div className="sp-mono space-y-1 text-[11px] tabular-nums">
                  <div className="grid grid-cols-3 text-[10px] uppercase text-[var(--text-muted)]">
                    <span>Price</span>
                    <span className="text-right">Size</span>
                    <span className="text-right">Time</span>
                  </div>
                  <div className="max-h-[410px] space-y-0.5 overflow-y-auto">
                    {liveTrades.map((t) => (
                      <div key={t.id} className="grid grid-cols-3 px-1 py-0.5">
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

          <div className="lg:col-span-6">
            <Card
              className="flex h-full flex-col"
              title={`${symbol}/USDT`}
              action={
                <div className="flex gap-1 rounded-[12px] bg-[var(--bg-rail)] p-1">
                  {INTERVALS.map((iv) => (
                    <button
                      key={iv}
                      type="button"
                      onClick={() => setInterval(iv)}
                      className={`sp-mono rounded-[8px] px-2 py-0.5 text-[11px] font-medium ${
                        interval === iv ? "bg-[var(--accent-soft)] text-[var(--accent-text)]" : "text-[var(--text-muted)]"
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
                <CandlestickChart candles={candles} liveCandle={liveCandle} height={420} />
              )}
            </Card>
          </div>

          <div className="lg:col-span-3">
            <Card
              className="flex h-full flex-col"
              title="Live Spot Order"
              subtitle={activeKey ? `${activeKey.exchange.toUpperCase()} · USDT pair` : "No exchange linked"}
            >
              {loading ? (
                <DataState state="loading" title="Loading account..." />
              ) : error ? (
                <DataState
                  state={error.isOffline ? "disconnected" : "failed"}
                  title={error.status === 401 ? "Sign in to trade" : "Account unavailable"}
                  message={error.message}
                  onRetry={() => void load(false)}
                />
              ) : (
                <div className="flex flex-1 flex-col justify-between space-y-4 text-xs">
                  <div className="space-y-3">
                    {!activeKey && (
                      <div className="rounded-[12px] border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-3 text-[11px] text-[var(--warning)]">
                        Connect an exchange API key to place live spot orders and deposit USDT.
                      </div>
                    )}

                    {quoteStale && (
                      <DataState
                        state="stale"
                        title="Quote older than 5s"
                        onRetry={() => void load(false)}
                      />
                    )}

                    <div className="grid grid-cols-2 gap-1 rounded-[12px] bg-[var(--bg-rail)] p-1">
                      <button
                        type="button"
                        onClick={() => setSide("buy")}
                        className={`rounded-[9px] py-2 font-bold uppercase ${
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
                        className={`rounded-[9px] py-2 font-bold uppercase ${
                          side === "sell" ? "bg-[var(--danger)] text-[#1a0b0e]" : "text-[var(--text-muted)]"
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

                    <div className="sp-mono flex justify-between text-[11px] text-[var(--text-muted)]">
                      <span>Avbl</span>
                      <span className="tabular-nums text-[var(--text-primary)]">
                        {side === "buy"
                          ? `${formatCurrency(livePortfolio?.cash)} USDT`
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
                          name="limitPrice"
                          type="number"
                          step="any"
                          value={limitPrice}
                          onChange={(e) => setLimitPrice(e.target.value)}
                          className="sp-mono mt-1 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-rail)] px-3 py-2 tabular-nums"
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
                          name="stopPrice"
                          type="number"
                          step="any"
                          value={stopPrice}
                          onChange={(e) => setStopPrice(e.target.value)}
                          className="sp-mono mt-1 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-rail)] px-3 py-2 tabular-nums"
                        />
                      </div>
                    )}

                    <div>
                      <label htmlFor="order-qty" className="block text-[11px] text-[var(--text-muted)]">
                        Amount ({symbol})
                      </label>
                      <input
                        id="order-qty"
                        name="quantity"
                        type="number"
                        step="any"
                        min="0.0001"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        className="sp-mono mt-1 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-rail)] px-3 py-2 tabular-nums"
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-1">
                      {[0.25, 0.5, 0.75, 1].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => handlePercentPreset(pct)}
                          className="sp-mono rounded-[9px] bg-[var(--bg-rail)] py-1.5 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                        >
                          {pct * 100}%
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                    <div className="sp-mono space-y-1 text-[11px] tabular-nums">
                      <div className="flex justify-between text-[var(--text-muted)]">
                        <span>Est. Total</span>
                        <span className="text-[var(--text-primary)]">{formatCurrency(estTotal)}</span>
                      </div>
                      <div className="flex justify-between text-[var(--text-muted)]">
                        <span>Est. Fee ({(feeRate * 100).toFixed(2)}%)</span>
                        <span>{formatCurrency(estFee)}</span>
                      </div>
                    </div>

                    {orderValidationError && (
                      <p role="alert" className="text-[11px] text-[var(--danger)]">
                        {orderValidationError}
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={Boolean(activeKey) && orderType === "market" && quoteStale}
                      onClick={handleOpenReview}
                      className={`w-full py-2.5 font-bold uppercase disabled:opacity-50 ${
                        side === "buy"
                          ? "sp-btn-primary"
                          : "rounded-[12px] bg-[var(--danger)] text-[#1a0b0e] hover:opacity-90"
                      }`}
                    >
                      {activeKey ? `${side} ${symbol}` : "Connect Exchange API Key"}
                    </button>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>

        {/* Bottom Full-Width Tabbed Ledger */}
        {livePortfolio && (
          <section className="sp-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div className="flex flex-wrap gap-2 text-xs">
                {(
                  [
                    { id: "positions", label: `Positions (${livePortfolio.positions.length})` },
                    { id: "orders", label: `Orders (${orders.length})` },
                    { id: "fills", label: `Fills (${fills.length})` },
                    { id: "equity", label: "Equity Curve" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setBottomTab(t.id)}
                    className={`rounded-[10px] px-3 py-1.5 font-semibold transition-colors ${
                      bottomTab === t.id
                        ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <span className="sp-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Live MtM · Auto-sync 5s
              </span>
            </div>

            {bottomTab === "positions" && (
              livePortfolio.positions.length === 0 ? (
                <DataState state="empty" title="No open live positions" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sp-mono border-b border-[var(--border-subtle)] text-[10px] uppercase text-[var(--text-muted)]">
                      <tr>
                        <th className="py-2 pr-3">Symbol</th>
                        <th className="py-2 pr-3">Qty</th>
                        <th className="py-2 pr-3">Avg Entry</th>
                        <th className="py-2 pr-3">Mark Price</th>
                        <th className="py-2 pr-3">Market Value</th>
                        <th className="py-2">Unrealised PnL</th>
                      </tr>
                    </thead>
                    <tbody className="sp-mono divide-y divide-[var(--border-subtle)] tabular-nums">
                      {livePortfolio.positions.map((pos) => (
                        <tr key={pos.symbol}>
                          <td className="py-2.5 pr-3 font-semibold">{pos.symbol}</td>
                          <td className="py-2.5 pr-3">{formatNumber(pos.quantity, 4)}</td>
                          <td className="py-2.5 pr-3">{formatCurrency(pos.avg_entry_price)}</td>
                          <td className="py-2.5 pr-3">{formatCurrency(pos.current_price)}</td>
                          <td className="py-2.5 pr-3">{formatCurrency(pos.market_value)}</td>
                          <td className={`py-2.5 ${pos.unrealized_pnl >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}`}>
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
                <DataState state="empty" title="No live orders recorded yet" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sp-mono border-b border-[var(--border-subtle)] text-[10px] uppercase text-[var(--text-muted)]">
                      <tr>
                        <th className="py-2 pr-3">Pair</th>
                        <th className="py-2 pr-3">Side / Type</th>
                        <th className="py-2 pr-3">Qty</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Action</th>
                      </tr>
                    </thead>
                    <tbody className="sp-mono divide-y divide-[var(--border-subtle)] tabular-nums">
                      {orders.map((ord) => (
                        <tr key={ord.id}>
                          <td className="py-2.5 pr-3 font-semibold">{ord.pair}</td>
                          <td className="py-2.5 pr-3 uppercase">
                            <span className={ord.side === "buy" ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}>
                              {ord.side}
                            </span>{" "}
                            · {ord.type}
                          </td>
                          <td className="py-2.5 pr-3">{formatNumber(ord.quantity, 4)}</td>
                          <td className="py-2.5 pr-3">
                            <Badge tone={ord.status === "filled" ? "success" : "neutral"}>{ord.status}</Badge>
                          </td>
                          <td className="py-2.5">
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
                    <thead className="sp-mono border-b border-[var(--border-subtle)] text-[10px] uppercase text-[var(--text-muted)]">
                      <tr>
                        <th className="py-2 pr-3">Symbol</th>
                        <th className="py-2 pr-3">Qty @ Price</th>
                        <th className="py-2 pr-3">Notional</th>
                        <th className="py-2 pr-3">Fee</th>
                        <th className="py-2">Realised PnL</th>
                      </tr>
                    </thead>
                    <tbody className="sp-mono divide-y divide-[var(--border-subtle)] tabular-nums">
                      {fills.map((f) => (
                        <tr key={f.id}>
                          <td className="py-2.5 pr-3 font-semibold uppercase">
                            <span className={f.side === "buy" ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}>
                              {f.side}
                            </span>{" "}
                            {f.symbol}
                          </td>
                          <td className="py-2.5 pr-3">
                            {formatNumber(f.quantity, 4)} @ {formatCurrency(f.price)}
                          </td>
                          <td className="py-2.5 pr-3">{formatCurrency(f.notional)}</td>
                          <td className="py-2.5 pr-3">{formatCurrency(f.fee)}</td>
                          <td className="py-2.5">{formatCurrency(f.realized_pnl)}</td>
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
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-strong)",
                          fontSize: "12px",
                        }}
                      />
                      <Line type="monotone" dataKey="equity" stroke="#10b981" dot={false} strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )
            )}
          </section>
        )}
      </div>

      {/* Confirm Live Spot Order Modal */}
      <ConfirmDialog
        open={reviewOpen}
        title="Confirm Live Exchange Order"
        description="Real spot order submitted directly to your connected exchange account using live funds."
        confirmLabel="Execute Live Order"
        loading={submitting}
        onConfirm={() => void handleConfirmOrder()}
        onCancel={() => setReviewOpen(false)}
      >
        <div className="sp-mono space-y-1 rounded-[12px] bg-[var(--bg-rail)] p-3 text-xs">
          <div>
            Exchange: <strong className="uppercase">{activeKey?.exchange}</strong>
          </div>
          <div>
            Asset: <strong>{symbol}/USDT</strong> · Side: <strong className="uppercase">{side}</strong>
          </div>
          <div>
            Type: <strong className="uppercase">{orderType}</strong> · Quantity: <strong>{quantity}</strong>
          </div>
          <div>
            Est. Total: <strong>{formatCurrency(estTotal)}</strong> · Fee: <strong>{formatCurrency(estFee)}</strong>
          </div>
        </div>
      </ConfirmDialog>

      {/* Deposit USDT Modal (USDT-Only) */}
      {depositOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="sp-card w-full max-w-md p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">Deposit USDT</h2>
                <p className="sp-mono text-[11px] text-[var(--text-muted)]">USDT-only deposits via your connected exchange</p>
              </div>
              <button
                type="button"
                onClick={() => setDepositOpen(false)}
                aria-label="Close deposit modal"
                className="rounded-[10px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] px-3.5 py-2.5">
                <span className="text-[var(--text-muted)]">Deposit Asset</span>
                <span className="sp-pill bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
                  USDT (Tether) Only
                </span>
              </div>

              <div>
                <span className="block text-[11px] font-medium text-[var(--text-secondary)]">Select Network</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {USDT_NETWORKS.map((net) => (
                    <button
                      key={net}
                      type="button"
                      onClick={() => setDepositNetwork(net)}
                      className={`sp-mono rounded-[10px] px-3 py-1.5 text-[11px] font-semibold ${
                        depositNetwork === net
                          ? "bg-[var(--accent-primary)] text-[var(--accent-on-primary)]"
                          : "bg-[var(--bg-rail)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      {net}
                    </button>
                  ))}
                </div>
              </div>

              {depositLoading ? (
                <div className="flex items-center gap-2 rounded-[12px] bg-[var(--bg-rail)] p-4 text-[var(--text-secondary)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-text)]" />
                  <span>Fetching {depositNetwork} USDT address...</span>
                </div>
              ) : depositError ? (
                <div className="rounded-[12px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-3 text-[var(--danger)]">
                  {depositError}
                </div>
              ) : depositInfo ? (
                <div className="space-y-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3.5">
                  <div className="sp-mono text-[10px] uppercase text-[var(--text-muted)]">
                    {depositInfo.exchange} · USDT ({depositInfo.network}) Address
                  </div>
                  <div className="sp-mono break-all text-xs font-semibold text-[var(--text-primary)]">
                    {depositInfo.address}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyAddress()}
                    className="sp-btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-[11px]"
                  >
                    {copiedAddr ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedAddr ? "Copied" : "Copy Address"}
                  </button>
                </div>
              ) : null}

              <div className="rounded-[12px] border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-3 text-[11px] text-[var(--warning)]">
                Send only <strong>USDT</strong> on the <strong>{depositNetwork}</strong> network. Sending any other coin or wrong network will result in permanent loss of funds.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Connect Exchange Modal */}
      {connectOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="sp-card w-full max-w-lg p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">Exchange API Keys</h2>
                <p className="sp-mono text-[11px] text-[var(--text-muted)]">Encrypted at rest for real spot execution</p>
              </div>
              <button
                type="button"
                onClick={() => setConnectOpen(false)}
                aria-label="Close exchange modal"
                className="rounded-[10px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {exchangeKeys.length > 0 && (
              <div className="mb-4 space-y-2 border-b border-[var(--border-subtle)] pb-4 text-xs">
                <div className="sp-kicker">Connected Exchanges</div>
                {exchangeKeys.map((k) => (
                  <div key={k.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[var(--bg-rail)] px-3 py-2.5">
                    <div>
                      <span className="font-semibold uppercase text-[var(--text-primary)]">{k.exchange}</span>
                      <span className="sp-mono ml-2 text-[var(--text-muted)]">{k.key_preview}</span>
                      <Badge tone={k.is_valid ? "success" : "warning"} className="ml-2">
                        {k.is_valid ? "Verified" : "Unverified"}
                      </Badge>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedKeyId(k.id)}
                        className={`h-8 rounded-[8px] px-2.5 text-[11px] font-medium ${
                          selectedKeyId === k.id
                            ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                            : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {selectedKeyId === k.id ? "Active" : "Use"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void tradingApi.verifyExchangeKey(k.id).then(() => load(false))}
                        className="sp-btn-secondary h-8 px-2.5 text-[11px]"
                      >
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => void tradingApi.deleteExchangeKey(k.id).then(() => load(false))}
                        className="h-8 rounded-[8px] border border-[var(--danger)]/40 px-2.5 text-[11px] text-[var(--danger)]"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddKey} className="space-y-3 text-xs">
              {keyError && (
                <div className="rounded-[12px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-2.5 text-[var(--danger)]">
                  {keyError}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="ex-select" className="block text-[11px] text-[var(--text-secondary)]">Exchange</label>
                  <select
                    id="ex-select"
                    name="exchange"
                    value={newExchange}
                    onChange={(e) => setNewExchange(e.target.value)}
                    className="sp-input mt-1 h-10 w-full px-3 text-xs uppercase"
                  >
                    {SUPPORTED_EXCHANGES.map((ex) => (
                      <option key={ex} value={ex}>
                        {ex.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ex-label" className="block text-[11px] text-[var(--text-secondary)]">Label</label>
                  <input
                    id="ex-label"
                    name="label"
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="Primary Spot"
                    className="sp-input mt-1 h-10 w-full px-3 text-xs"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="ex-key" className="block text-[11px] text-[var(--text-secondary)]">API Key</label>
                <input
                  id="ex-key"
                  name="apiKey"
                  type="text"
                  required
                  value={newApiKey}
                  onChange={(e) => setNewApiKey(e.target.value)}
                  className="sp-input sp-mono mt-1 h-10 w-full px-3 text-xs"
                />
              </div>
              <div>
                <label htmlFor="ex-secret" className="block text-[11px] text-[var(--text-secondary)]">API Secret</label>
                <input
                  id="ex-secret"
                  name="secret"
                  type="password"
                  required
                  value={newSecret}
                  onChange={(e) => setNewSecret(e.target.value)}
                  className="sp-input sp-mono mt-1 h-10 w-full px-3 text-xs"
                />
              </div>
              <div>
                <label htmlFor="ex-pass" className="block text-[11px] text-[var(--text-secondary)]">Passphrase (OKX/KuCoin/Bitget only)</label>
                <input
                  id="ex-pass"
                  name="passphrase"
                  type="password"
                  value={newPassphrase}
                  onChange={(e) => setNewPassphrase(e.target.value)}
                  className="sp-input sp-mono mt-1 h-10 w-full px-3 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={keySubmitting}
                className="sp-btn-primary inline-flex h-10 w-full items-center justify-center gap-2 text-xs disabled:opacity-60"
              >
                {keySubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Connect &amp; Verify Exchange Key
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
