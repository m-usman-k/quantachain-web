"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AdminShell } from "@/components/layout/AdminShell";
import { Card, DataState } from "@/components/ui/Primitives";
import {
  adminApi,
  type AdminOverviewOut,
  type MetricPoint,
  type ProviderOut,
  type SystemMetricsOut,
} from "@/modules/admin/api";
import { ApiError } from "@/lib/api-client";
import { formatUtcDate } from "@/lib/format";

export default function AdminHealthPage() {
  const [overview, setOverview] = useState<AdminOverviewOut | null>(null);
  const [metrics, setMetrics] = useState<SystemMetricsOut | null>(null);
  const [history, setHistory] = useState<MetricPoint[]>([]);
  const [providers, setProviders] = useState<ProviderOut[]>([]);
  const [alertResult, setAlertResult] = useState<string | null>(null);
  const [liveMode, setLiveMode] = useState(true);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const [ov, met, hist, prov] = await Promise.all([
        adminApi.overview(),
        adminApi.systemMetrics().catch(() => null),
        adminApi.metricsHistory("24h", "5m").catch(() => []),
        adminApi.providers().catch(() => []),
      ]);
      setOverview(ov);
      setMetrics(met);
      setHistory(Array.isArray(hist) ? hist : []);
      setProviders(Array.isArray(prov) ? prov : []);
      setLastUpdatedAt(new Date().toISOString());
    } catch (err) {
      if (!silent) {
        setError(err instanceof ApiError ? err : new ApiError("Failed to load admin health"));
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    if (!liveMode) return;
    const id = window.setInterval(() => {
      void load(true);
    }, 3000);
    return () => window.clearInterval(id);
  }, [liveMode, load]);

  const handleTestAlert = async () => {
    try {
      const res = await adminApi.testAlert();
      setAlertResult(`Test alert complete — email_sent=${res.email_sent}, admins_notified=${res.admins_notified}`);
    } catch (err) {
      setAlertResult(err instanceof ApiError ? err.message : "Test alert failed.");
    }
  };

  const memPct = typeof metrics?.memory?.percent === "number" ? `${metrics.memory.percent.toFixed(1)}%` : "—";

  return (
    <AdminShell title="System Health" subtitle="Service health, CPU/RAM metrics, and provider quotas">
      {loading && <DataState state="loading" title="Loading system health…" />}
      {!loading && error && (
        <DataState state={error.isOffline ? "disconnected" : "failed"} message={error.message} onRetry={() => void load(false)} />
      )}
      {!loading && !error && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="sp-mono text-[11px] text-[var(--text-muted)]">
              {lastUpdatedAt ? `Last telemetry tick: ${formatUtcDate(lastUpdatedAt)}` : "Connecting…"}
            </span>
            <button
              type="button"
              onClick={() => setLiveMode((v) => !v)}
              className="sp-btn-secondary inline-flex items-center gap-2 px-3 py-1.5 text-xs"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  liveMode ? "bg-[var(--accent-primary)] animate-pulse" : "bg-[var(--text-muted)]"
                }`}
              />
              {liveMode ? "Live · 3s" : "Paused"}
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card title="Sources Connected">
              <div className="tabular-nums text-2xl font-bold">
                {overview ? `${overview.sources_connected} / ${overview.sources_total}` : "—"}
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                Events/min: {overview?.events_per_minute.toFixed(1) ?? "—"}
              </div>
            </Card>
            <Card title="Open Alerts (24h)">
              <div className="tabular-nums text-2xl font-bold">{overview?.open_alerts_24h ?? "—"}</div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                Uptime 24h: {overview?.uptime_pct_24h?.toFixed(2) ?? "—"}%
              </div>
            </Card>
            <Card title="CPU / Memory">
              <div className="tabular-nums text-2xl font-bold">
                {metrics ? `${metrics.cpu_percent.toFixed(1)}% / ${memPct}` : "—"}
              </div>
              {metrics && (
                <div className="mt-1 text-xs text-[var(--text-muted)]">
                  Loop lag: {metrics.event_loop_lag_ms?.toFixed(2) ?? "—"} ms · {formatUtcDate(metrics.sampled_at)}
                </div>
              )}
            </Card>
            <Card title="Registered Users">
              <div className="tabular-nums text-2xl font-bold">{overview?.registered_users ?? "—"}</div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                Active 24h: {overview?.active_users_24h ?? "—"}
              </div>
            </Card>
          </div>

          <Card title="CPU & Memory Utilization (24h)" subtitle="Sampled process telemetry">
            {history.length === 0 ? (
              <DataState state="empty" title="No historical metric samples yet" />
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={history}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="ts" tickFormatter={(v) => String(v).slice(11, 16)} stroke="var(--text-muted)" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="var(--text-muted)" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--bg-elevated)",
                        borderColor: "var(--border-strong)",
                        fontSize: "12px",
                      }}
                    />
                    <Line type="monotone" dataKey="cpu_percent" name="CPU %" stroke="#34d399" dot={false} strokeWidth={2} />
                    <Line type="monotone" dataKey="memory_percent" name="RAM %" stroke="#75d6c2" dot={false} strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card
            title="Third-Party Provider Metrics"
            subtitle="Latency, call counts, and error rates"
            action={
              <button
                type="button"
                onClick={() => void handleTestAlert()}
                className="sp-btn-secondary px-3.5 py-1.5 text-xs"
              >
                Send Test Admin Alert
              </button>
            }
          >
            {alertResult && (
              <div className="mb-3 rounded bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent-text)]">
                {alertResult}
              </div>
            )}
            {providers.length === 0 ? (
              <DataState state="empty" title="No provider metrics recorded yet" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 pr-3">Provider</th>
                      <th className="py-2 pr-3">Calls</th>
                      <th className="py-2 pr-3">Errors</th>
                      <th className="py-2">Avg Latency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                    {providers.map((p) => (
                      <tr key={p.name}>
                        <td className="py-2 pr-3 font-medium">{p.name}</td>
                        <td className="py-2 pr-3">{p.calls}</td>
                        <td className="py-2 pr-3 text-[var(--danger)]">{p.errors}</td>
                        <td className="py-2">{p.avg_latency_ms !== null ? `${p.avg_latency_ms.toFixed(1)} ms` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </AdminShell>
  );
}
