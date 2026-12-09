"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/layout/AdminShell";
import { Badge, Card, DataState, StatusPill } from "@/components/ui/Primitives";
import { adminApi, type JobOut } from "@/modules/admin/api";
import { marketApi, type IngestionOverview } from "@/modules/market/api";
import { formatUtcDate } from "@/lib/format";

export default function AdminSourcesPage() {
  const [ingestion, setIngestion] = useState<IngestionOverview | null>(null);
  const [jobs, setJobs] = useState<JobOut[]>([]);
  const [liveMode, setLiveMode] = useState(true);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [ing, jb] = await Promise.all([
        marketApi.ingestion().catch(() => null),
        adminApi.jobs().catch(() => []),
      ]);
      setIngestion(ing);
      setJobs(Array.isArray(jb) ? jb : []);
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

  const sources = ingestion?.sources ?? [];

  return (
    <AdminShell title="Sources & Jobs" subtitle="Ingestion source health and background workers">
      <div className="space-y-6">
        <Card
          title="Ingestion Sources"
          subtitle={
            ingestion
              ? `Worker online: ${ingestion.worker_online ? "Yes" : "No"} · Events/min: ${ingestion.events_per_minute.toFixed(1)}`
              : "Source-specific freshness, failures, and event counts"
          }
          action={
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
          }
        >
          {loading ? (
            <DataState state="loading" title="Loading sources…" />
          ) : sources.length === 0 ? (
            <DataState state="empty" title="No ingestion sources registered" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2 pr-3">Source</th>
                    <th className="py-2 pr-3">Kind</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Events / Errors</th>
                    <th className="py-2 pr-3">Last Event</th>
                    <th className="py-2">Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                  {sources.map((s) => (
                    <tr key={s.name}>
                      <td className="py-2 pr-3 font-medium">{s.label || s.name}</td>
                      <td className="py-2 pr-3">{s.kind}</td>
                      <td className="py-2 pr-3">
                        <StatusPill
                          status={!s.stale && (s.status === "connected" || s.status === "live") ? "live" : "degraded"}
                          label={s.stale ? `${s.status} (stale)` : s.status}
                        />
                      </td>
                      <td className="py-2 pr-3">
                        {s.events_total} / <span className="text-[var(--danger)]">{s.error_count}</span>
                      </td>
                      <td className="py-2 pr-3 text-[var(--text-muted)]">{formatUtcDate(s.last_event_at)}</td>
                      <td className="py-2">
                        <button
                          type="button"
                          onClick={() => void marketApi.toggleSource(s.name, !s.enabled).then(() => load())}
                          className="sp-btn-secondary px-2.5 py-1 text-xs"
                        >
                          {s.enabled ? "Disable" : "Enable"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Background Job Scheduler" subtitle="Pause, resume, or trigger immediate worker execution">
          {jobs.length === 0 ? (
            <DataState state="empty" title="No scheduled jobs found" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2 pr-3">Job</th>
                    <th className="py-2 pr-3">Module</th>
                    <th className="py-2 pr-3">Interval</th>
                    <th className="py-2 pr-3">State</th>
                    <th className="py-2">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {jobs.map((j) => (
                    <tr key={j.name}>
                      <td className="py-2 pr-3 font-medium">{j.name}</td>
                      <td className="py-2 pr-3">{j.module || "-"}</td>
                      <td className="py-2 pr-3 tabular-nums">{j.interval_seconds ?? "-"}s</td>
                      <td className="py-2 pr-3">
                        <Badge tone={j.paused ? "warning" : "success"}>{j.paused ? "Paused" : "Active"}</Badge>
                      </td>
                      <td className="py-2">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void (j.paused ? adminApi.resumeJob(j.name) : adminApi.pauseJob(j.name)).then(() => load())}
                            className="sp-btn-secondary px-2.5 py-1 text-xs"
                          >
                            {j.paused ? "Resume" : "Pause"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void adminApi.runJob(j.name).then(() => load())}
                            className="sp-btn-primary px-2.5 py-1 text-xs"
                          >
                            Run Now
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
