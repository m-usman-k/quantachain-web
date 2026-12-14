"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Coins,
  Copy,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import { useAuth } from "@/lib/auth-context";
import { walletsApi, type WalletNetwork, type WalletOut, type WalletTransactionOut, type WithdrawalOut } from "@/modules/wallets/api";
import { tradingApi, type PortfolioOut } from "@/modules/trading/api";
import { marketApi, type AssetRow } from "@/modules/market/api";
import { ApiError } from "@/lib/api-client";
import { formatCurrency, formatNumber, formatUtcDate } from "@/lib/format";

type Tab = "wallets" | "activity" | "withdrawals";

const STATUS_TONE: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  confirmed: "success",
  pending: "warning",
  approved: "info",
  broadcast: "info",
  broadcasting: "info",
  failed: "danger",
  rejected: "danger",
  canceled: "neutral",
  reversed: "danger",
};

const ASSET_ACCENT: Record<string, { bg: string; text: string; border: string }> = {
  BTC: { bg: "bg-amber-500/15", text: "text-amber-400", border: "border-amber-500/30" },
  ETH: { bg: "bg-indigo-500/15", text: "text-indigo-400", border: "border-indigo-500/30" },
  BNB: { bg: "bg-yellow-500/15", text: "text-yellow-400", border: "border-yellow-500/30" },
  SOL: { bg: "bg-violet-500/15", text: "text-violet-400", border: "border-violet-500/30" },
  USDT: { bg: "bg-emerald-500/15", text: "text-emerald-400", border: "border-emerald-500/30" },
  USDC: { bg: "bg-sky-500/15", text: "text-sky-400", border: "border-sky-500/30" },
  TRX: { bg: "bg-rose-500/15", text: "text-rose-400", border: "border-rose-500/30" },
};

const EXPLORER_TX_BASE: Record<string, string> = {
  bitcoin: "https://mempool.space/tx/",
  ethereum: "https://etherscan.io/tx/",
  bsc: "https://bscscan.com/tx/",
  solana: "https://solscan.io/tx/",
  tron: "https://tronscan.org/#/transaction/",
};

function assetStyle(symbol: string) {
  return (
    ASSET_ACCENT[symbol.toUpperCase()] ?? {
      bg: "bg-[var(--accent-soft)]",
      text: "text-[var(--accent-text)]",
      border: "border-[var(--border-subtle)]",
    }
  );
}

export default function WalletsPage() {
  const { user } = useAuth();
  const kycApproved = user?.kyc_status === "approved";

  const [wallets, setWallets] = useState<WalletOut[]>([]);
  const [networks, setNetworks] = useState<WalletNetwork[]>([]);
  const [transactions, setTransactions] = useState<WalletTransactionOut[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalOut[]>([]);
  const [livePortfolio, setLivePortfolio] = useState<PortfolioOut | null>(null);
  const [marketAssets, setMarketAssets] = useState<AssetRow[]>([]);

  const [tab, setTab] = useState<Tab>("wallets");
  const [chainFilter, setChainFilter] = useState<string>("all");
  const [hideZero, setHideZero] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [disabled, setDisabled] = useState(false);

  const [receiveChain, setReceiveChain] = useState<string | null>(null);
  const [receiveAddress, setReceiveAddress] = useState<string | null>(null);
  const [receiveLoading, setReceiveLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const [wdChain, setWdChain] = useState("bitcoin");
  const [wdAsset, setWdAsset] = useState("BTC");
  const [wdAmount, setWdAmount] = useState("");
  const [wdAddress, setWdAddress] = useState("");
  const [wdSubmitting, setWdSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [wdError, setWdError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [w, n, tx, wds, port, assets] = await Promise.all([
        walletsApi.list(),
        walletsApi.networks().catch(() => []),
        walletsApi.transactions(30, 0),
        walletsApi.listWithdrawals(30, 0),
        tradingApi.portfolio("live").catch(() => null),
        marketApi.assets("hot", 50).catch(() => []),
      ]);
      setWallets(w);
      setNetworks(n);
      setTransactions(tx.items);
      setWithdrawals(wds.items);
      setLivePortfolio(port);
      setMarketAssets(assets);
      setDisabled(false);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 501 || err.status === 503)) {
        setDisabled(true);
      } else {
        setError(err instanceof ApiError ? err.message : "Unable to load your wallets.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const priceMap = useMemo(() => {
    const map: Record<string, number> = { USDT: 1, USDC: 1 };
    for (const a of marketAssets) {
      if (a.price != null && a.price > 0) {
        map[a.symbol.toUpperCase()] = a.price;
      }
    }
    return map;
  }, [marketAssets]);

  const onChainUsd = useMemo(() => {
    let total = 0;
    for (const w of wallets) {
      const px = priceMap[w.asset.toUpperCase()] ?? 0;
      total += w.total * px;
    }
    return total;
  }, [wallets, priceMap]);

  const spotPositions = useMemo(
    () => (livePortfolio?.positions ?? []).filter((p) => p.quantity > 0),
    [livePortfolio]
  );

  const spotHoldingsUsd = useMemo(
    () => spotPositions.reduce((sum, p) => sum + (p.market_value || 0), 0),
    [spotPositions]
  );

  const totalPortfolioUsd = onChainUsd + spotHoldingsUsd;
  const totalUnrealizedPnl = livePortfolio?.unrealized_pnl ?? 0;
  const totalUnrealizedPnlPct = livePortfolio?.unrealized_pnl_pct ?? null;
  const totalRealizedPnl = livePortfolio?.realized_pnl ?? 0;

  const chainOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const w of wallets) {
      if (!seen.has(w.chain)) seen.set(w.chain, w.chain_name);
    }
    return Array.from(seen.entries()).map(([key, name]) => ({ key, name }));
  }, [wallets]);

  const filteredWallets = useMemo(() => {
    return wallets.filter((w) => {
      if (chainFilter !== "all" && w.chain !== chainFilter) return false;
      if (hideZero && w.total <= 0) return false;
      return true;
    });
  }, [wallets, chainFilter, hideZero]);

  const selectedNetwork = useMemo(() => networks.find((n) => n.key === wdChain), [networks, wdChain]);
  const funded = wallets.filter((w) => w.total > 0);
  const pendingWdCount = withdrawals.filter((w) => w.status === "pending" || w.status === "approved").length;

  const openReceive = async (chain: string) => {
    setReceiveChain(chain);
    setReceiveAddress(null);
    setCopied(false);
    setReceiveLoading(true);
    try {
      const res = await walletsApi.depositAddress(chain);
      setReceiveAddress(res.address);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load the deposit address.");
    } finally {
      setReceiveLoading(false);
    }
  };

  const openWithdrawFor = (chain: string, asset: string) => {
    setWdChain(chain);
    setWdAsset(asset);
    setWdError(null);
    setTab("withdrawals");
  };

  const copyAddress = async () => {
    if (!receiveAddress) return;
    try {
      await navigator.clipboard.writeText(receiveAddress);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Clipboard denied. Copy the address manually.");
    }
  };

  const submitWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kycApproved) {
      setWdError("Complete KYC verification in Settings before requesting a withdrawal.");
      return;
    }
    setWdError(null);
    setFeedback(null);
    setWdSubmitting(true);
    try {
      const idemId = `wd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await walletsApi.requestWithdrawal({
        chain: wdChain,
        asset: wdAsset,
        amount: Number(wdAmount),
        to_address: wdAddress.trim(),
        client_withdrawal_id: idemId,
      });
      setFeedback(
        `Withdrawal ${res.id.slice(0, 8)}... requested for ${formatNumber(res.amount, 6)} ${res.asset} (awaiting approval).`
      );
      setWdAmount("");
      setWdAddress("");
      await load();
    } catch (err) {
      setWdError(err instanceof ApiError ? err.message : "Withdrawal request failed.");
    } finally {
      setWdSubmitting(false);
    }
  };

  const cancelWithdrawal = async (id: string) => {
    try {
      await walletsApi.cancelWithdrawal(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to cancel the withdrawal.");
    }
  };

  if (disabled) {
    return (
      <AppShell title="Wallet">
        <DataState
          state="unsupported"
          title="Wallet is not enabled on this server"
          message="Set WALLET_ENABLED=true and a WALLET_MASTER_MNEMONIC (or WALLET_MASTER_SEED_HEX) in the backend environment."
        />
      </AppShell>
    );
  }

  return (
    <AppShell title="Wallet">
      <div className="space-y-5">
        {/* Hero Portfolio Summary */}
        <div className="sp-card relative overflow-hidden p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Wallet className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
                <span>Total Custodial &amp; Spot Value</span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                <div className="sp-mono text-3xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
                  {formatCurrency(totalPortfolioUsd)}
                </div>
                {spotPositions.length > 0 && (
                  <Badge tone={totalUnrealizedPnl >= 0 ? "success" : "danger"}>
                    PnL: {totalUnrealizedPnl >= 0 ? "+" : ""}
                    {formatCurrency(totalUnrealizedPnl)}
                    {totalUnrealizedPnlPct != null ? ` (${totalUnrealizedPnlPct >= 0 ? "+" : ""}${formatNumber(totalUnrealizedPnlPct, 2)}%)` : ""}
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Deposit crypto on any network below, trade spot pairs with your USDT balance, or withdraw externally.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/trading"
                className="sp-btn-primary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs"
              >
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> Trade Spot
              </Link>
              <button
                type="button"
                onClick={() => setTab("withdrawals")}
                className="sp-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" /> Withdraw
              </button>
              <button
                type="button"
                onClick={() => void load()}
                className="sp-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">On-Chain Balances</div>
              <div className="sp-mono mt-1 text-base font-semibold text-[var(--text-primary)] tabular-nums">
                {formatCurrency(onChainUsd)}
              </div>
            </div>
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Spot Trade Holdings</div>
              <div className="sp-mono mt-1 text-base font-semibold text-[var(--accent-text)] tabular-nums">
                {formatCurrency(spotHoldingsUsd)}
              </div>
            </div>
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Spot PnL (Unrealized)</div>
              <div className={`sp-mono mt-1 text-base font-semibold tabular-nums ${totalUnrealizedPnl >= 0 ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}`}>
                {totalUnrealizedPnl >= 0 ? "+" : ""}
                {formatCurrency(totalUnrealizedPnl)}
                {totalUnrealizedPnlPct != null ? ` (${totalUnrealizedPnlPct >= 0 ? "+" : ""}${formatNumber(totalUnrealizedPnlPct, 2)}%)` : ""}
              </div>
              <div className="sp-mono mt-0.5 text-[10px] text-[var(--text-muted)]">
                Realized: {totalRealizedPnl >= 0 ? "+" : ""}{formatCurrency(totalRealizedPnl)}
              </div>
            </div>
            <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Networks &amp; Withdrawals</div>
              <div className="sp-mono mt-1 text-base font-semibold text-[var(--text-primary)]">
                {chainOptions.length || networks.length} chains · {pendingWdCount} pending
              </div>
            </div>
          </div>
        </div>

        {feedback && (
          <div role="status" className="rounded-[12px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-4 py-2.5 text-xs text-[var(--accent-text)]">
            {feedback}
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-[12px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 py-2.5 text-xs text-[var(--danger)]">
            {error}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2 text-xs">
            {(
              [
                { id: "wallets", label: `Wallets (${funded.length + spotPositions.length} funded)` },
                { id: "activity", label: `Activity (${transactions.length})` },
                { id: "withdrawals", label: `Withdrawals (${withdrawals.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-[10px] px-3.5 py-2 font-semibold transition-colors ${
                  tab === t.id
                    ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <DataState state="loading" title="Loading wallets…" />
        ) : tab === "wallets" ? (
          <div className="space-y-6">
            {/* Live Spot Holdings from Trading */}
            {spotPositions.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                      Spot Trading Holdings
                    </h2>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Assets purchased on the live spot market using your custodial USDT balance. Sell back to USDT anytime in Trading.
                    </p>
                  </div>
                  <Link href="/trading" className="text-xs font-medium text-[var(--accent-text)] hover:underline">
                    Manage in Trading →
                  </Link>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {spotPositions.map((pos) => {
                    const coin = pos.symbol.replace(/USDT$/i, "");
                    const st = assetStyle(coin);
                    const pnlPos = pos.unrealized_pnl >= 0;
                    return (
                      <div
                        key={pos.symbol}
                        className="sp-card flex flex-col justify-between p-4 transition-colors hover:border-[var(--accent-primary)]/40"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <div className={`flex h-9 w-9 items-center justify-center rounded-full border text-xs font-bold ${st.bg} ${st.text} ${st.border}`}>
                              {coin.slice(0, 4)}
                            </div>
                            <div>
                              <div className="font-semibold text-sm text-[var(--text-primary)]">{coin}</div>
                              <div className="text-[11px] text-[var(--text-muted)]">Spot Position</div>
                            </div>
                          </div>
                          <Badge tone={pnlPos ? "success" : "danger"}>
                            {pnlPos ? "+" : ""}
                            {formatCurrency(pos.unrealized_pnl)}
                            {pos.unrealized_pnl_pct != null ? ` (${pos.unrealized_pnl_pct >= 0 ? "+" : ""}${formatNumber(pos.unrealized_pnl_pct, 2)}%)` : ""}
                          </Badge>
                        </div>

                        <div className="mt-4">
                          <div className="sp-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
                            {formatNumber(pos.quantity, 8)} {coin}
                          </div>
                          <div className="sp-mono text-xs text-[var(--text-secondary)] tabular-nums">
                            ≈ {formatCurrency(pos.market_value)}
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2 rounded-[10px] bg-[var(--bg-rail)] px-3 py-2 text-[11px]">
                          <div>
                            <div className="text-[var(--text-muted)]">Avg Entry</div>
                            <div className="sp-mono font-medium text-[var(--text-primary)]">{formatCurrency(pos.avg_entry_price)}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-[var(--text-muted)]">Mark Price</div>
                            <div className="sp-mono font-medium text-[var(--text-primary)]">
                              {pos.current_price != null ? formatCurrency(pos.current_price) : "—"}
                            </div>
                          </div>
                          <div>
                            <div className="text-[var(--text-muted)]">Unrealized PnL</div>
                            <div className={`sp-mono font-semibold ${pnlPos ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}`}>
                              {pnlPos ? "+" : ""}{formatCurrency(pos.unrealized_pnl)}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-[var(--text-muted)]">Realized PnL</div>
                            <div className="sp-mono font-medium text-[var(--text-secondary)]">
                              {pos.realized_pnl >= 0 ? "+" : ""}{formatCurrency(pos.realized_pnl)}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
                          <span>Allocation: {formatNumber(pos.allocation_pct, 1)}%</span>
                          <Link
                            href="/trading"
                            className="font-semibold text-[var(--accent-text)] hover:underline"
                          >
                            Trade / Sell
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Multi-Chain Custodial Wallet Cards */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setChainFilter("all")}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      chainFilter === "all"
                        ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                        : "bg-[var(--bg-rail)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    All Networks
                  </button>
                  {chainOptions.map((ch) => (
                    <button
                      key={ch.key}
                      type="button"
                      onClick={() => setChainFilter(ch.key)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        chainFilter === ch.key
                          ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                          : "bg-[var(--bg-rail)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {ch.name}
                    </button>
                  ))}
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={hideZero}
                    onChange={(e) => setHideZero(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
                  />
                  Hide zero balances
                </label>
              </div>

              {filteredWallets.length === 0 ? (
                <DataState state="empty" title="No matching wallets" message="Clear the zero-balance filter or switch network." />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredWallets.map((w) => {
                    const st = assetStyle(w.asset);
                    const px = priceMap[w.asset.toUpperCase()] ?? 0;
                    const usdVal = w.total * px;
                    return (
                      <div
                        key={`${w.chain}-${w.asset}`}
                        className={`sp-card flex flex-col justify-between p-4 transition-colors ${
                          w.total > 0 ? "border-[var(--accent-primary)]/30" : "hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className={`flex h-9 w-9 items-center justify-center rounded-full border text-xs font-bold ${st.bg} ${st.text} ${st.border}`}>
                              {w.asset.slice(0, 4)}
                            </div>
                            <div>
                              <div className="font-semibold text-sm text-[var(--text-primary)]">{w.asset}</div>
                              <div className="text-[11px] text-[var(--text-muted)]">{w.chain_name}</div>
                            </div>
                          </div>
                          <Badge tone={w.total > 0 ? "success" : "neutral"}>{w.chain.toUpperCase()}</Badge>
                        </div>

                        <div className="mt-4">
                          <div className="sp-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
                            {formatNumber(w.total, 6)} <span className="text-xs font-normal text-[var(--text-muted)]">{w.asset}</span>
                          </div>
                          <div className="sp-mono mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
                            {px > 0 ? `≈ ${formatCurrency(usdVal)}` : "—"}
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2 rounded-[10px] bg-[var(--bg-rail)] px-3 py-2 text-[11px]">
                          <div>
                            <span className="text-[var(--text-muted)]">Available: </span>
                            <span className="sp-mono font-medium text-[var(--text-primary)]">{formatNumber(w.available, 4)}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-[var(--text-muted)]">Locked: </span>
                            <span className="sp-mono font-medium text-[var(--text-secondary)]">{formatNumber(w.locked, 4)}</span>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => void openReceive(w.chain)}
                            className="sp-btn-secondary inline-flex h-8 items-center justify-center gap-1.5 text-xs"
                          >
                            <QrCode className="h-3.5 w-3.5" aria-hidden="true" /> Receive
                          </button>
                          <button
                            type="button"
                            onClick={() => openWithdrawFor(w.chain, w.asset)}
                            className="sp-btn-secondary inline-flex h-8 items-center justify-center gap-1.5 text-xs"
                          >
                            <Send className="h-3.5 w-3.5" aria-hidden="true" /> Withdraw
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : tab === "activity" ? (
          <Card title="Wallet Activity" subtitle="On-chain deposits, withdrawals, and live trade settlements">
            {transactions.length === 0 ? (
              <DataState state="empty" title="No wallet activity yet" />
            ) : (
              <div className="space-y-2.5">
                {transactions.map((tx) => {
                  const isCredit = tx.direction === "credit";
                  const expBase = EXPLORER_TX_BASE[tx.chain.toLowerCase()];
                  return (
                    <div
                      key={tx.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] px-4 py-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                            isCredit
                              ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                              : "bg-[var(--danger-soft)] text-[var(--danger)]"
                          }`}
                        >
                          {isCredit ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold capitalize text-[var(--text-primary)]">{tx.type}</span>
                            <Badge tone="neutral">{tx.chain.toUpperCase()}</Badge>
                            <Badge tone={STATUS_TONE[tx.status] ?? "neutral"}>{tx.status}</Badge>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                            {formatUtcDate(tx.created_at)}
                            {tx.note ? ` · ${tx.note}` : ""}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className={`sp-mono text-sm font-bold tabular-nums ${isCredit ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}`}>
                            {isCredit ? "+" : "−"}
                            {formatNumber(tx.amount, 6)} {tx.asset}
                          </div>
                          {tx.tx_hash && (
                            <div className="sp-mono text-[10px] text-[var(--text-muted)]">
                              {tx.tx_hash.slice(0, 10)}…{tx.tx_hash.slice(-6)}
                            </div>
                          )}
                        </div>
                        {tx.tx_hash && expBase && (
                          <a
                            href={`${expBase}${tx.tx_hash}`}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="View transaction on block explorer"
                            className="sp-btn-secondary inline-flex h-8 w-8 items-center justify-center rounded-[8px]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Withdraw" subtitle="Withdrawals are reviewed before they are broadcast on-chain">
              {!kycApproved && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--warning)]/40 bg-[var(--warning)]/10 p-3 text-xs">
                  <div className="flex items-center gap-2 text-[var(--text-primary)]">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--warning)]" aria-hidden="true" />
                    <span>KYC verification is required before requesting withdrawals.</span>
                  </div>
                  <Link href="/settings?tab=kyc" className="sp-btn-primary inline-flex h-8 items-center px-3 text-[11px]">
                    Verify KYC
                  </Link>
                </div>
              )}
              <form onSubmit={submitWithdrawal} className="space-y-3 text-xs">
                {wdError && (
                  <div role="alert" className="rounded-[12px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-2.5 text-[var(--danger)]">
                    {wdError}
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="wd-chain" className="block text-[11px] text-[var(--text-secondary)]">Network</label>
                    <select
                      id="wd-chain"
                      value={wdChain}
                      onChange={(e) => {
                        setWdChain(e.target.value);
                        const net = networks.find((n) => n.key === e.target.value);
                        setWdAsset(net?.assets[0]?.symbol ?? "USDT");
                      }}
                      className="sp-input mt-1 h-10 w-full px-3 text-xs"
                    >
                      {(networks.length ? networks : [{ key: "ethereum", name: "Ethereum" } as WalletNetwork]).map((n) => (
                        <option key={n.key} value={n.key}>
                          {n.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="wd-asset" className="block text-[11px] text-[var(--text-secondary)]">Asset</label>
                    <select
                      id="wd-asset"
                      value={wdAsset}
                      onChange={(e) => setWdAsset(e.target.value)}
                      className="sp-input mt-1 h-10 w-full px-3 text-xs"
                    >
                      {(selectedNetwork?.assets ?? [{ symbol: "USDT" }]).map((a) => (
                        <option key={a.symbol} value={a.symbol}>
                          {a.symbol}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="wd-amount" className="block text-[11px] text-[var(--text-secondary)]">Amount</label>
                  <input
                    id="wd-amount"
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={wdAmount}
                    onChange={(e) => setWdAmount(e.target.value)}
                    className="sp-input sp-mono mt-1 h-10 w-full px-3 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="wd-address" className="block text-[11px] text-[var(--text-secondary)]">Destination address</label>
                  <input
                    id="wd-address"
                    type="text"
                    required
                    value={wdAddress}
                    onChange={(e) => setWdAddress(e.target.value)}
                    placeholder={
                      wdChain === "bitcoin"
                        ? "bc1q…"
                        : wdChain === "solana"
                          ? "Solana address…"
                          : wdChain === "tron"
                            ? "T…"
                            : "0x…"
                    }
                    className="sp-input sp-mono mt-1 h-10 w-full px-3 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={wdSubmitting || !kycApproved}
                  className="sp-btn-primary inline-flex h-10 w-full items-center justify-center gap-2 text-xs disabled:opacity-60"
                >
                  {wdSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Request withdrawal
                </button>
              </form>
            </Card>

            <Card title="Withdrawal history">
              {withdrawals.length === 0 ? (
                <DataState state="empty" title="No withdrawals yet" />
              ) : (
                <div className="space-y-2 text-xs">
                  {withdrawals.map((w) => (
                    <div key={w.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[var(--bg-rail)] px-3 py-2.5">
                      <div>
                        <span className="sp-mono font-semibold">
                          {formatNumber(w.amount, 6)} {w.asset}
                        </span>
                        <span className="ml-2 text-[var(--text-muted)]">on {w.chain}</span>
                        <div className="sp-mono mt-0.5 break-all text-[10px] text-[var(--text-muted)]">
                          → {w.to_address}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={STATUS_TONE[w.status] ?? "neutral"}>{w.status}</Badge>
                        {w.status === "pending" && (
                          <button
                            type="button"
                            onClick={() => void cancelWithdrawal(w.id)}
                            className="text-[var(--danger)] hover:underline"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>

      {receiveChain && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="sp-card w-full max-w-md p-6">
            <div className="flex items-center gap-2">
              <Coins className="h-5 w-5 text-[var(--accent-text)]" />
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Receive on {chainOptions.find((c) => c.key === receiveChain)?.name ?? receiveChain}
              </h2>
            </div>
            <p className="sp-mono mt-1 text-[11px] text-[var(--text-muted)]">
              This address receives the network&apos;s native coin and any listed token (e.g. USDT).
            </p>
            <div className="mt-4 space-y-3 text-xs">
              {receiveLoading ? (
                <div className="flex items-center gap-2 rounded-[12px] bg-[var(--bg-rail)] p-4 text-[var(--text-secondary)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-text)]" /> Deriving address…
                </div>
              ) : receiveAddress ? (
                <div className="space-y-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3.5">
                  <div className="sp-mono break-all text-xs font-semibold text-[var(--text-primary)]">{receiveAddress}</div>
                  <button type="button" onClick={() => void copyAddress()} className="sp-btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-[11px]">
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy address"}
                  </button>
                </div>
              ) : (
                <DataState state="failed" title="Could not load address" />
              )}
              <div className="rounded-[12px] border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-3 text-[11px] text-[var(--warning)]">
                Send only assets supported on this network. Deposits are credited after the required confirmations.
              </div>
              <button type="button" onClick={() => setReceiveChain(null)} className="sp-btn-secondary h-9 w-full text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
