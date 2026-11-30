import { apiClient, Page } from "@/lib/api-client";

export interface SentimentOverviewOut {
  vibe_index: number;
  score: number;
  label: string;
  fear_greed_index: number | null;
  fear_greed_label: string | null;
  change_24h: number;
  sample_size: number;
  asset_sentiment: Record<string, number>;
  top_bullish: string[];
  top_bearish: string[];
  updated_at: string;
}

export interface SentimentSnapshotOut {
  ts: string;
  scope: string;
  symbol: string | null;
  score: number;
  index: number;
  label: string;
  sample_size: number;
  breakdown: Record<string, number>;
}

export interface SectorHeatmapItem {
  sector: string;
  average_sentiment: number;
  event_count: number;
  status: string;
}

export interface GeoHeatmapOut {
  sectors: SectorHeatmapItem[];
  regions: Record<string, number>;
  categories: Record<string, number>;
  total_events: number;
  updated_at: string;
}

export interface GeoEventOut {
  id: string;
  title: string;
  category: string;
  impacted_sectors: string[];
  sentiment_score: number;
  sentiment_label: string;
  summary: string;
  regions: string[];
  region: string | null;
  source_url: string | null;
  source_name: string | null;
  published_at: string;
}

export interface CorrelationOut {
  symbol: string;
  window_days: number;
  correlation: number;
  sample_count: number;
  interpretation: string;
  computed_at: string;
}

export interface TextAnalyzeOut {
  sentiment_score: number;
  sentiment_label: string;
  confidence: number;
  entities: Array<Record<string, unknown>>;
  topics: string[];
  impact_sectors: Record<string, number>;
  is_geopolitical: boolean;
  regions: string[];
  region: string | null;
  summary: string | null;
  model: string;
}

export const sentimentApi = {
  overview: () => apiClient.get<SentimentOverviewOut>("/sentiment/overview"),
  history: (symbol?: string, limit = 72) => {
    const q = new URLSearchParams({ limit: String(limit) });
    if (symbol) q.set("symbol", symbol);
    return apiClient.get<SentimentSnapshotOut[]>(`/sentiment/history?${q.toString()}`);
  },
  heatmap: () => apiClient.get<GeoHeatmapOut>("/sentiment/heatmap"),
  events: (limit = 20, offset = 0) => apiClient.get<Page<GeoEventOut>>(`/sentiment/events?limit=${limit}&offset=${offset}`),
  correlation: (symbol = "BTC") => apiClient.get<CorrelationOut>(`/sentiment/correlation?symbol=${encodeURIComponent(symbol)}`),
  analyzeText: (text: string, symbol?: string) =>
    apiClient.post<TextAnalyzeOut>("/sentiment/analyze", { text, symbol }),
};
