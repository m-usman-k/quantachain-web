"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Loader2, RefreshCw, X } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import { adminApi, type HotWalletOut } from "@/modules/admin/api";
import type { WithdrawalOut } from "@/modules/wallets/api";
import { ApiError } from "@/lib/api-client";
import { formatNumber, formatUtcDate } from "@/lib/format";

const STATUS_TABS = ["pending", "approved", "broadcast", "confirmed", "failed", "all"] as const;

const STATUS_TONE: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  confirmed: "success",
  pending: "warning",
  approved: "info",
  broadcast: "info",
  broadcasting: "info",
  failed: "danger",
  rejected: "danger",
  canceled: "neutral",
};

export default function AdminWithdrawalsPage() {
  const [statusTab, setStatusTab] = useState<(typeof STATUS_TABS)[number]>("pending");
  const [items, setItems] = useState<WithdrawalOut[]>([]);
  const [hotWallets, setHotWallets] = useState<HotWalletOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [selected, setSelected] = useState<WithdrawalOut | null>(null);
  const [note, setNote] = useState("");
  const [txHash, setTxHash] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, hw] = await Promise.all([
        adminApi.walletWithdrawals(statusTab === "all" ? "" : statusTab, 50, 0),
        adminApi.hotWallets().catch(() => []),
      ]);
      setItems(res.items ?? []);
      setHotWallets(hw);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Failed to load withdrawals"));
    } finally {
      setLoading(false);
    }
  }, [statusTab]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (approve: boolean) => {
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    try {
      const updated = await adminApi.decideWithdrawal(selected.id, approve, note.trim() || undefined);
      setMessage(`Withdrawal ${updated.status}.${updated.error ? ` (${updated.error})` : ""}`);
      setSelected(null);
      setNote("");
      await load();
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : "Decision failed.");
    } finally {
      setBusy(false);
    }
  };

  const markSent = async () => {
    if (!selected || !txHash.trim()) {
      setMessage("Enter the broadcast transaction hash first.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const updated = await adminApi.markWithdrawalSent(selected.id, txHash.trim());
      setMessage(`Marked ${updated.status}.`);
      setSelected(null);
      setTxHash("");
      await load();
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : "Could not attach the transaction hash.");
    } finally {
      setBusy(false);
    }
  };

  const runJob = async (job: "scan" | "sweep") => {
    setMessage(null);
    try {
      const res = job === "scan" ? await adminApi.scanDeposits() : await adminApi.runSweep();
      setMessage(`${job === "scan" ? "Deposit scan" : "Sweep"} finished: ${JSON.stringify(res)}`);
      await load();
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : `${job} failed.`);
    }
  };

  return (
    <AdminShell title="Withdrawals">
      <div className="space-y-4">
        <div className="sp-card flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
          <span className="text-[var(--text-secondary)]">
            Approving an EVM or TRON withdrawal signs and broadcasts it on-chain immediately. Rejecting releases the
            locked funds back to the user.
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void runJob("scan")}
              className="sp-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Scan deposits now
            </button>
            <button
              type="button"
              onClick={() => void runJob("sweep")}
              className="sp-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Sweep now
            </button>
            <button
              type="button"
              onClick={() => void load()}
              className="sp-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusTab(tab)}
              className={`rounded-[10px] px-3 py-1.5 font-semibold capitalize transition-colors ${
                statusTab === tab
                  ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {hotWallets.length > 0 && (
          <Card title="Hot wallets" subtitle="Native gas that funds sweeps and withdrawals">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {hotWallets.map((h) => (
                <div
                  key={h.chain}
                  className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--bg-rail)] px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold uppercase text-[var(--text-primary)]">{h.chain_name}</div>
                    <div className="sp-mono truncate text-[10px] text-[var(--text-muted)]">{h.address}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="sp-mono tabular-nums">
                      {formatNumber(h.balance, 6)} {h.asset}
                    </div>
                    <Badge tone={h.low ? "danger" : "success"}>{h.low ? "Low gas" : "OK"}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {message && (
          <div role="status" className="rounded-[12px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-4 py-2.5 text-xs text-[var(--accent-text)]">
            {message}
          </div>
        )}

        <Card title="Withdrawal requests">
          {loading ? (
            <DataState state="loading" title="Loading withdrawals…" />
          ) : error ? (
            <DataState state="failed" title="Failed to load" message={error.message} onRetry={() => void load()} />
          ) : items.length === 0 ? (
            <DataState state="empty" title="Nothing to review" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="sp-mono border-b border-[var(--border-subtle)] text-[10px] uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2 pr-3">When</th>
                    <th className="py-2 pr-3">User</th>
                    <th className="py-2 pr-3">Network</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2 pr-3">To</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="sp-mono divide-y divide-[var(--border-subtle)] tabular-nums">
                  {items.map((w) => (
                    <tr key={w.id}>
                      <td className="py-2.5 pr-3 text-[var(--text-muted)]">{formatUtcDate(w.created_at)}</td>
                      <td className="py-2.5 pr-3">{w.user_id.slice(0, 8)}…</td>
                      <td className="py-2.5 pr-3 uppercase">{w.chain}</td>
                      <td className="py-2.5 pr-3">
                        {formatNumber(w.amount, 6)} {w.asset}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="break-all text-[var(--text-muted)]">{w.to_address.slice(0, 14)}…</span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={STATUS_TONE[w.status] ?? "neutral"}>{w.status}</Badge>
                      </td>
                      <td className="py-2.5">
                        {w.status === "pending" || w.status === "approved" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelected(w);
                              setNote(w.admin_note ?? "");
                              setTxHash(w.tx_hash ?? "");
                              setMessage(null);
                            }}
                            className="text-[var(--accent-text)] hover:underline"
                          >
                            Review
                          </button>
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
      </div>

      {selected && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="sp-card w-full max-w-md p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">Review withdrawal</h2>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close"
                className="rounded-[10px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="sp-mono space-y-1 rounded-[12px] bg-[var(--bg-rail)] p-3 text-xs">
              <div>
                User: <strong>{selected.user_id}</strong>
              </div>
              <div>
                Network: <strong className="uppercase">{selected.chain}</strong> · Amount:{" "}
                <strong>
                  {formatNumber(selected.amount, 6)} {selected.asset}
                </strong>
              </div>
              <div className="break-all">
                To: <strong>{selected.to_address}</strong>
              </div>
              <div>
                Status: <strong className="uppercase">{selected.status}</strong>
              </div>
            </div>

            <label htmlFor="wd-note" className="mt-4 block text-[11px] text-[var(--text-secondary)]">
              Note
            </label>
            <input
              id="wd-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="sp-input mt-1 h-10 w-full px-3 text-xs"
              placeholder="Optional review note"
            />

            {selected.status === "approved" && (
              <>
                <label htmlFor="wd-tx" className="mt-3 block text-[11px] text-[var(--text-secondary)]">
                  Transaction hash (manual broadcast)
                </label>
                <input
                  id="wd-tx"
                  value={txHash}
                  onChange={(e) => setTxHash(e.target.value)}
                  className="sp-input sp-mono mt-1 h-10 w-full px-3 text-xs"
                  placeholder="0x… or TRON txID"
                />
              </>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              {selected.status === "pending" && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide(true)}
                    className="sp-btn-primary inline-flex h-10 flex-1 items-center justify-center gap-1.5 text-xs disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    Approve &amp; broadcast
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide(false)}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] border border-[var(--danger)]/40 text-xs text-[var(--danger)] disabled:opacity-60"
                  >
                    Reject
                  </button>
                </>
              )}
              {selected.status === "approved" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void markSent()}
                  className="sp-btn-primary inline-flex h-10 w-full items-center justify-center gap-1.5 text-xs disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Attach transaction hash
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
