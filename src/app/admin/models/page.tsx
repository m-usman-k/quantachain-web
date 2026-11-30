"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/layout/AdminShell";
import { Badge, Card, ConfirmDialog, DataState } from "@/components/ui/Primitives";
import { adminApi, type ModelControlOut } from "@/modules/admin/api";
import { predictionApi } from "@/modules/prediction/api";
import { formatUtcDate } from "@/lib/format";

export default function AdminModelsPage() {
  const [models, setModels] = useState<ModelControlOut[]>([]);
  const [overrideTarget, setOverrideTarget] = useState<string | null>(null);
  const [overrideJson, setOverrideJson] = useState('{"value": "manual"}');
  const [overrideError, setOverrideError] = useState<string | null>(null);
  const [techWeight, setTechWeight] = useState("0.5");
  const [whaleWeight, setWhaleWeight] = useState("0.25");
  const [sentWeight, setSentWeight] = useState("0.25");
  const [weightMsg, setWeightMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, w] = await Promise.all([
        adminApi.models(),
        predictionApi.weights().catch(() => null),
      ]);
      setModels(Array.isArray(list) ? list : []);
      if (w) {
        setTechWeight(String(w.technical));
        setWhaleWeight(String(w.whale));
        setSentWeight(String(w.sentiment));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmOverride = async () => {
    if (!overrideTarget) return;
    try {
      const parsed = JSON.parse(overrideJson) as Record<string, unknown>;
      setOverrideError(null);
      await adminApi.overrideModel(overrideTarget, parsed, 60);
      setOverrideTarget(null);
      await load();
    } catch {
      setOverrideError("Enter a valid JSON object for the override payload.");
    }
  };

  const handleSaveWeights = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = Number(techWeight);
    const w = Number(whaleWeight);
    const s = Number(sentWeight);
    if (Math.abs(t + w + s - 1) > 0.01) {
      setWeightMsg("Weights must sum to 1.0.");
      return;
    }
    try {
      await predictionApi.updateWeights(t, w, s);
      setWeightMsg("Forecasting signal weights updated.");
    } catch {
      setWeightMsg("Failed to update signal weights.");
    }
  };

  return (
    <AdminShell title="Model Release & Policy Controls" subtitle="FR7.3 & BR-05: Pause, resume, override, or configure forecasting weights">
      <div className="space-y-6">
        <Card
          title="Registered AI Models"
          subtitle="Training never auto-deploys; overrides require admin action"
          action={
            <button
              type="button"
              onClick={() => void predictionApi.refresh().then(() => setWeightMsg("Forecast refresh triggered."))}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)]"
            >
              Refresh Forecasts Now
            </button>
          }
        >
          {loading ? (
            <DataState state="loading" title="Loading model controls…" />
          ) : models.length === 0 ? (
            <DataState state="empty" title="No model controls registered" />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {models.map((m) => (
                <div key={m.name} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <span>{m.name}</span>
                      <Badge tone={m.paused ? "warning" : "success"}>{m.paused ? "Paused" : "Active"}</Badge>
                      {m.override_active && <Badge tone="info">Override Active</Badge>}
                    </div>
                    <div className="mt-0.5 text-[var(--text-muted)]">
                      {m.module} · Runs: {m.runs} · Last run: {formatUtcDate(m.last_run_at)}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void (m.paused ? adminApi.resumeModel(m.name) : adminApi.pauseModel(m.name)).then(() => load())}
                      className="rounded border border-[var(--border-strong)] px-3 py-1.5 hover:bg-[var(--bg-hover)]"
                    >
                      {m.paused ? "Resume" : "Pause"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOverrideError(null);
                        setOverrideTarget(m.name);
                      }}
                      className="rounded bg-[var(--accent-primary)] px-3 py-1.5 text-white hover:bg-[var(--accent-hover)]"
                    >
                      Set Override
                    </button>
                    {m.override_active && (
                      <button
                        type="button"
                        onClick={() => void adminApi.clearOverride(m.name).then(() => load())}
                        className="rounded border border-[var(--danger)]/50 px-3 py-1.5 text-[var(--danger)]"
                      >
                        Rollback Override
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Forecasting Signal Weights" subtitle="Must sum to 1.0 (Technical + Whale + Sentiment)">
          <form onSubmit={handleSaveWeights} className="grid gap-3 text-xs sm:grid-cols-4">
            <div>
              <label htmlFor="w-tech" className="block text-[var(--text-secondary)]">Technical</label>
              <input
                id="w-tech"
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={techWeight}
                onChange={(e) => setTechWeight(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="w-whale" className="block text-[var(--text-secondary)]">Whale</label>
              <input
                id="w-whale"
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={whaleWeight}
                onChange={(e) => setWhaleWeight(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="w-sent" className="block text-[var(--text-secondary)]">Sentiment</label>
              <input
                id="w-sent"
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={sentWeight}
                onChange={(e) => setSentWeight(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 tabular-nums"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full rounded-lg bg-[var(--accent-primary)] px-3 py-2 font-semibold text-white hover:bg-[var(--accent-hover)]"
              >
                Save Weights
              </button>
            </div>
          </form>
          {weightMsg && <p className="mt-2 text-xs text-[var(--accent-text)]">{weightMsg}</p>}
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(overrideTarget)}
        title={`Override ${overrideTarget ?? ""}`}
        description="BR-05: Provide JSON override object (applied for 60 minutes)."
        confirmLabel="Apply Override"
        onConfirm={() => void confirmOverride()}
        onCancel={() => setOverrideTarget(null)}
      >
        <textarea
          rows={3}
          value={overrideJson}
          onChange={(e) => setOverrideJson(e.target.value)}
          className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 font-mono text-xs"
        />
        {overrideError && <p className="mt-1 text-xs text-[var(--danger)]">{overrideError}</p>}
      </ConfirmDialog>
    </AdminShell>
  );
}
