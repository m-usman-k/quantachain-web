"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, MessageSquarePlus, Send, Trash2 } from "lucide-react";
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import {
  researchApi,
  type ChatMessageOut,
  type ChatSessionOut,
  type InsightOut,
} from "@/modules/research/api";
import { ApiError } from "@/lib/api-client";
import { formatUtcDate } from "@/lib/format";

const DECLARED_INTENTS = [
  "Latest BTC sentiment and volatility summary",
  "Recent risk alerts for ETH",
  "Summarize recent whale netflow observations",
];

interface AlignedPoint {
  ts: string;
  price?: number;
  sentiment?: number;
}

export default function ResearchPage() {
  const [symbol, setSymbol] = useState("BTC");
  const [series, setSeries] = useState<AlignedPoint[]>([]);
  const [insights, setInsights] = useState<InsightOut[]>([]);
  const [sessions, setSessions] = useState<ChatSessionOut[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageOut[]>([]);
  const [query, setQuery] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [asking, setAsking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [chartRes, insRes, sessList] = await Promise.all([
        researchApi.charts(symbol, "price,sentiment,whale").catch(() => null),
        researchApi.insights().catch(() => []),
        researchApi.listSessions().catch(() => []),
      ]);
      const byTs = new Map<string, AlignedPoint>();
      for (const p of chartRes?.series?.price ?? []) {
        const ts = String(p.t ?? p.ts ?? "");
        if (ts) byTs.set(ts, { ts, price: Number(p.c ?? p.v ?? p.value ?? 0) });
      }
      for (const s of chartRes?.series?.sentiment ?? []) {
        const ts = String(s.t ?? s.ts ?? "");
        if (!ts) continue;
        const existing = byTs.get(ts) ?? { ts };
        existing.sentiment = Number(s.index ?? s.v ?? s.value ?? 0);
        byTs.set(ts, existing);
      }

      setSeries(Array.from(byTs.values()).sort((a, b) => a.ts.localeCompare(b.ts)));
      setInsights(Array.isArray(insRes) ? insRes : []);
      setSessions(Array.isArray(sessList) ? sessList : []);
    } finally {
      setLoading(false);
    }
  }, [symbol]);

  useEffect(() => {
    void load();
  }, [load]);

  const openSession = async (id: string) => {
    setActiveSessionId(id);
    setChatError(null);
    try {
      const detail = await researchApi.sessionDetail(id);
      setMessages(detail.messages);
    } catch {
      setMessages([]);
    }
  };

  const submitQuery = async (text: string) => {
    if (!text.trim()) return;
    setAsking(true);
    setChatError(null);
    try {
      const reply = activeSessionId
        ? await researchApi.sendMessage(activeSessionId, text.trim())
        : await researchApi.quickChat(text.trim());
      setActiveSessionId(reply.session.id);
      setMessages((prev) => [...prev, reply.user_message, reply.assistant_message]);
      setQuery("");
      const updated = await researchApi.listSessions().catch(() => sessions);
      setSessions(Array.isArray(updated) ? updated : sessions);
    } catch (err) {
      setChatError(
        err instanceof ApiError
          ? `Structured fallback: ${err.message}`
          : "Research query unavailable. Check backend connection."
      );
    } finally {
      setAsking(false);
    }
  };

  const handleExport = async (format: "csv" | "json") => {
    setExportStatus(`Preparing ${format.toUpperCase()} snapshot…`);
    try {
      const data = await researchApi.exportData(symbol, format);
      const content = typeof data === "string" ? data : JSON.stringify(data, null, 2);
      const blob = new Blob([content], { type: format === "csv" ? "text/csv" : "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `quantachain-${symbol.toLowerCase()}-research.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      setExportStatus(`Exported ${format.toUpperCase()} snapshot for ${symbol}.`);
    } catch (err) {
      setExportStatus(err instanceof ApiError ? err.message : "Export failed.");
    }
  };

  return (
    <AppShell
      title="Interactive Research Portal"
      subtitle="UI-08: Aligned multi-metric charts, multi-turn research assistant, and evidence-backed exports"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {(["BTC", "ETH"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSymbol(s)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  symbol === s
                    ? "bg-[var(--accent-primary)] text-white"
                    : "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                {s}USDT
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleExport("csv")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)]"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => void handleExport("json")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)]"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
          </div>
        </div>

        {exportStatus && (
          <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs">
            {exportStatus}
          </div>
        )}

        <Card title={`Aligned Multi-Metric Series (${symbol}USDT)`} subtitle="Price & Sentiment aligned by UTC timestamp">
          {loading ? (
            <DataState state="loading" title="Loading aligned research metrics…" />
          ) : series.length === 0 ? (
            <DataState state="empty" title="No aligned multi-metric points available" onRetry={() => void load()} />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="ts" tickFormatter={(v) => String(v).slice(5, 16)} stroke="var(--text-muted)" fontSize={11} />
                  <YAxis yAxisId="left" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis yAxisId="right" orientation="right" stroke="var(--text-muted)" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--bg-elevated)",
                      borderColor: "var(--border-strong)",
                      fontSize: "12px",
                    }}
                  />
                  <Line yAxisId="left" type="monotone" dataKey="price" stroke="#10b981" dot={false} strokeWidth={2} />
                  <Line yAxisId="right" type="monotone" dataKey="sentiment" stroke="#38bdf8" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <div className="grid gap-6 lg:grid-cols-4">
          <Card
            title="Sessions"
            action={
              <button
                type="button"
                onClick={() => {
                  setActiveSessionId(null);
                  setMessages([]);
                }}
                className="inline-flex items-center gap-1 text-xs text-[var(--accent-text)] hover:underline"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                New
              </button>
            }
          >
            {sessions.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No saved sessions yet.</p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {sessions.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-2">
                    <button
                      type="button"
                      onClick={() => void openSession(s.id)}
                      className={`truncate text-left ${activeSessionId === s.id ? "font-semibold text-[var(--accent-text)]" : "text-[var(--text-secondary)]"}`}
                    >
                      {s.title}
                    </button>
                    <button
                      type="button"
                      aria-label="Delete session"
                      onClick={() =>
                        void researchApi.deleteSession(s.id).then(() => {
                          if (activeSessionId === s.id) {
                            setActiveSessionId(null);
                            setMessages([]);
                          }
                          void load();
                        })
                      }
                      className="ml-2 text-[var(--text-muted)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="lg:col-span-3">
            <Card
              title="Bounded Multi-Turn Research Assistant"
              subtitle="FR8.2 & BR-13: Resolves declared intents over authorized stored records"
            >
              <div className="mb-3 flex flex-wrap gap-2">
                {DECLARED_INTENTS.map((intent) => (
                  <button
                    key={intent}
                    type="button"
                    onClick={() => void submitQuery(intent)}
                    className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  >
                    {intent}
                  </button>
                ))}
              </div>

              {messages.length > 0 && (
                <div className="mb-4 max-h-72 space-y-2 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-lg p-2.5 ${m.role === "user" ? "bg-[var(--accent-soft)]" : "bg-[var(--bg-surface)]"}`}
                    >
                      <div className="mb-1 flex items-center gap-2 text-[10px] uppercase text-[var(--text-muted)]">
                        <span>{m.role}</span>
                        {m.model && <Badge tone="info">{m.model}</Badge>}
                      </div>
                      <p className="whitespace-pre-wrap text-[var(--text-primary)]">{m.content}</p>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitQuery(query);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ask a supported research question…"
                  className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={asking}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {asking ? "Querying…" : "Query"}
                </button>
              </form>

              {chatError && (
                <div className="mt-3 rounded-lg border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-3 text-xs text-[var(--warning)]">
                  {chatError}
                </div>
              )}
            </Card>
          </div>
        </div>

        <Card title="Macroeconomic Insights" subtitle="Periodic aggregated research summaries">
          {insights.length === 0 ? (
            <DataState state="empty" title="No macro insights generated yet" />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {insights.map((ins) => (
                <div key={ins.id} className="py-3">
                  <div className="flex items-center justify-between">
                    <strong className="text-sm">{ins.title}</strong>
                    <Badge>{ins.period}</Badge>
                  </div>
                  <p className="mt-1 text-[var(--text-secondary)]">{ins.summary}</p>
                  {ins.highlights.length > 0 && (
                    <ul className="mt-1.5 list-disc pl-4 text-[var(--text-muted)]">
                      {ins.highlights.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                    Updated: {formatUtcDate(ins.updated_at || ins.period_end)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
