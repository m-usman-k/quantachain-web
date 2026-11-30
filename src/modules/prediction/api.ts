import { apiClient, Page } from "@/lib/api-client";

export interface HorizonOut {
  id: string;
  horizon: string;
  steps: number;
  price: number;
  target_price: number;
  lower: number;
  upper: number;
  change_pct: number;
  direction: string;
  confidence: number;
  risk_reward: number | null;
  stop_distance: number | null;
  target_time: string;
  model: string;
  technical_target: number | null;
  adjustment_pct: number | null;
  factors: Record<string, number>;
  created_at: string;
  evaluated: boolean;
  realized_price: number | null;
  abs_error_pct: number | null;
  direction_hit: boolean | null;
}

export interface MatrixRow {
  symbol: string;
  pair: string;
  price: number | null;
  horizons: HorizonOut[];
  updated_at: string | null;
}

export interface MatrixOut {
  rows: MatrixRow[];
  horizons: string[];
  aggregate_accuracy_pct: number | null;
  generated_at: string;
}

export interface PathPoint {
  t: string;
  point: number;
  lower: number;
  upper: number;
}

export interface VolatilityOut {
  symbol: string;
  realized_24h_pct: number | null;
  realized_7d_pct: number | null;
  parkinson_24h_pct: number | null;
  ewma_pct: number | null;
  garch_pct: number | null;
  forecast_24h_annualised_pct: number | null;
  forecast_24h_horizon_pct: number | null;
  regime: string;
  percentile: number | null;
  observations: number;
  history: Array<{ t: string; v: number }>;
  params: Record<string, number>;
  created_at: string;
}

export interface SignalOut {
  id: string;
  symbol: string;
  horizon: string;
  action: string;
  direction: string;
  strength: number;
  confidence: number;
  entry_price: number;
  target_price: number;
  stop_loss: number;
  expected_move_pct: number;
  sigma_pct: number;
  rationale: string;
  expires_at: string;
  active: boolean;
  model: string | null;
  created_at: string;
}

export interface ModelInfo {
  forecaster: string;
  lstm_available: boolean;
  lstm_enabled: boolean;
  lstm_trained: boolean;
  lstm_metrics: Record<string, number> | null;
  trained_at: string | null;
}

export interface AccuracyBucket {
  horizon: string;
  count: number;
  hits: number;
  directional_accuracy_pct: number;
  mape_pct: number;
  avg_confidence: number;
}

export interface AccuracyOut {
  overall: AccuracyBucket | null;
  by_horizon: AccuracyBucket[];
  symbol: string | null;
  window_days: number;
}

export interface SymbolForecastOut {
  symbol: string;
  pair: string;
  price: number | null;
  horizons: HorizonOut[];
  path: PathPoint[];
  weights: Record<string, number>;
  volatility: VolatilityOut | null;
  signals: SignalOut[];
  model: ModelInfo;
  accuracy: AccuracyOut;
  feature_snapshot: Record<string, number | null>;
  generated_at: string;
}

export interface ReportOut {
  id: string;
  type: string;
  title: string;
  symbol: string | null;
  status: string;
  format: string;
  size_bytes: number | null;
  error: string | null;
  created_at: string;
  completed_at: string | null;
  download_url: string;
}

export interface WeightsOut {
  technical: number;
  whale: number;
  sentiment: number;
  updated_at?: string | null;
  updated_by?: string | null;
}

export const predictionApi = {
  matrix: () => apiClient.get<MatrixOut>("/predictions"),
  bySymbol: (symbol: string) => apiClient.get<SymbolForecastOut>(`/predictions/${encodeURIComponent(symbol)}`),
  history: (symbol: string, horizon = "24h") =>
    apiClient.get<HorizonOut[]>(`/predictions/${encodeURIComponent(symbol)}/history?horizon=${encodeURIComponent(horizon)}`),
  volatility: (symbol: string) => apiClient.get<VolatilityOut>(`/predictions/${encodeURIComponent(symbol)}/volatility`),
  signals: (symbol?: string, limit = 50) => {
    const q = new URLSearchParams({ limit: String(limit) });
    if (symbol) q.set("symbol", symbol);
    return apiClient.get<SignalOut[]>(`/predictions/signals?${q.toString()}`);
  },
  accuracy: (symbol?: string) =>
    apiClient.get<AccuracyOut>(symbol ? `/predictions/accuracy?symbol=${encodeURIComponent(symbol)}` : "/predictions/accuracy"),
  reports: (limit = 20, offset = 0) => apiClient.get<Page<ReportOut>>(`/predictions/reports?limit=${limit}&offset=${offset}`),
  generateReport: (symbol: string) =>
    apiClient.post<ReportOut>(`/predictions/${encodeURIComponent(symbol)}/report`),
  weights: () => apiClient.get<WeightsOut>("/predictions/weights"),
  updateWeights: (technical: number, whale: number, sentiment: number) =>
    apiClient.put<WeightsOut>("/predictions/weights", { technical, whale, sentiment }),
  refresh: (symbol?: string) =>
    apiClient.post<Record<string, unknown>>(symbol ? `/predictions/refresh?symbol=${encodeURIComponent(symbol)}` : "/predictions/refresh"),
};
