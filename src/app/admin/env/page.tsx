"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, Eye, EyeOff, RefreshCw, Search, ShieldAlert } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import { adminApi, type AdminEnvOut, type EnvVarOut } from "@/modules/admin/api";
import { ApiError } from "@/lib/api-client";

export default function AdminEnvPage() {
  const [data, setData] = useState<AdminEnvOut | null>(null);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [overridesOnly, setOverridesOnly] = useState(false);
  const [revealSecrets, setRevealSecrets] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const load = useCallback(async (reveal: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.envVars({ revealSecrets: reveal });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Failed to load environment variables"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(revealSecrets);
  }, [load, revealSecrets]);

  const filteredItems = useMemo(() => {
    if (!data) return [];
    const qLower = q.trim().toLowerCase();
    return data.items.filter((item: EnvVarOut) => {
      if (category !== "all" && item.category !== category) return false;
      if (overridesOnly && item.source !== "env") return false;
      if (!qLower) return true;
      return (
        item.key.toLowerCase().includes(qLower) ||
        item.category.toLowerCase().includes(qLower) ||
        (!item.is_secret && item.value.toLowerCase().includes(qLower)) ||
        (revealSecrets && item.value.toLowerCase().includes(qLower))
      );
    });
  }, [data, q, category, overridesOnly, revealSecrets]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(`${key}=${value}`);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <AdminShell
      title="Environment (.env)"
      subtitle="Active runtime configuration variables loaded from .env and container environment"
    >
      {loading && !data && <DataState state="loading" title="Loading environment configuration…" />}
      {!loading && error && !data && <DataState state="failed" title="Failed to load .env variables" message={error.message} />}

      {data && (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card title="Total Variables">
              <div className="font-display text-2xl font-bold text-[var(--text-primary)]">{data.total}</div>
              <div className="sp-mono mt-1 text-xs text-[var(--text-muted)]">Defined in Settings schema</div>
            </Card>
            <Card title="Overridden (.env / Env)">
              <div className="font-display text-2xl font-bold text-[var(--accent-text)]">{data.overridden_count}</div>
              <div className="sp-mono mt-1 text-xs text-[var(--text-muted)]">Explicitly set in environment</div>
            </Card>
            <Card title="Secrets Configured">
              <div className="font-display text-2xl font-bold text-[var(--text-primary)]">
                {data.secrets_configured} / {data.secrets_total}
              </div>
              <div className="sp-mono mt-1 text-xs text-[var(--text-muted)]">Masked by default</div>
            </Card>
            <Card title="Active Environment">
              <div className="font-display text-2xl font-bold uppercase text-[var(--accent-text)]">
                {data.environment}
              </div>
              <div className="sp-mono mt-1 text-xs text-[var(--text-muted)]">Runtime mode</div>
            </Card>
          </div>

          <Card>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Filter by variable name (e.g. WALLET_, SMTP_, MONGODB_) or value…"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOverridesOnly((v) => !v)}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                    overridesOnly
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  Overrides Only ({data.overridden_count})
                </button>

                <button
                  type="button"
                  onClick={() => setRevealSecrets((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                    revealSecrets
                      ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                      : "border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {revealSecrets ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {revealSecrets ? "Hide Secrets" : "Reveal Secrets"}
                </button>

                <button
                  type="button"
                  onClick={() => void load(revealSecrets)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>
            </div>

            {revealSecrets && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  Secrets are currently visible on screen and this reveal action has been recorded in{" "}
                  <span className="sp-mono">audit_logs</span>.
                </span>
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCategory("all")}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  category === "all"
                    ? "bg-[var(--accent)] text-black"
                    : "bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                All ({data.items.length})
              </button>
              {data.categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    category === cat
                      ? "bg-[var(--accent)] text-black"
                      : "bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </Card>

          <Card className="mt-5" title={`Variables (${filteredItems.length})`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-2.5 pr-4">Variable</th>
                    <th className="py-2.5 pr-4">Category</th>
                    <th className="py-2.5 pr-4">Value</th>
                    <th className="py-2.5 pr-4">Source</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Copy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]/60">
                  {filteredItems.map((item) => (
                    <tr key={item.key} className="hover:bg-[var(--bg-hover)]/40">
                      <td className="sp-mono py-2.5 pr-4 font-semibold text-[var(--text-primary)]">{item.key}</td>
                      <td className="py-2.5 pr-4 text-[var(--text-secondary)]">{item.category}</td>
                      <td className="sp-mono max-w-md break-all py-2.5 pr-4 text-[var(--text-secondary)]">
                        {item.value}
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge tone={item.source === "env" ? "success" : "neutral"}>
                          {item.source.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4">
                        {item.is_secret ? (
                          <Badge tone={item.is_set ? "warning" : "neutral"}>
                            {item.is_set ? "SECRET" : "UNSET"}
                          </Badge>
                        ) : (
                          <Badge tone={item.is_set ? "success" : "neutral"}>
                            {item.is_set ? "SET" : "UNSET"}
                          </Badge>
                        )}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.key, item.value)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        >
                          {copiedKey === item.key ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </AdminShell>
  );
}
