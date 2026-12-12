"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2, Play, RefreshCw, XCircle } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import {
  adminApi,
  type TestCatalogOut,
  type TestRunDetail,
  type TestRunSummary,
} from "@/modules/admin/api";
import { ApiError } from "@/lib/api-client";
import { formatUtcDate } from "@/lib/format";

const STATUS_TONE: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  passed: "success",
  failed: "danger",
  error: "danger",
  skipped: "neutral",
  running: "info",
  queued: "warning",
};

export default function AdminTestRunnerPage() {
  const [catalog, setCatalog] = useState<TestCatalogOut | null>(null);
  const [runs, setRuns] = useState<TestRunSummary[]>([]);
  const [activeRun, setActiveRun] = useState<TestRunDetail | null>(null);
  const [selectedModule, setSelectedModule] = useState<string>("");
  const [selectedTest, setSelectedTest] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"cases" | "logs" | "mapping">("cases");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cat, history] = await Promise.all([adminApi.testsCatalog(), adminApi.testRuns(25)]);
      setCatalog(cat);
      setRuns(history);
      if (cat.modules.length > 0 && !selectedModule) {
        setSelectedModule(cat.modules[0].module);
        setSelectedTest(cat.modules[0].tests[0] ?? "");
      }
      if (history.length > 0 && !activeRun) {
        const detail = await adminApi.getTestRun(history[0].id);
        setActiveRun(detail);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load test runner");
    } finally {
      setLoading(false);
    }
  }, [activeRun, selectedModule]);

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isRunning = activeRun?.status === "queued" || activeRun?.status === "running";

  useEffect(() => {
    if (!isRunning || !activeRun) return;
    const id = window.setInterval(async () => {
      try {
        const [detail, history] = await Promise.all([
          adminApi.getTestRun(activeRun.id),
          adminApi.testRuns(25),
        ]);
        setActiveRun(detail);
        setRuns(history);
      } catch {
        // ignore transient polling error
      }
    }, 2000);
    return () => window.clearInterval(id);
  }, [isRunning, activeRun]);

  const moduleTests = useMemo(() => {
    return catalog?.modules.find((m) => m.module === selectedModule)?.tests ?? [];
  }, [catalog, selectedModule]);

  const trigger = async (scope: "full" | "module" | "test") => {
    setStarting(true);
    setError(null);
    try {
      const target = scope === "module" ? selectedModule : scope === "test" ? selectedTest : null;
      const run = await adminApi.runTests({ scope, target });
      setActiveRun(run);
      const history = await adminApi.testRuns(25);
      setRuns(history);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to start test run.");
    } finally {
      setStarting(false);
    }
  };

  const inspectRun = async (runId: string) => {
    try {
      const detail = await adminApi.getTestRun(runId);
      setActiveRun(detail);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load run details.");
    }
  };

  const uncovered = catalog?.feature_mapping.filter((f) => !f.covered) ?? [];

  return (
    <AdminShell
      title="Automated Test Runner"
      subtitle="Run full suite, single module, or individual test cases against an isolated test database"
    >
      <div className="space-y-6">
        {error && (
          <div role="alert" className="rounded-[12px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 py-2.5 text-xs text-[var(--danger)]">
            {error}
          </div>
        )}

        {uncovered.length > 0 && (
          <div role="alert" className="rounded-[12px] border border-[var(--warning)]/40 bg-[var(--warning)]/10 px-4 py-2.5 text-xs text-[var(--warning)]">
            Uncovered features flagged: {uncovered.map((u) => u.feature).join(", ")}
          </div>
        )}

        <Card title="Run Controls" subtitle={catalog ? `${catalog.total_tests} tests across ${catalog.modules.length} modules` : undefined}>
          <div className="grid gap-4 lg:grid-cols-12 text-xs">
            <div className="lg:col-span-3 flex items-end">
              <button
                type="button"
                disabled={starting || isRunning}
                onClick={() => void trigger("full")}
                className="sp-btn-primary inline-flex h-10 w-full items-center justify-center gap-2 text-xs disabled:opacity-50"
              >
                {starting || isRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                Run Full Suite
              </button>
            </div>

            <div className="lg:col-span-4 space-y-1">
              <label htmlFor="runner-module" className="block font-semibold text-[var(--text-secondary)]">
                Module
              </label>
              <div className="flex gap-2">
                <select
                  id="runner-module"
                  value={selectedModule}
                  onChange={(e) => {
                    setSelectedModule(e.target.value);
                    const first = catalog?.modules.find((m) => m.module === e.target.value)?.tests[0] ?? "";
                    setSelectedTest(first);
                  }}
                  className="sp-input h-10 flex-1 px-3 text-xs"
                >
                  {catalog?.modules.map((m) => (
                    <option key={m.module} value={m.module}>
                      {m.module} ({m.count})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={starting || isRunning || !selectedModule}
                  onClick={() => void trigger("module")}
                  className="sp-btn-secondary h-10 px-3 text-xs disabled:opacity-50"
                >
                  Run Module
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-1">
              <label htmlFor="runner-test" className="block font-semibold text-[var(--text-secondary)]">
                Single Test Case
              </label>
              <div className="flex gap-2">
                <select
                  id="runner-test"
                  value={selectedTest}
                  onChange={(e) => setSelectedTest(e.target.value)}
                  className="sp-input h-10 flex-1 px-3 text-xs"
                >
                  {moduleTests.map((t) => (
                    <option key={t} value={t}>
                      {t.split("::").slice(1).join("::")}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={starting || isRunning || !selectedTest}
                  onClick={() => void trigger("test")}
                  className="sp-btn-secondary h-10 px-3 text-xs disabled:opacity-50"
                >
                  Run Case
                </button>
              </div>
            </div>
          </div>
        </Card>

        {loading && <DataState state="loading" title="Loading test catalog and run history..." />}

        {!loading && activeRun && (
          <Card
            title={`Run ${activeRun.id.slice(0, 8)} (${activeRun.scope.toUpperCase()}${activeRun.target ? `: ${activeRun.target}` : ""})`}
            subtitle={`Triggered by ${activeRun.triggered_by} at ${formatUtcDate(activeRun.triggered_at)}`}
            action={
              <div className="flex items-center gap-2">
                <Badge tone={STATUS_TONE[activeRun.status] ?? "neutral"}>{activeRun.status.toUpperCase()}</Badge>
                {activeRun.duration_ms != null && (
                  <span className="sp-mono text-xs text-[var(--text-muted)]">
                    {(activeRun.duration_ms / 1000).toFixed(2)}s
                  </span>
                )}
              </div>
            }
          >
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs">
              <div className="rounded-[12px] bg-[var(--bg-rail)] p-3">
                <div className="text-[var(--text-muted)]">Total</div>
                <div className="sp-mono mt-1 text-lg font-bold">{activeRun.total}</div>
              </div>
              <div className="rounded-[12px] bg-[var(--bg-rail)] p-3">
                <div className="text-[var(--text-muted)]">Passed</div>
                <div className="sp-mono mt-1 text-lg font-bold text-[var(--accent-text)]">{activeRun.passed}</div>
              </div>
              <div className="rounded-[12px] bg-[var(--bg-rail)] p-3">
                <div className="text-[var(--text-muted)]">Failed</div>
                <div className="sp-mono mt-1 text-lg font-bold text-[var(--danger)]">{activeRun.failed}</div>
              </div>
              <div className="rounded-[12px] bg-[var(--bg-rail)] p-3">
                <div className="text-[var(--text-muted)]">Errors</div>
                <div className="sp-mono mt-1 text-lg font-bold text-[var(--danger)]">{activeRun.errors}</div>
              </div>
              <div className="rounded-[12px] bg-[var(--bg-rail)] p-3">
                <div className="text-[var(--text-muted)]">Skipped</div>
                <div className="sp-mono mt-1 text-lg font-bold">{activeRun.skipped}</div>
              </div>
            </div>

            <div className="mb-3 flex gap-2 text-xs">
              {(
                [
                  { id: "cases", label: `Test Cases (${activeRun.cases.length})` },
                  { id: "logs", label: "Raw Logs" },
                  { id: "mapping", label: `Feature Coverage (${catalog?.feature_mapping.length ?? 0})` },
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

            {tab === "cases" && (
              <div className="max-h-[420px] divide-y divide-[var(--border-subtle)] overflow-y-auto text-xs">
                {activeRun.cases.length === 0 ? (
                  <DataState state={isRunning ? "loading" : "empty"} title={isRunning ? "Running pytest..." : "No case breakdown recorded"} />
                ) : (
                  activeRun.cases.map((c) => (
                    <div key={c.nodeid} className="py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {c.status === "passed" ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 shrink-0 text-[var(--danger)]" />
                          )}
                          <span className="sp-mono truncate">{c.nodeid}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="sp-mono text-[11px] text-[var(--text-muted)]">{c.duration_ms}ms</span>
                          <Badge tone={STATUS_TONE[c.status] ?? "neutral"}>{c.status}</Badge>
                        </div>
                      </div>
                      {c.error && (
                        <pre className="sp-mono mt-2 overflow-x-auto rounded-[10px] bg-[var(--bg-rail)] p-2.5 text-[11px] text-[var(--danger)]">
                          {c.error}
                        </pre>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "logs" && (
              <pre className="sp-mono max-h-[420px] overflow-auto rounded-[12px] bg-[var(--bg-rail)] p-4 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {activeRun.raw_output || activeRun.error_message || "No output captured yet."}
              </pre>
            )}

            {tab === "mapping" && catalog && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sp-mono border-b border-[var(--border-subtle)] text-[10px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 pr-3">Feature</th>
                      <th className="py-2 pr-3">Modules</th>
                      <th className="py-2 pr-3">Tests</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {catalog.feature_mapping.map((f) => (
                      <tr key={f.feature}>
                        <td className="py-2 pr-3 font-medium">{f.feature}</td>
                        <td className="sp-mono py-2 pr-3 text-[11px] text-[var(--text-muted)]">{f.modules.join(", ")}</td>
                        <td className="sp-mono py-2 pr-3">{f.test_count}</td>
                        <td className="py-2">
                          <Badge tone={f.covered ? "success" : "danger"}>{f.covered ? "Covered" : "Missing"}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}

        <Card
          title="Run History"
          action={
            <button type="button" onClick={() => void loadAll()} className="sp-btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-xs">
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          }
        >
          {runs.length === 0 ? (
            <DataState state="empty" title="No test runs recorded yet" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="sp-mono border-b border-[var(--border-subtle)] text-[10px] uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2 pr-3">Triggered</th>
                    <th className="py-2 pr-3">By</th>
                    <th className="py-2 pr-3">Scope</th>
                    <th className="py-2 pr-3">Results</th>
                    <th className="py-2 pr-3">Duration</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {runs.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => void inspectRun(r.id)}
                      className="cursor-pointer transition-colors hover:bg-[var(--bg-hover)]"
                    >
                      <td className="sp-mono py-2.5 pr-3 text-[var(--text-muted)]">{formatUtcDate(r.triggered_at)}</td>
                      <td className="py-2.5 pr-3">{r.triggered_by}</td>
                      <td className="sp-mono py-2.5 pr-3">{r.target ? `${r.scope}: ${r.target}` : r.scope}</td>
                      <td className="sp-mono py-2.5 pr-3">
                        {r.passed}/{r.total} passed{r.failed ? ` (${r.failed} failed)` : ""}
                      </td>
                      <td className="sp-mono py-2.5 pr-3">
                        {r.duration_ms != null ? `${(r.duration_ms / 1000).toFixed(2)}s` : "-"}
                      </td>
                      <td className="py-2.5">
                        <Badge tone={STATUS_TONE[r.status] ?? "neutral"}>{r.status}</Badge>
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
