"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, RefreshCw, Search, X } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import { adminApi, type DatasetCollectionInfo, type DatasetPageOut } from "@/modules/admin/api";
import { ApiError } from "@/lib/api-client";

function formatCell(val: unknown): string {
  if (val === null || val === undefined) return "-";
  if (typeof val === "object") return JSON.stringify(val).slice(0, 80);
  return String(val).slice(0, 80);
}

export default function AdminDatasetExplorerPage() {
  const [collections, setCollections] = useState<DatasetCollectionInfo[]>([]);
  const [selectedCol, setSelectedCol] = useState<string>("");
  const [data, setData] = useState<DatasetPageOut | null>(null);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [filterField, setFilterField] = useState("");
  const [filterValue, setFilterValue] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [loadingCols, setLoadingCols] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [inspectRow, setInspectRow] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const colParam = sp.get("collection");
    const qParam = sp.get("q");
    if (colParam) setSelectedCol(colParam);
    if (qParam) setQ(qParam);
  }, []);

  const loadCollections = useCallback(async () => {
    setLoadingCols(true);
    try {
      const cols = await adminApi.datasetCollections();
      setCollections(cols);
      setSelectedCol((prev) => prev || (cols[0]?.name ?? ""));
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Failed to load collections"));
    } finally {
      setLoadingCols(false);
    }
  }, []);

  useEffect(() => {
    void loadCollections();
  }, [loadCollections]);

  const loadRows = useCallback(async () => {
    if (!selectedCol) return;
    setLoadingRows(true);
    setError(null);
    try {
      const res = await adminApi.datasetRows(selectedCol, {
        page,
        page_size: 25,
        q: q.trim() || undefined,
        sort_dir: sortDir,
        filter_field: filterField.trim() || undefined,
        filter_value: filterValue.trim() || undefined,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Failed to load dataset rows"));
    } finally {
      setLoadingRows(false);
    }
  }, [selectedCol, page, q, sortDir, filterField, filterValue]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const handleExport = async (fmt: "json" | "csv") => {
    if (!selectedCol) return;
    const raw = await adminApi.exportDataset(selectedCol, fmt);
    const content = typeof raw === "string" ? raw : JSON.stringify(raw, null, 2);
    const blob = new Blob([content], { type: fmt === "json" ? "application/json" : "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedCol}.${fmt}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibleCols = (data?.fields ?? []).slice(0, 7);

  return (
    <AdminShell
      title="Dataset Explorer"
      subtitle="Traverse, search, inspect, and export all MongoDB collections (sensitive secrets automatically redacted)"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <Card title={`Collections (${collections.length})`}>
            {loadingCols ? (
              <DataState state="loading" title="Scanning collections..." />
            ) : (
              <div className="max-h-[640px] space-y-1 overflow-y-auto pr-1">
                {collections.map((c) => {
                  const active = selectedCol === c.name;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => {
                        setSelectedCol(c.name);
                        setPage(1);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-left text-xs transition-colors ${
                        active
                          ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      <span className="sp-mono truncate">{c.name}</span>
                      <span className="sp-mono shrink-0 text-[10px] text-[var(--text-muted)]">
                        {c.count.toLocaleString()}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div className="min-w-0 lg:col-span-9">
          <Card
            title={selectedCol || "Dataset"}
            subtitle={data ? `${data.total.toLocaleString()} documents / Page ${data.page} of ${data.pages}` : undefined}
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    value={q}
                    onChange={(e) => {
                      setQ(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search text..."
                    className="sp-input h-9 w-44 pl-8 pr-3 text-xs"
                  />
                </div>
                <input
                  value={filterField}
                  onChange={(e) => setFilterField(e.target.value)}
                  placeholder="Field"
                  className="sp-input h-9 w-28 px-2.5 text-xs"
                />
                <input
                  value={filterValue}
                  onChange={(e) => {
                    setFilterValue(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Value"
                  className="sp-input h-9 w-28 px-2.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
                  className="sp-btn-secondary h-9 px-3 text-xs"
                >
                  Sort: {sortDir.toUpperCase()}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadRows()}
                  className="sp-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport("json")}
                  className="sp-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  JSON
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport("csv")}
                  className="sp-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
              </div>
            </div>

            {loadingRows && <DataState state="loading" title="Loading documents..." />}
            {!loadingRows && error && <DataState state="failed" message={error.message} onRetry={() => void loadRows()} />}
            {!loadingRows && !error && (data?.items.length ?? 0) === 0 && (
              <DataState state="empty" title="No documents found" />
            )}

            {!loadingRows && !error && (data?.items.length ?? 0) > 0 && (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-[10px] uppercase text-[var(--text-muted)]">
                        {visibleCols.map((col) => (
                          <th key={col} className="sp-mono whitespace-nowrap px-3 py-2 font-semibold">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {data!.items.map((row, idx) => (
                        <tr
                          key={String(row._id ?? idx)}
                          onClick={() => setInspectRow(row)}
                          className="cursor-pointer transition-colors hover:bg-[var(--bg-hover)]"
                        >
                          {visibleCols.map((col) => {
                            const val = row[col];
                            return (
                              <td key={col} className="sp-mono max-w-[200px] truncate px-3 py-2 text-[11px]">
                                {val === "[REDACTED]" ? (
                                  <Badge tone="warning">REDACTED</Badge>
                                ) : (
                                  formatCell(val)
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs">
                  <span className="sp-mono text-[var(--text-muted)]">
                    Page {data!.page} of {data!.pages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="sp-btn-secondary inline-flex h-8 items-center gap-1 px-3 text-xs disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={page >= data!.pages}
                      onClick={() => setPage((p) => Math.min(data!.pages, p + 1))}
                      className="sp-btn-secondary inline-flex h-8 items-center gap-1 px-3 text-xs disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </Card>
        </div>
      </div>

      {inspectRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setInspectRow(null)}
        >
          <div
            className="sp-card max-h-[85vh] w-full max-w-3xl overflow-hidden p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <span className="sp-mono text-xs font-bold text-[var(--text-primary)]">
                Document Inspector ({selectedCol})
              </span>
              <button
                type="button"
                onClick={() => setInspectRow(null)}
                className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre className="sp-mono max-h-[70vh] overflow-auto rounded-[12px] bg-[var(--bg-rail)] p-4 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              {JSON.stringify(inspectRow, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
