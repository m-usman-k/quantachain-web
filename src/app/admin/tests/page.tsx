"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Terminal,
  X,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import {
  adminApi,
  type TestCatalogOut,
  type TestCaseOut,
  type TestRunDetail,
  type TestRunSummary,
  type TestSourceOut,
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

const TOOL_LABELS: Record<string, string> = {
  all: "All Suites",
  pytest: "Pytest",
  vitest: "Vitest",
  playwright: "Playwright",
  selenium: "Selenium",
  cypress: "Cypress",
};

function detectTool(nodeid: string): string {
  if (nodeid.startsWith("playwright::")) return "playwright";
  if (nodeid.startsWith("selenium::")) return "selenium";
  if (nodeid.startsWith("vitest::")) return "vitest";
  if (nodeid.startsWith("cypress::")) return "cypress";
  return "pytest";
}

export default function AdminTestRunnerPage() {
  const [catalog, setCatalog] = useState<TestCatalogOut | null>(null);
  const [runs, setRuns] = useState<TestRunSummary[]>([]);
  const [activeRun, setActiveRun] = useState<TestRunDetail | null>(null);
  const [toolFilter, setToolFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [caseSearch, setCaseSearch] = useState<string>("");
  const [selectedModule, setSelectedModule] = useState<string>("");
  const [selectedTest, setSelectedTest] = useState<string>("");
  const [expandedCase, setExpandedCase] = useState<string | null>(null);
  const [zoomImage, setZoomImage] = useState<{ src: string; title: string } | null>(null);
  const [codeModal, setCodeModal] = useState<{
    nodeid: string;
    loading: boolean;
    data?: TestSourceOut;
    error?: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"cases" | "logs" | "mapping">("cases");

  const loadAll = useCallback(async (refreshCatalog = false) => {
    setLoading(true);
    setError(null);
    try {
      const [cat, history] = await Promise.all([
        adminApi.testsCatalog(refreshCatalog),
        adminApi.testRuns(25),
      ]);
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
        if (detail.cases.length === 1 && detail.status !== "running" && detail.status !== "queued") {
          setExpandedCase(detail.cases[0].nodeid);
        }
      } catch {
        // ignore transient polling error
      }
    }, 1500);
    return () => window.clearInterval(id);
  }, [isRunning, activeRun]);

  const filteredModules = useMemo(() => {
    const mods = catalog?.modules ?? [];
    if (toolFilter === "all") return mods;
    return mods.filter((m) => (m.tool ?? detectTool(m.module)) === toolFilter);
  }, [catalog, toolFilter]);

  const moduleTests = useMemo(() => {
    return filteredModules.find((m) => m.module === selectedModule)?.tests ?? [];
  }, [filteredModules, selectedModule]);

  const allSearchableTests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const out: { nodeid: string; module: string; tool: string; shortName: string }[] = [];
    for (const m of filteredModules) {
      const tool = m.tool ?? detectTool(m.module);
      for (const t of m.tests) {
        if (!q || t.toLowerCase().includes(q) || m.module.toLowerCase().includes(q) || tool.includes(q)) {
          const parts = t.split("::");
          out.push({
            nodeid: t,
            module: m.module,
            tool,
            shortName: parts[parts.length - 1] || t,
          });
        }
      }
    }
    return out;
  }, [filteredModules, searchQuery]);

  const filteredRunCases = useMemo(() => {
    const cases = activeRun?.cases ?? [];
    const q = caseSearch.trim().toLowerCase();
    if (!q) return cases;
    return cases.filter(
      (c) =>
        c.nodeid.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q)
    );
  }, [activeRun, caseSearch]);

  const trigger = async (scope: "full" | "module" | "test", explicitTarget?: string) => {
    setStarting(true);
    setError(null);
    setTab("cases");
    try {
      const target =
        explicitTarget ??
        (scope === "module" ? selectedModule : scope === "test" ? selectedTest : null);
      const run = await adminApi.runTests({ scope, target });
      setActiveRun(run);
      setExpandedCase(null);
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
      setExpandedCase(detail.cases.length === 1 ? detail.cases[0].nodeid : null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load run details.");
    }
  };

  const viewCode = async (nodeid: string) => {
    setCopiedCode(false);
    setCodeModal({ nodeid, loading: true });
    try {
      const data = await adminApi.testSource(nodeid);
      setCodeModal({ nodeid, loading: false, data });
    } catch (err) {
      setCodeModal({
        nodeid,
        loading: false,
        error: err instanceof ApiError ? err.message : "Unable to load test source code.",
      });
    }
  };

  const copySourceCode = async () => {
    if (!codeModal?.data?.code) return;
    try {
      await navigator.clipboard.writeText(codeModal.data.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const uncovered = catalog?.feature_mapping.filter((f) => !f.covered) ?? [];

  const renderCaseDetails = (c: TestCaseOut) => {
    const hasShot = Boolean(c.screenshot_b64);
    const shotSrc = hasShot
      ? `data:${c.screenshot_mime || "image/jpeg"};base64,${c.screenshot_b64}`
      : null;
    return (
      <div className="mt-2.5 space-y-2.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <span className="sp-mono">
            Tool: <strong className="text-[var(--text-primary)]">{(c.tool ?? detectTool(c.nodeid)).toUpperCase()}</strong>
            {" · "}Duration: <strong className="text-[var(--text-primary)]">{c.duration_ms}ms</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void viewCode(c.nodeid);
              }}
              className="sp-btn-secondary inline-flex h-7 items-center gap-1 px-2.5 text-[11px]"
            >
              <Code2 className="h-3 w-3" />
              View Code
            </button>
            <button
              type="button"
              disabled={starting || isRunning}
              onClick={(e) => {
                e.stopPropagation();
                void trigger("test", c.nodeid);
              }}
              className="sp-btn-secondary inline-flex h-7 items-center gap-1 px-2.5 text-[11px] disabled:opacity-50"
            >
              <Play className="h-3 w-3" />
              Re-run Case
            </button>
          </div>
        </div>

        {(c.output || c.error) && (
          <div>
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
              <Terminal className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              Response &amp; Execution Log
            </div>
            <pre className="sp-mono max-h-[240px] overflow-auto rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              {c.error ? `${c.error}${c.output ? `\n\n--- Output ---\n${c.output}` : ""}` : c.output}
            </pre>
          </div>
        )}

        {shotSrc && (
          <div>
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
              <Camera className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              Captured Browser Screenshot (click to expand)
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomImage({ src: shotSrc, title: c.nodeid });
              }}
              className="block overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] transition hover:border-[var(--accent-primary)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={shotSrc}
                alt={`Screenshot for ${c.name}`}
                className="max-h-[260px] w-auto object-contain"
              />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <AdminShell
      title="Automated Test Runner"
      subtitle="Search, run, and inspect logs & browser screenshots across Pytest, Vitest, Playwright, Selenium, and Cypress"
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

        <Card
          title="Run Controls"
          subtitle={catalog ? `${catalog.total_tests} tests across ${catalog.modules.length} modules` : undefined}
          action={
            <button
              type="button"
              onClick={() => void loadAll(true)}
              className="sp-btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Catalog
            </button>
          }
        >
          {catalog?.tools && catalog.tools.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setToolFilter("all");
                  if (catalog.modules[0]) {
                    setSelectedModule(catalog.modules[0].module);
                    setSelectedTest(catalog.modules[0].tests[0] ?? "");
                  }
                }}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  toolFilter === "all"
                    ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                All ({catalog.total_tests})
              </button>
              {catalog.tools.map((t) => (
                <button
                  key={t.tool}
                  type="button"
                  onClick={() => {
                    setToolFilter(t.tool);
                    const firstMod = catalog.modules.find((m) => (m.tool ?? detectTool(m.module)) === t.tool);
                    if (firstMod) {
                      setSelectedModule(firstMod.module);
                      setSelectedTest(firstMod.tests[0] ?? "");
                    }
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    toolFilter === t.tool
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {TOOL_LABELS[t.tool] ?? t.tool} ({t.count})
                </button>
              ))}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-12 text-xs">
            <div className="lg:col-span-3 flex items-end">
              <button
                type="button"
                disabled={starting || isRunning}
                onClick={() => void trigger("full")}
                className="sp-btn-primary inline-flex h-10 w-full items-center justify-center gap-2 text-xs disabled:opacity-50"
              >
                {starting || isRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                Run Backend Suite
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
                    const first = filteredModules.find((m) => m.module === e.target.value)?.tests[0] ?? "";
                    setSelectedTest(first);
                  }}
                  className="sp-input h-10 flex-1 px-3 text-xs"
                >
                  {filteredModules.map((m) => (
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

        {!loading && catalog && (
          <Card
            title="Search & Run Individual Test Cases"
            subtitle={`Showing ${allSearchableTests.length} of ${catalog.total_tests} total test cases`}
          >
            <div className="mb-3 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search all 551 tests by name, module, route, or tool (e.g. playwright, cypress, kyc, slip, bip44)..."
                  className="sp-input h-9 w-full pl-9 pr-3 text-xs"
                />
              </div>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="sp-btn-secondary h-9 px-3 text-xs"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="max-h-[280px] divide-y divide-[var(--border-subtle)] overflow-y-auto rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] text-xs">
              {allSearchableTests.length === 0 ? (
                <div className="p-4 text-center text-[var(--text-muted)]">No matching test cases found.</div>
              ) : (
                allSearchableTests.slice(0, 200).map((item) => (
                  <div key={item.nodeid} className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-[var(--bg-hover)]">
                    <div className="flex min-w-0 items-center gap-2">
                      <Badge tone={item.tool === "pytest" ? "neutral" : "info"}>
                        {item.tool.toUpperCase()}
                      </Badge>
                      <span className="sp-mono truncate text-[var(--text-primary)]" title={item.nodeid}>
                        {item.shortName}
                      </span>
                      <span className="sp-mono hidden truncate text-[11px] text-[var(--text-muted)] md:inline">
                        {item.module}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void viewCode(item.nodeid)}
                        className="sp-btn-secondary inline-flex h-7 items-center gap-1 px-2.5 text-[11px]"
                      >
                        <Code2 className="h-3 w-3" />
                        Code
                      </button>
                      <button
                        type="button"
                        disabled={starting || isRunning}
                        onClick={() => void trigger("test", item.nodeid)}
                        className="sp-btn-secondary inline-flex h-7 items-center gap-1 px-2.5 text-[11px] disabled:opacity-50"
                      >
                        <Play className="h-3 w-3" />
                        Run
                      </button>
                    </div>
                  </div>
                ))
              )}
              {allSearchableTests.length > 200 && (
                <div className="px-3 py-2 text-center text-[11px] text-[var(--text-muted)]">
                  Showing first 200 of {allSearchableTests.length} matches. Narrow your search to filter further.
                </div>
              )}
            </div>
          </Card>
        )}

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

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex gap-2">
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
              {tab === "cases" && activeRun.cases.length > 1 && (
                <input
                  type="text"
                  value={caseSearch}
                  onChange={(e) => setCaseSearch(e.target.value)}
                  placeholder="Filter executed cases..."
                  className="sp-input h-8 w-56 px-2.5 text-xs"
                />
              )}
            </div>

            {tab === "cases" && (
              <div className="max-h-[480px] divide-y divide-[var(--border-subtle)] overflow-y-auto text-xs">
                {filteredRunCases.length === 0 ? (
                  <DataState
                    state={isRunning ? "loading" : "empty"}
                    title={isRunning ? "Executing test suite..." : "No matching test cases in this run"}
                  />
                ) : (
                  filteredRunCases.map((c) => {
                    const isOpen = expandedCase === c.nodeid;
                    return (
                      <div key={c.nodeid} className="py-2.5">
                        <div
                          onClick={() => setExpandedCase(isOpen ? null : c.nodeid)}
                          className="flex cursor-pointer items-center justify-between gap-2 rounded-[8px] px-1.5 py-1 hover:bg-[var(--bg-hover)]"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            {isOpen ? (
                              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                            )}
                            {c.status === "passed" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 shrink-0 text-[var(--danger)]" />
                            )}
                            <span className="sp-mono truncate">{c.nodeid}</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {c.screenshot_b64 && (
                              <Badge tone="info">Screenshot</Badge>
                            )}
                            <span className="sp-mono text-[11px] text-[var(--text-muted)]">{c.duration_ms}ms</span>
                            <Badge tone={STATUS_TONE[c.status] ?? "neutral"}>{c.status}</Badge>
                          </div>
                        </div>
                        {isOpen && renderCaseDetails(c)}
                      </div>
                    );
                  })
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

      {zoomImage && (
        <div
          onClick={() => setZoomImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] overflow-auto rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
          >
            <div className="mb-3 flex items-center justify-between gap-4">
              <span className="sp-mono truncate text-xs text-[var(--text-secondary)]">{zoomImage.title}</span>
              <button
                type="button"
                onClick={() => setZoomImage(null)}
                className="sp-btn-secondary inline-flex h-7 items-center gap-1 px-2.5 text-xs"
              >
                <X className="h-3.5 w-3.5" />
                Close
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoomImage.src} alt={zoomImage.title} className="max-h-[78vh] w-auto rounded-[8px]" />
          </div>
        </div>
      )}

      {codeModal && (
        <div
          onClick={() => setCodeModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Badge tone="info">{(codeModal.data?.tool ?? detectTool(codeModal.nodeid)).toUpperCase()}</Badge>
                  <span className="sp-mono truncate text-xs font-semibold text-[var(--text-primary)]">
                    {codeModal.data?.file_path ?? codeModal.nodeid}
                  </span>
                  {codeModal.data && (
                    <span className="sp-mono text-[11px] text-[var(--text-muted)]">
                      L{codeModal.data.start_line}-L{codeModal.data.end_line}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {codeModal.data && (
                  <button
                    type="button"
                    onClick={() => void copySourceCode()}
                    className="sp-btn-secondary inline-flex h-7 items-center gap-1 px-2.5 text-xs"
                  >
                    {copiedCode ? <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedCode ? "Copied" : "Copy"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCodeModal(null)}
                  className="sp-btn-secondary inline-flex h-7 items-center gap-1 px-2.5 text-xs"
                >
                  <X className="h-3.5 w-3.5" />
                  Close
                </button>
              </div>
            </div>
            {codeModal.loading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--text-muted)]">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-text)]" /> Loading source code...
              </div>
            ) : codeModal.error ? (
              <div className="rounded-[12px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
                {codeModal.error}
              </div>
            ) : (
              <div className="overflow-auto rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <pre className="sp-mono text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {codeModal.data?.code.split("\n").map((line, i) => (
                    <div key={i} className="flex">
                      <span className="mr-4 inline-block w-10 select-none text-right text-[var(--text-muted)]/60">
                        {(codeModal.data?.start_line ?? 1) + i}
                      </span>
                      <span className="whitespace-pre">{line}</span>
                    </div>
                  ))}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
