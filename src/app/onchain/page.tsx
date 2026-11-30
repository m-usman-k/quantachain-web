"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, DataState, StatusPill } from "@/components/ui/Primitives";
import {
  onchainApi,
  type ClusterGraphOut,
  type NetflowOut,
  type WalletProfileOut,
  type WhaleTransferOut,
} from "@/modules/onchain/api";
import { ApiError } from "@/lib/api-client";
import {
  formatCurrency,
  formatNumber,
  formatUtcDate,
  isValidEthAddress,
  isValidEthTxHash,
  shortenHash,
} from "@/lib/format";
import { useWebSocket } from "@/lib/ws-client";

export default function OnChainPage() {
  const [query, setQuery] = useState("");
  const [symbolFilter, setSymbolFilter] = useState("");
  const [minUsd, setMinUsd] = useState("100000");
  const [offset, setOffset] = useState(0);
  const [totalTransfers, setTotalTransfers] = useState(0);
  const [transfers, setTransfers] = useState<WhaleTransferOut[]>([]);
  const [clusters, setClusters] = useState<WalletProfileOut[]>([]);
  const [walletProfile, setWalletProfile] = useState<WalletProfileOut | null>(null);
  const [graph, setGraph] = useState<ClusterGraphOut | null>(null);
  const [selectedTxs, setSelectedTxs] = useState<WhaleTransferOut[]>([]);
  const [netflow, setNetflow] = useState<NetflowOut | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const { status: wsStatus } = useWebSocket({ path: "/ws/onchain", enabled: true });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [page, nf, cl] = await Promise.all([
        onchainApi.transfers({
          symbol: symbolFilter || undefined,
          min_usd: Number(minUsd) || 0,
          limit: 20,
          offset,
        }),
        onchainApi.netflow("ETH").catch(() => null),
        onchainApi.clusters(10).catch(() => []),
      ]);
      setTransfers(page.items);
      setTotalTransfers(page.total);
      setNetflow(nf);
      setClusters(Array.isArray(cl) ? cl : []);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Failed to load on-chain transfers"));
    } finally {
      setLoading(false);
    }
  }, [symbolFilter, minUsd, offset]);

  useEffect(() => {
    void load();
  }, [load]);

  const investigateAddress = async (addr: string) => {
    setQuery(addr);
    setValidationError(null);
    try {
      const [prof, g] = await Promise.all([
        onchainApi.walletProfile(addr).catch(() => null),
        onchainApi.walletGraph(addr),
      ]);
      setWalletProfile(prof);
      setGraph(g);
      setSelectedTxs([]);
    } catch (err) {
      setValidationError(err instanceof ApiError ? err.message : "Wallet lookup failed.");
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setValidationError(null);
    if (!trimmed) return;

    if (isValidEthAddress(trimmed)) {
      await investigateAddress(trimmed);
      return;
    }

    if (isValidEthTxHash(trimmed)) {
      try {
        const txs = await onchainApi.transferByHash(trimmed);
        setSelectedTxs(Array.isArray(txs) ? txs : []);
        setGraph(null);
        setWalletProfile(null);
      } catch (err) {
        setValidationError(err instanceof ApiError ? err.message : "Transaction not found.");
      }
      return;
    }

    setValidationError("FR3.1: Enter a valid Ethereum 0x address (42 chars) or 0x transaction hash (66 chars).");
  };

  return (
    <AppShell
      title="On-Chain Intelligence Engine"
      subtitle="UI-03: Selected Ethereum transfers, smart-money clusters, confirmation state, and address relationships"
    >
      <div className="space-y-6">
        <Card
          title="Ethereum Address & Transaction Lookup"
          subtitle="BR-12: Graph edges represent observed transfers; unverified ownership remains Unknown identity"
          action={<StatusPill status={wsStatus} label={`On-chain WS: ${wsStatus}`} />}
        >
          <form onSubmit={handleLookup} className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="0x Ethereum wallet address or 0x transaction hash…"
                aria-label="Ethereum address or transaction hash"
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] py-2 pl-9 pr-3 font-mono text-xs text-[var(--text-primary)]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={symbolFilter}
                onChange={(e) => {
                  setOffset(0);
                  setSymbolFilter(e.target.value);
                }}
                aria-label="Filter by asset"
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs"
              >
                <option value="">All Assets</option>
                <option value="ETH">ETH</option>
                <option value="BTC">BTC</option>
                <option value="USDT">USDT</option>
              </select>
              <input
                id="min-usd"
                type="number"
                min={0}
                value={minUsd}
                onChange={(e) => {
                  setOffset(0);
                  setMinUsd(e.target.value);
                }}
                aria-label="Minimum USD threshold"
                className="w-28 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs tabular-nums"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
              >
                Investigate
              </button>
            </div>
          </form>
          {validationError && (
            <p role="alert" className="mt-2 text-xs text-[var(--danger)]">
              {validationError}
            </p>
          )}
        </Card>

        {netflow && (
          <div className="grid gap-4 sm:grid-cols-4">
            <Card title="ETH Inflow" subtitle={`${netflow.window_hours}h window`}>
              <div className="tabular-nums text-lg font-bold">{formatCurrency(netflow.inflow_usd)}</div>
            </Card>
            <Card title="ETH Outflow" subtitle={`${netflow.window_hours}h window`}>
              <div className="tabular-nums text-lg font-bold">{formatCurrency(netflow.outflow_usd)}</div>
            </Card>
            <Card title="Netflow" subtitle="Inflow minus outflow">
              <div className="tabular-nums text-lg font-bold">{formatCurrency(netflow.netflow_usd)}</div>
            </Card>
            <Card title="Observed Flow Trend">
              <Badge tone="info">{netflow.trend}</Badge>
            </Card>
          </div>
        )}

        {walletProfile && (
          <Card
            title={`Wallet Profile: ${walletProfile.label || "Unknown identity"}`}
            subtitle={`${walletProfile.address} · ${walletProfile.entity_type}`}
          >
            <div className="grid gap-3 text-xs sm:grid-cols-4">
              <div>
                <div className="text-[var(--text-muted)]">Smart Money Score</div>
                <strong className="tabular-nums text-base">{walletProfile.smart_money_score}/100</strong>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Balance</div>
                <strong className="tabular-nums text-base">{formatCurrency(walletProfile.balance_usd)}</strong>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Total Volume</div>
                <strong className="tabular-nums text-base">{formatCurrency(walletProfile.total_volume_usd)}</strong>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Transactions</div>
                <strong className="tabular-nums text-base">{walletProfile.transaction_count}</strong>
              </div>
            </div>
          </Card>
        )}

        {selectedTxs.length > 0 && (
          <Card title={`Transaction ${shortenHash(selectedTxs[0].tx_hash, 10, 8)}`} subtitle="FR3.1 / FR3.4">
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {selectedTxs.map((tx) => (
                <div key={tx.id} className="grid gap-3 py-2 sm:grid-cols-4">
                  <div>
                    <span className="text-[var(--text-muted)]">Asset:</span>{" "}
                    <strong className="tabular-nums">
                      {formatNumber(tx.amount, 4)} {tx.symbol} ({formatCurrency(tx.amount_usd)})
                    </strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">From:</span>{" "}
                    <span>{tx.from_label || "Unknown identity"}</span> ({shortenHash(tx.from_address)})
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">To:</span>{" "}
                    <span>{tx.to_label || "Unknown identity"}</span> ({shortenHash(tx.to_address)})
                  </div>
                  <div>
                    <Badge tone={tx.confirmation_status === "confirmed" ? "success" : "info"}>
                      {tx.confirmation_status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {graph && (
          <Card
            title={`Observed Transfer Cluster: ${shortenHash(graph.center_address || query, 8, 6)}`}
            subtitle="FR3.3 & USE-03: Visual graph paired with accessible table alternative"
          >
            {graph.edges.length === 0 ? (
              <DataState state="empty" title="No observed transfer edges for this address" />
            ) : (
              <div className="space-y-4">
                <svg
                  viewBox="0 0 600 220"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                  role="img"
                  aria-label="Observed wallet transfer graph"
                >
                  <circle cx="300" cy="110" r="24" fill="#10b981" fillOpacity="0.25" stroke="#10b981" strokeWidth="2" />
                  <text x="300" y="114" textAnchor="middle" fill="var(--text-primary)" fontSize="10">
                    {shortenHash(graph.center_address || query, 6, 4)}
                  </text>
                  {graph.nodes.slice(0, 6).map((node, idx) => {
                    const angle = (idx / Math.min(graph.nodes.length, 6)) * Math.PI * 2;
                    const x = 300 + Math.cos(angle) * 165;
                    const y = 110 + Math.sin(angle) * 75;
                    return (
                      <g key={node.id}>
                        <line x1="300" y1="110" x2={x} y2={y} stroke="var(--border-strong)" strokeWidth="1.5" />
                        <circle cx={x} cy={y} r="14" fill="var(--bg-surface)" stroke="#38bdf8" strokeWidth="1.5" />
                        <text x={x} y={y + 24} textAnchor="middle" fill="var(--text-secondary)" fontSize="9">
                          {node.label || "Unknown identity"}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <tr>
                        <th className="py-2 pr-3">Source</th>
                        <th className="py-2 pr-3">Target</th>
                        <th className="py-2 pr-3">Symbol</th>
                        <th className="py-2">Amount (USD)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                      {graph.edges.map((edge, idx) => (
                        <tr key={idx}>
                          <td className="py-2 pr-3 font-mono">{shortenHash(edge.source)}</td>
                          <td className="py-2 pr-3 font-mono">{shortenHash(edge.target)}</td>
                          <td className="py-2 pr-3">{edge.symbol || "ETH"}</td>
                          <td className="py-2">{formatCurrency(edge.amount_usd)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card
              title="Recent Large & Whale Transfers"
              subtitle="Threshold-based filter — does not imply ownership or intent"
              action={
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    disabled={offset === 0}
                    onClick={() => setOffset(Math.max(0, offset - 20))}
                    className="rounded border border-[var(--border-strong)] px-2 py-1 disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={offset + 20 >= totalTransfers}
                    onClick={() => setOffset(offset + 20)}
                    className="rounded border border-[var(--border-strong)] px-2 py-1 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              }
            >
              {loading ? (
                <DataState state="loading" title="Loading on-chain transfers…" />
              ) : error ? (
                <DataState
                  state={error.isOffline ? "disconnected" : "failed"}
                  message={error.message}
                  onRetry={() => void load()}
                />
              ) : transfers.length === 0 ? (
                <DataState state="empty" title="No transfers match the current threshold" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <tr>
                        <th className="py-2 pr-3">Asset</th>
                        <th className="py-2 pr-3">Amount (USD)</th>
                        <th className="py-2 pr-3">From</th>
                        <th className="py-2 pr-3">To</th>
                        <th className="py-2 pr-3">Confirmation</th>
                        <th className="py-2">Observed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                      {transfers.map((tx) => (
                        <tr key={tx.id} className="hover:bg-[var(--bg-hover)]">
                          <td className="py-2.5 pr-3 font-semibold">
                            {formatNumber(tx.amount, 2)} {tx.symbol}
                          </td>
                          <td className="py-2.5 pr-3">{formatCurrency(tx.amount_usd)}</td>
                          <td className="py-2.5 pr-3">
                            <span className="block font-medium">{tx.from_label || "Unknown identity"}</span>
                            <span className="font-mono text-[11px] text-[var(--text-muted)]">
                              {shortenHash(tx.from_address)}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3">
                            <span className="block font-medium">{tx.to_label || "Unknown identity"}</span>
                            <span className="font-mono text-[11px] text-[var(--text-muted)]">
                              {shortenHash(tx.to_address)}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3">
                            <Badge tone={tx.confirmation_status === "confirmed" ? "success" : "info"}>
                              {tx.confirmation_status}
                            </Badge>
                          </td>
                          <td className="py-2.5 text-[var(--text-muted)]">{formatUtcDate(tx.block_time)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          <Card title="Smart-Money Wallets" subtitle="Click to inspect transfer cluster">
            {clusters.length === 0 ? (
              <DataState state="empty" title="No tracked wallet clusters" />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {clusters.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => void investigateAddress(w.address)}
                    className="flex w-full items-center justify-between py-2.5 text-left hover:bg-[var(--bg-hover)]"
                  >
                    <div>
                      <div className="font-medium">{w.label || "Unknown identity"}</div>
                      <div className="font-mono text-[11px] text-[var(--text-muted)]">{shortenHash(w.address)}</div>
                    </div>
                    <Badge tone="success">Score {w.smart_money_score}</Badge>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
