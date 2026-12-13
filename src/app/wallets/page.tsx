"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Copy, Loader2, RefreshCw, ShieldAlert, Wallet } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import { useAuth } from "@/lib/auth-context";
import { walletsApi, type WalletNetwork, type WalletOut, type WalletTransactionOut, type WithdrawalOut } from "@/modules/wallets/api";
import { ApiError } from "@/lib/api-client";
import { formatNumber, formatUtcDate } from "@/lib/format";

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

export default function WalletsPage() {
  const { user } = useAuth();
  const kycApproved = user?.kyc_status === "approved";
  const [wallets, setWallets] = useState<WalletOut[]>([]);
  const [networks, setNetworks] = useState<WalletNetwork[]>([]);
  const [transactions, setTransactions] = useState<WalletTransactionOut[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalOut[]>([]);
  const [tab, setTab] = useState<Tab>("wallets");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [disabled, setDisabled] = useState(false);

  const [receiveChain, setReceiveChain] = useState<string | null>(null);
  const [receiveAddress, setReceiveAddress] = useState<string | null>(null);
  const [receiveLoading, setReceiveLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const [wdChain, setWdChain] = useState("ethereum");
  const [wdAsset, setWdAsset] = useState("USDT");
  const [wdAmount, setWdAmount] = useState("");
  const [wdAddress, setWdAddress] = useState("");
  const [wdSubmitting, setWdSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [wdError, setWdError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [w, n, tx, wds] = await Promise.all([
        walletsApi.list(),
        walletsApi.networks().catch(() => []),
        walletsApi.transactions(30, 0),
        walletsApi.listWithdrawals(30, 0),
      ]);
      setWallets(w);
      setNetworks(n);
      setTransactions(tx.items);
      setWithdrawals(wds.items);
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

  const grouped = useMemo(() => {
    const map = new Map<string, WalletOut[]>();
    for (const w of wallets) {
      const rows = map.get(w.chain) ?? [];
      rows.push(w);
      map.set(w.chain, rows);
    }
    return Array.from(map.entries());
  }, [wallets]);

  const selectedNetwork = useMemo(() => networks.find((n) => n.key === wdChain), [networks, wdChain]);

  const funded = wallets.filter((w) => w.total > 0);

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
      <div className="space-y-4">
        <div className="sp-card flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
          <div className="flex items-center gap-2.5">
            <Wallet className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
            <span className="text-[var(--text-secondary)]">
              Your custodial multi-chain wallets. Deposit to any address below to fund trading, and withdraw to any
              external address.
            </span>
          </div>
          <button type="button" onClick={() => void load()} className="sp-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
          </button>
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

        <div className="flex flex-wrap gap-2 text-xs">
          {(
            [
              { id: "wallets", label: `Wallets (${funded.length} funded)` },
              { id: "activity", label: `Activity (${transactions.length})` },
              { id: "withdrawals", label: `Withdrawals (${withdrawals.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-[10px] px-3 py-1.5 font-semibold transition-colors ${
                tab === t.id
                  ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <DataState state="loading" title="Loading wallets…" />
        ) : tab === "wallets" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {grouped.map(([chain, rows]) => (
              <Card
                key={chain}
                title={rows[0]?.chain_name ?? chain}
                subtitle={`Network · ${chain}`}
                action={
                  <button
                    type="button"
                    onClick={() => void openReceive(chain)}
                    className="sp-btn-secondary h-8 px-3 text-[11px]"
                  >
                    Receive
                  </button>
                }
              >
                <table className="w-full text-left text-xs">
                  <thead className="sp-mono border-b border-[var(--border-subtle)] text-[10px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 pr-3">Asset</th>
                      <th className="py-2 pr-3">Available</th>
                      <th className="py-2 pr-3">Locked</th>
                      <th className="py-2">Total</th>
                    </tr>
                  </thead>
                  <tbody className="sp-mono divide-y divide-[var(--border-subtle)] tabular-nums">
                    {rows.map((w) => (
                      <tr key={`${w.chain}-${w.asset}`}>
                        <td className="py-2.5 pr-3 font-semibold">{w.asset}</td>
                        <td className="py-2.5 pr-3">{formatNumber(w.available, 6)}</td>
                        <td className="py-2.5 pr-3 text-[var(--text-muted)]">{formatNumber(w.locked, 6)}</td>
                        <td className="py-2.5">{formatNumber(w.total, 6)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            ))}
          </div>
        ) : tab === "activity" ? (
          <Card title="Wallet activity" subtitle="Deposits, withdrawals and trade settlements">
            {transactions.length === 0 ? (
              <DataState state="empty" title="No wallet activity yet" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sp-mono border-b border-[var(--border-subtle)] text-[10px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 pr-3">When</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Asset</th>
                      <th className="py-2 pr-3">Amount</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Tx</th>
                    </tr>
                  </thead>
                  <tbody className="sp-mono divide-y divide-[var(--border-subtle)] tabular-nums">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2.5 pr-3 text-[var(--text-muted)]">{formatUtcDate(tx.created_at)}</td>
                        <td className="py-2.5 pr-3 capitalize">
                          <span className={tx.direction === "credit" ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}>
                            {tx.direction === "credit" ? "+" : "−"}
                          </span>{" "}
                          {tx.type}
                        </td>
                        <td className="py-2.5 pr-3">{tx.asset}</td>
                        <td className="py-2.5 pr-3">{formatNumber(tx.amount, 6)}</td>
                        <td className="py-2.5 pr-3">
                          <Badge tone={STATUS_TONE[tx.status] ?? "neutral"}>{tx.status}</Badge>
                        </td>
                        <td className="py-2.5">
                          {tx.tx_hash ? (
                            <span className="text-[var(--text-muted)]">{tx.tx_hash.slice(0, 10)}…</span>
                          ) : (
                            <span className="text-[var(--text-muted)]">-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Receive on {grouped.find(([c]) => c === receiveChain)?.[1][0]?.chain_name ?? receiveChain}
            </h2>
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
