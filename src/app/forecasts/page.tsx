"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, FileText } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, DataState } from "@/components/ui/Primitives";
import {
  predictionApi,
  type HorizonOut,
  type MatrixRow,
  type ReportOut,
  type SymbolForecastOut,
} from "@/modules/prediction/api";
import { ApiError } from "@/lib/api-client";
import { config } from "@/lib/config";
import { formatCurrency, formatUtcDate } from "@/lib/format";
import { isForecastExpired } from "@/lib/validators";

export default function ForecastsPage() {
  const [symbol, setSymbol] = useState("BTC");
  const [forecast, setForecast] = useState<SymbolForecastOut | null>(null);
  const [matrixRows, setMatrixRows] = useState<MatrixRow[]>([]);
  const [history, setHistory] = useState<HorizonOut[]>([]);
  const [reports, setReports] = useState<ReportOut[]>([]);
  const [reportMsg, setReportMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, matrix, hist, repPage] = await Promise.all([
        predictionApi.bySymbol(symbol),
        predictionApi.matrix().catch(() => null),
        predictionApi.history(symbol, "24h").catch(() => []),
        predictionApi.reports(10, 0).catch(() => ({ items: [], total: 0, limit: 10, offset: 0 })),
      ]);
      setForecast(data);
      setMatrixRows(matrix?.rows ?? []);
      setHistory(Array.isArray(hist) ? hist : []);
      setReports(repPage.items);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError("Failed to load forecasts"));
    } finally {
      setLoading(false);
    }
  }, [symbol]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReport = async () => {
    try {
      const res = await predictionApi.generateReport(symbol);
      setReportMsg(`Report ${res.status}: ${res.title}`);
      await load();
    } catch (err) {
      setReportMsg(err instanceof ApiError ? err.message : "Report generation requires authentication.");
    }
  };

  const vol = forecast?.volatility;
  const path = forecast?.path ?? [];
  const accuracyBuckets = forecast?.accuracy?.by_horizon ?? [];
  const signals = forecast?.signals ?? [];
  const h24 = forecast?.horizons?.find((h) => h.horizon === "24h") ?? forecast?.horizons?.[0];
  const expired = isForecastExpired(h24?.target_time);

  return (
    <AppShell
      title="AI Prediction & 24h Volatility Forecasting"
      subtitle="UI-05: 24h realised-volatility target, cross-timeframe matrix, prediction cutoff, and PDF reports"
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

          <button
            type="button"
            onClick={() => void handleReport()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)]"
          >
            <FileText className="h-3.5 w-3.5" />
            Generate PDF Report
          </button>
        </div>

        {reportMsg && (
          <div className="rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent-text)]">
            {reportMsg}
          </div>
        )}

        {loading && <DataState state="loading" title="Loading forecast outputs…" />}

        {!loading && error && (
          <DataState
            state={error.isOffline ? "disconnected" : "failed"}
            message={error.message}
            onRetry={() => void load()}
          />
        )}

        {!loading && !error && forecast && (
          <>
            {expired && (
              <DataState
                state="stale"
                title="Published forecast horizon has expired"
                message="PER-07 & FR5.3: Target window has passed without a newer forecast replacement."
                onRetry={() => void load()}
              />
            )}
            <div className="grid gap-4 sm:grid-cols-3">
              <Card title="24h Forecast Volatility" subtitle="Primary target: next-24h realised volatility">
                {!vol ? (
                  <DataState state="empty" title="Unavailable / Insufficient history" />
                ) : (
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="tabular-nums text-2xl font-bold">
                        {vol.forecast_24h_horizon_pct !== null ? `${vol.forecast_24h_horizon_pct.toFixed(2)}%` : "Unavailable"}
                      </span>
                      <Badge tone="info">{vol.regime}</Badge>
                    </div>
                    <p className="mt-2 text-xs text-[var(--text-muted)]">
                      EWMA: {vol.ewma_pct?.toFixed(2) ?? "—"}% · GARCH: {vol.garch_pct?.toFixed(2) ?? "—"}%
                    </p>
                  </div>
                )}
              </Card>

              <Card title="Observed Realised Volatility" subtitle="Completed hourly closed candles">
                <div className="tabular-nums text-2xl font-bold">
                  {vol?.realized_24h_pct !== null && vol?.realized_24h_pct !== undefined
                    ? `${vol.realized_24h_pct.toFixed(2)}%`
                    : "—"}
                </div>
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  7d realised: {vol?.realized_7d_pct?.toFixed(2) ?? "—"}% · Observations: {vol?.observations ?? 0}
                </p>
              </Card>

              <Card title="Active Forecaster" subtitle="FR5.3: Model provenance & status">
                <div className="flex items-center gap-2">
                  <Badge tone="success">{forecast.model.forecaster}</Badge>
                  <span className="text-xs text-[var(--text-secondary)]">
                    LSTM: {forecast.model.lstm_enabled ? "Enabled" : "Statistical / Ensemble"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  Generated: {formatUtcDate(forecast.generated_at)}
                </p>
              </Card>
            </div>

            <Card
              title={`${forecast.pair} Forecast Trajectory & Interval`}
              subtitle="UIR-03: Dashed trajectory & cutoff marker distinguish inferred forecasts from observed prices"
            >
              {path.length === 0 ? (
                <DataState
                  state="empty"
                  title="No forecast trajectory published"
                  message="Insufficient history or missing completed candle inputs prevents an unsupported forecast."
                />
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={path}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                      <XAxis dataKey="t" tickFormatter={(v) => String(v).slice(11, 16)} stroke="var(--text-muted)" fontSize={11} />
                      <YAxis
                        domain={["auto", "auto"]}
                        tickFormatter={(v) => `$${Number(v).toLocaleString()}`}
                        stroke="var(--text-muted)"
                        fontSize={11}
                        width={72}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--bg-elevated)",
                          borderColor: "var(--border-strong)",
                          fontSize: "12px",
                        }}
                      />
                      <ReferenceLine
                        x={path[0]?.t}
                        stroke="var(--warning)"
                        strokeDasharray="4 4"
                        label={{ value: "Cutoff", fill: "var(--warning)", fontSize: 11 }}
                      />
                      <Area type="monotone" dataKey="upper" stroke="transparent" fill="#38bdf8" fillOpacity={0.14} />
                      <Area type="monotone" dataKey="point" stroke="#38bdf8" strokeDasharray="5 5" fill="transparent" strokeWidth={2} />
                      <Area type="monotone" dataKey="lower" stroke="transparent" fill="var(--bg-surface)" fillOpacity={0.85} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card title="Cross-Timeframe Forecast Matrix" subtitle="Latest 1h / 4h / 24h targets across tracked assets">
              {matrixRows.length === 0 ? (
                <DataState state="empty" title="No matrix rows available" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <tr>
                        <th className="py-2 pr-3">Pair</th>
                        <th className="py-2 pr-3">Current</th>
                        <th className="py-2 pr-3">1h Target</th>
                        <th className="py-2 pr-3">4h Target</th>
                        <th className="py-2">24h Target</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                      {matrixRows.map((row) => {
                        const h1 = row.horizons.find((h) => h.horizon === "1h");
                        const h4 = row.horizons.find((h) => h.horizon === "4h");
                        const h24 = row.horizons.find((h) => h.horizon === "24h");
                        return (
                          <tr key={row.symbol}>
                            <td className="py-2 pr-3 font-semibold">{row.pair}</td>
                            <td className="py-2 pr-3">{formatCurrency(row.price)}</td>
                            <td className="py-2 pr-3">{formatCurrency(h1?.target_price)}</td>
                            <td className="py-2 pr-3">{formatCurrency(h4?.target_price)}</td>
                            <td className="py-2">{formatCurrency(h24?.target_price)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card
                title="Evaluation Summary by Horizon"
                subtitle="FR5.4 & FR5.5: Directional accuracy and MAPE across evaluated windows"
              >
                {accuracyBuckets.length === 0 ? (
                  <DataState state="empty" title="No recorded evaluation summary" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                        <tr>
                          <th className="py-2 pr-3">Horizon</th>
                          <th className="py-2 pr-3">Dir. Acc %</th>
                          <th className="py-2 pr-3">MAPE %</th>
                          <th className="py-2">Samples</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                        {accuracyBuckets.map((row) => (
                          <tr key={row.horizon}>
                            <td className="py-2 pr-3 font-medium">{row.horizon}</td>
                            <td className="py-2 pr-3">{row.directional_accuracy_pct.toFixed(1)}%</td>
                            <td className="py-2 pr-3">{row.mape_pct.toFixed(2)}%</td>
                            <td className="py-2">{row.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              <Card title="Automated Signals" subtitle="Threshold-triggered analytical signals">
                {signals.length === 0 ? (
                  <DataState state="empty" title="No active signals" />
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)] text-xs">
                    {signals.map((sig) => (
                      <div key={sig.id} className="flex items-center justify-between py-2.5">
                        <div>
                          <div className="flex items-center gap-2 font-medium">
                            <span>{sig.symbol}</span>
                            <Badge tone={sig.action.toLowerCase().includes("buy") ? "success" : "warning"}>
                              {sig.action}
                            </Badge>
                          </div>
                          <div className="text-[var(--text-muted)]">
                            {sig.rationale} · {formatUtcDate(sig.created_at)}
                          </div>
                        </div>
                        <div className="text-right tabular-nums text-[var(--text-secondary)]">
                          <div>Target: {formatCurrency(sig.target_price)}</div>
                          <div className="text-[11px]">{sig.horizon}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card title={`Past 24h Forecast History (${symbol})`} subtitle="FR5.5: Original versioned predictions vs realised outcomes">
                {history.length === 0 ? (
                  <DataState state="empty" title="No historical forecasts evaluated yet" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                        <tr>
                          <th className="py-2 pr-3">Target Time</th>
                          <th className="py-2 pr-3">Predicted</th>
                          <th className="py-2 pr-3">Realised</th>
                          <th className="py-2">Model</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                        {history.slice(0, 10).map((h) => (
                          <tr key={h.id}>
                            <td className="py-2 pr-3 text-[var(--text-muted)]">{formatUtcDate(h.target_time)}</td>
                            <td className="py-2 pr-3">{formatCurrency(h.target_price)}</td>
                            <td className="py-2 pr-3">{formatCurrency(h.realized_price)}</td>
                            <td className="py-2">{h.model}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              <Card title="Generated PDF Reports" subtitle="Confidence-scored analytical reports">
                {reports.length === 0 ? (
                  <DataState state="empty" title="No generated PDF reports yet" />
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)] text-xs">
                    {reports.map((rep) => (
                      <div key={rep.id} className="flex items-center justify-between py-2.5">
                        <div>
                          <div className="font-medium">{rep.title}</div>
                          <div className="text-[var(--text-muted)]">
                            {rep.status} · {formatUtcDate(rep.created_at)}
                          </div>
                        </div>
                        <a
                          href={`${config.apiBaseUrl.replace(/\/api\/v1$/, "")}${rep.download_url}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] px-2.5 py-1 hover:bg-[var(--bg-hover)]"
                        >
                          <Download className="h-3 w-3" />
                          Download
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
