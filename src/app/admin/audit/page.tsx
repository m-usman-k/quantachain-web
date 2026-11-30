"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import { adminApi, type AuditLogAdminOut, type LogRecordOut } from "@/modules/admin/api";
import { formatUtcDate, shortenHash } from "@/lib/format";

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditLogAdminOut[]>([]);
  const [appLogs, setAppLogs] = useState<LogRecordOut[]>([]);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [page, recent] = await Promise.all([
        adminApi.auditLogs(50, 0),
        adminApi.recentLogs(30).catch(() => []),
      ]);
      setLogs(page.items);
      setAppLogs(Array.isArray(recent) ? recent : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleVerify = async () => {
    const res = await adminApi.verifyAudit();
    setVerifyMsg(`Hash chain ${res.valid ? "VALID" : "INVALID"} (${res.checked} entries checked)`);
  };

  const handleExport = async (format: "csv" | "json") => {
    const raw = await adminApi.exportAudit(format);
    const content = typeof raw === "string" ? raw : JSON.stringify(raw, null, 2);
    const blob = new Blob([content], { type: format === "csv" ? "text/csv" : "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `quantachain-audit.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell title="Audit Trail & Application Logs" subtitle="FR7.5 & SEC-05: Protected security & admin audit events">
      <div className="space-y-6">
        <Card
          title="Hash-Chained Audit Events"
          action={
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleExport("csv")}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => void handleExport("json")}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
              >
                <Download className="h-3.5 w-3.5" />
                JSON
              </button>
              <button
                type="button"
                onClick={() => void handleVerify()}
                className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
              >
                Verify Hash Chain
              </button>
            </div>
          }
        >
          {verifyMsg && (
            <div className="mb-3 rounded bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent-text)]">
              {verifyMsg}
            </div>
          )}
          {loading ? (
            <DataState state="loading" title="Loading audit logs…" />
          ) : logs.length === 0 ? (
            <DataState state="empty" title="No audit events recorded" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Actor</th>
                    <th className="py-2 pr-3">Action / Resource</th>
                    <th className="py-2 pr-3">Outcome</th>
                    <th className="py-2">Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 pr-3 text-[var(--text-muted)]">{formatUtcDate(l.created_at)}</td>
                      <td className="py-2 pr-3">{l.actor_email || "system"}</td>
                      <td className="py-2 pr-3 font-medium">
                        {l.action} <span className="text-[var(--text-muted)]">({l.resource})</span>
                      </td>
                      <td className="py-2 pr-3">
                        <Badge tone={l.outcome === "success" ? "success" : "danger"}>{l.outcome}</Badge>
                      </td>
                      <td className="py-2 font-mono text-[var(--text-muted)]">{shortenHash(l.hash, 8, 6)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Recent Application Logs" subtitle="Structured backend log records (secrets redacted)">
          {appLogs.length === 0 ? (
            <DataState state="empty" title="No recent log records" />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] font-mono text-[11px]">
              {appLogs.map((rec, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2 py-1.5">
                  <span className="text-[var(--text-muted)]">{rec.timestamp}</span>
                  <Badge tone={rec.level === "error" || rec.level === "critical" ? "danger" : "neutral"}>
                    {rec.level}
                  </Badge>
                  <span>{rec.event}</span>
                  {rec.request_id && <span className="text-[var(--text-muted)]">req={rec.request_id}</span>}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
