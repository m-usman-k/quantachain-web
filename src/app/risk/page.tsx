"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ShieldAlert, Check, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, DataState, StatusPill } from "@/components/ui/Primitives";
import {
  fraudApi,
  type BlacklistOut,
  type FraudAlertOut,
  type FraudStatsOut,
  type ProjectScoreOut,
  type ScanOut,
  type WatchedPairOut,
} from "@/modules/fraud/api";
import { ApiError } from "@/lib/api-client";
import { formatCurrency, formatUtcDate, isValidEthAddress, shortenHash } from "@/lib/format";

export default function RiskPage() {
  const [scanMode, setScanMode] = useState<"address" | "source">("address");
  const [chain, setChain] = useState("eth");
  const [address, setAddress] = useState("");
  const [sourceCode, setSourceCode] = useState("");
  const [stats, setStats] = useState<FraudStatsOut | null>(null);
  const [scanResult, setScanResult] = useState<ScanOut | null>(null);
  const [projectScore, setProjectScore] = useState<ProjectScoreOut | null>(null);
  const [alerts, setAlerts] = useState<FraudAlertOut[]>([]);
  const [watchedPairs, setWatchedPairs] = useState<WatchedPairOut[]>([]);
  const [newPairAddress, setNewPairAddress] = useState("");
  const [newPairSymbol, setNewPairSymbol] = useState("");
  const [blacklist, setBlacklist] = useState<BlacklistOut[]>([]);
  const [blQuery, setBlQuery] = useState("");
  const [blCheckResult, setBlCheckResult] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [st, alertPage, pairs, bl] = await Promise.all([
        fraudApi.stats().catch(() => null),
        fraudApi.alerts(25, 0).catch(() => ({ items: [], total: 0, limit: 25, offset: 0 })),
        fraudApi.watchedPairs().catch(() => []),
        fraudApi.blacklist().catch(() => []),
      ]);
      setStats(st);
      setAlerts(alertPage.items);
      setWatchedPairs(Array.isArray(pairs) ? pairs : []);
      setBlacklist(Array.isArray(bl) ? bl : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setScanError(null);
    setScanning(true);
    try {
      if (scanMode === "address") {
        const trimmed = address.trim();
        if (!isValidEthAddress(trimmed)) {
          setScanError("Enter a valid 0x contract or token address (42 hex characters).");
          setScanning(false);
          return;
        }
        const [scan, score] = await Promise.all([
          fraudApi.scan(chain, trimmed),
          fraudApi.projectScore(chain, trimmed).catch(() => null),
        ]);
        setScanResult(scan);
        setProjectScore(score);
      } else {
        if (!sourceCode.trim()) {
          setScanError("Paste Solidity source code to analyze.");
          setScanning(false);
          return;
        }
        const scan = await fraudApi.scanSource(chain, sourceCode.trim(), "PastedContract");
        setScanResult(scan);
        setProjectScore(null);
      }
    } catch (err) {
      setScanError(err instanceof ApiError ? err.message : "Contract scan failed.");
    } finally {
      setScanning(false);
    }
  };

  const handleAddPair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEthAddress(newPairAddress)) return;
    try {
      await fraudApi.addWatchedPair(chain, newPairAddress.trim(), newPairSymbol.trim() || undefined);
      setNewPairAddress("");
      setNewPairSymbol("");
      await load();
    } catch {
      // ignore if unauthenticated
    }
  };

  const handleCheckBlacklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEthAddress(blQuery)) {
      setBlCheckResult("Enter a valid 0x address to check.");
      return;
    }
    try {
      const hit = await fraudApi.checkBlacklist(blQuery.trim());
      setBlCheckResult(hit ? `FLAGGED (${hit.status}): ${hit.reason}` : "Address not present in AML blacklist.");
    } catch {
      setBlCheckResult("Unable to check blacklist.");
    }
  };

  const handleAck = async (id: string) => {
    try {
      const updated = await fraudApi.acknowledgeAlert(id);
      setAlerts((prev) => prev.map((a) => (a.id === id ? updated : a)));
    } catch {
      // ignore if unauthenticated
    }
  };

  return (
    <AppShell
      title="Risk Assessment & Contract Analysis"
      subtitle="UI-06: Category-separated risk evidence, Slither/SWC static findings, DEX pair watcher, and AML blacklist"
    >
      <div className="space-y-6">
        {stats && (
          <div className="grid gap-4 sm:grid-cols-4">
            <Card title="Total Scans">
              <div className="tabular-nums text-xl font-bold">{stats.total_scans}</div>
            </Card>
            <Card title="Monitored DEX Pairs">
              <div className="tabular-nums text-xl font-bold">{stats.monitored_pairs}</div>
            </Card>
            <Card title="Blacklisted Addresses">
              <div className="tabular-nums text-xl font-bold">{stats.blacklisted_addresses}</div>
            </Card>
            <Card title="Avg Project Score">
              <div className="tabular-nums text-xl font-bold">
                {stats.average_project_score !== null ? stats.average_project_score.toFixed(1) : "—"}
              </div>
            </Card>
          </div>
        )}

        <Card
          title="Smart Contract & Token Risk Inspector"
          subtitle="FR6.1–FR6.3 & BR-06: Unsupported contracts yield Not Assessed — never an implied safe result"
          action={
            <div className="flex gap-1 text-xs">
              <button
                type="button"
                onClick={() => setScanMode("address")}
                className={`rounded px-2.5 py-1 ${scanMode === "address" ? "bg-[var(--accent-soft)] text-[var(--accent-text)]" : "text-[var(--text-muted)]"}`}
              >
                By Address
              </button>
              <button
                type="button"
                onClick={() => setScanMode("source")}
                className={`rounded px-2.5 py-1 ${scanMode === "source" ? "bg-[var(--accent-soft)] text-[var(--accent-text)]" : "text-[var(--text-muted)]"}`}
              >
                Paste Solidity
              </button>
            </div>
          }
        >
          <form onSubmit={handleScan} className="space-y-3">
            {scanMode === "address" ? (
              <div className="flex flex-col gap-3 sm:flex-row">
                <select
                  value={chain}
                  onChange={(e) => setChain(e.target.value)}
                  aria-label="Blockchain network"
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                >
                  <option value="eth">Ethereum</option>
                  <option value="bsc">BNB Smart Chain</option>
                  <option value="polygon">Polygon</option>
                </select>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="0x contract or token address…"
                  aria-label="Contract address"
                  className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 font-mono text-xs"
                />
                <button
                  type="submit"
                  disabled={scanning}
                  className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  {scanning ? "Scanning…" : "Inspect Contract"}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <textarea
                  rows={5}
                  value={sourceCode}
                  onChange={(e) => setSourceCode(e.target.value)}
                  placeholder="// SPDX-License-Identifier: MIT&#10;pragma solidity ^0.8.20; ..."
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 font-mono text-xs"
                />
                <button
                  type="submit"
                  disabled={scanning}
                  className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  {scanning ? "Scanning…" : "Analyze Solidity Source"}
                </button>
              </div>
            )}
          </form>
          {scanError && (
            <p role="alert" className="mt-2 text-xs text-[var(--danger)]">
              {scanError}
            </p>
          )}
        </Card>

        {(scanResult || projectScore) && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card title="Contract Risk" subtitle={scanResult ? `${scanResult.kind} scan` : "Static analysis"}>
              <StatusPill
                status={
                  scanResult
                    ? scanResult.findings.length > 0
                      ? "degraded"
                      : scanResult.verified
                        ? "live"
                        : "not_assessed"
                    : "not_assessed"
                }
                label={scanResult ? `${scanResult.risk_label} (${scanResult.risk_score}/100)` : "Not Assessed"}
              />
            </Card>
            <Card title="Transparency & Liquidity" subtitle="Project score">
              <StatusPill
                status={projectScore ? "live" : "not_assessed"}
                label={projectScore ? `${projectScore.label} (${projectScore.score}/100)` : "Not Assessed"}
              />
            </Card>
            {projectScore?.components?.slice(0, 2).map((comp) => (
              <Card key={comp.name} title={comp.name} subtitle={comp.detail || "Evidence component"}>
                <div className="tabular-nums text-lg font-bold">
                  {comp.score}
                  {comp.max ? ` / ${comp.max}` : ""}
                </div>
              </Card>
            ))}
          </div>
        )}

        {scanResult && (
          <Card
            title={`Static Analysis Findings (${shortenHash(scanResult.address || "Source")})`}
            subtitle={`Scanned at ${formatUtcDate(scanResult.created_at)} · Verified source: ${scanResult.verified ? "Yes" : "No (bytecode/pasted)"}`}
          >
            {scanResult.findings.length === 0 ? (
              <DataState state="empty" title="No supported detector findings flagged" message="Absence of findings does not guarantee contract safety." />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {scanResult.findings.map((f) => (
                  <div key={f.id} className="py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={f.severity === "high" || f.severity === "critical" ? "danger" : "warning"}>
                        {f.severity}
                      </Badge>
                      <span className="font-semibold">{f.title}</span>
                      {f.swc && <Badge>{f.swc}</Badge>}
                      {f.function && <span className="font-mono text-[var(--text-muted)]">{f.function}()</span>}
                    </div>
                    <p className="mt-1 text-[var(--text-secondary)]">{f.description}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">Recommendation: {f.recommendation}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Risk & Fraud Alerts" subtitle="FR6.4 & FR6.5: Deduplicated alerts with independent finding retention">
            {loading ? (
              <DataState state="loading" title="Loading alerts…" />
            ) : alerts.length === 0 ? (
              <DataState state="empty" title="No active fraud alerts" />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {alerts.map((alert) => {
                  const acked = Boolean(alert.acknowledged_at);
                  return (
                    <div key={alert.id} className="py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 font-semibold">
                            <ShieldAlert className="h-3.5 w-3.5 text-[var(--warning)]" />
                            <span>{alert.title}</span>
                            <Badge tone={alert.severity === "critical" ? "danger" : "warning"}>{alert.severity}</Badge>
                          </div>
                          <p className="mt-1 text-[var(--text-secondary)]">{alert.body}</p>
                          <div className="mt-1 text-[11px] text-[var(--text-muted)]">{formatUtcDate(alert.created_at)}</div>
                        </div>
                        <button
                          type="button"
                          disabled={acked}
                          onClick={() => void handleAck(alert.id)}
                          className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--border-strong)] px-2.5 py-1 text-[11px] disabled:opacity-50"
                        >
                          <Check className="h-3 w-3" />
                          {acked ? "Acknowledged" : "Acknowledge"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card title="Watched DEX Liquidity Pairs" subtitle="FR6.1: Monitor liquidity withdrawals & rug-pull signals">
            <form onSubmit={handleAddPair} className="mb-3 flex flex-wrap gap-2 text-xs">
              <input
                type="text"
                value={newPairAddress}
                onChange={(e) => setNewPairAddress(e.target.value)}
                placeholder="0x DEX pair address"
                className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 font-mono"
              />
              <input
                type="text"
                value={newPairSymbol}
                onChange={(e) => setNewPairSymbol(e.target.value)}
                placeholder="Symbol"
                className="w-20 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
              />
              <button type="submit" className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 font-semibold text-white">
                Watch
              </button>
            </form>
            {watchedPairs.length === 0 ? (
              <DataState state="empty" title="No watched DEX pairs" />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {watchedPairs.map((pair) => (
                  <div key={pair.id} className="flex items-center justify-between py-2">
                    <div>
                      <div className="font-medium">
                        {pair.base_symbol || shortenHash(pair.pair_address)} · {pair.dex || pair.chain}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Liquidity: {formatCurrency(pair.last_liquidity_usd)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void fraudApi.removeWatchedPair(pair.id).then(() => load())}
                      aria-label="Remove watched pair"
                      className="text-[var(--danger)] hover:opacity-80"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <Card title="AML Blacklist Lookup & Registry" subtitle="Flagged addresses">
          <form onSubmit={handleCheckBlacklist} className="mb-3 flex flex-wrap gap-2 text-xs">
            <input
              type="text"
              value={blQuery}
              onChange={(e) => setBlQuery(e.target.value)}
              placeholder="Check 0x address against AML blacklist…"
              className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 font-mono"
            />
            <button type="submit" className="rounded-lg border border-[var(--border-strong)] px-3 py-1.5 font-medium hover:bg-[var(--bg-hover)]">
              Check Address
            </button>
          </form>
          {blCheckResult && (
            <div className="mb-3 rounded bg-[var(--bg-elevated)] px-3 py-2 text-xs">{blCheckResult}</div>
          )}
          {blacklist.length === 0 ? (
            <DataState state="empty" title="No blacklisted addresses loaded" />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {blacklist.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-mono font-medium">{shortenHash(item.address, 8, 6)}</div>
                    <div className="text-[var(--text-muted)]">{item.reason}</div>
                  </div>
                  <Badge tone={item.status === "blocked" ? "danger" : "neutral"}>
                    {item.chain} · {item.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
