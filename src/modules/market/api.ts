import { apiClient, Page } from "@/lib/api-client";

export interface SentimentBadge {
  index: number | null;
  label: string | null;
  score: number | null;
  as_of: string | null;
}

export interface AssetRow {
  symbol: string;
  name: string;
  image_url: string | null;
  rank: number | null;
  price: number | null;
  change_1h_pct: number | null;
  change_24h_pct: number | null;
  change_7d_pct: number | null;
  market_cap: number | null;
  volume_24h: number | null;
  high_24h: number | null;
  low_24h: number | null;
  price_updated_at: string | null;
  sentiment: SentimentBadge;
}

export interface MarketPulse {
  fear_greed_value: number | null;
  fear_greed_label: string | null;
  total_market_cap_usd: number | null;
  total_volume_24h_usd: number | null;
  btc_dominance_pct: number | null;
  eth_dominance_pct: number | null;
  market_cap_change_24h_pct: number | null;
  active_cryptocurrencies: number | null;
  updated_at: string | null;
}

export interface MarketOverview {
  pulse: MarketPulse;
  assets: AssetRow[];
  global_sentiment: SentimentBadge;
  ingestion_active: boolean;
  generated_at: string;
}

export interface CandleOut {
  t: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
  qv: number;
  n: number;
  closed: boolean;
}

export interface CandleSeries {
  symbol: string;
  interval: string;
  candles: CandleOut[];
  count: number;
}

export interface IndicatorValues {
  close: number;
  sma_20: number | null;
  sma_50: number | null;
  sma_200: number | null;
  ema_12: number | null;
  ema_26: number | null;
  ema_50: number | null;
  rsi_14: number | null;
  macd_line: number | null;
  macd_signal: number | null;
  macd_hist: number | null;
  bollinger_upper: number | null;
  bollinger_middle: number | null;
  bollinger_lower: number | null;
  bollinger_pct_b: number | null;
  atr_14: number | null;
  volatility_24h_pct: number | null;
}

export interface TechnicalIndicatorsOut {
  symbol: string;
  interval: string;
  candle_count: number;
  indicators: IndicatorValues;
  signal_summary: string;
  reasons: string[];
  as_of: string;
}

export interface MarketDepthLevel {
  price: number;
  amount: number;
}

export interface MarketDepthOut {
  symbol: string;
  pair: string;
  bids: MarketDepthLevel[];
  asks: MarketDepthLevel[];
  best_bid: number | null;
  best_ask: number | null;
  mid: number | null;
  spread: number | null;
  spread_pct: number | null;
  source: string;
  updated_at: string;
}

export interface NewsAnalysis {
  status: string;
  sentiment_score: number | null;
  sentiment_label: string | null;
  confidence: number | null;
  entities: Array<Record<string, unknown>>;
  topics: string[];
  impact_sectors: Record<string, number>;
  is_geopolitical: boolean;
  regions: string[];
  summary: string | null;
  analyzed_at: string | null;
}

export interface NewsOut {
  id: string;
  title: string;
  url: string;
  summary: string | null;
  source_name: string;
  author: string | null;
  image_url: string | null;
  published_at: string;
  origin: string;
  symbols: string[];
  analysis: NewsAnalysis;
}

export interface IngestionSourceOut {
  name: string;
  label: string;
  kind: string;
  engine: string;
  description: string;
  status: string;
  enabled: boolean;
  started_at: string | null;
  heartbeat_at: string | null;
  last_event_at: string | null;
  last_error: string | null;
  last_error_at: string | null;
  events_total: number;
  events_per_minute: number;
  latency_ms: number | null;
  uptime_pct: number | null;
  error_count: number;
  restarts: number;
  stale: boolean;
}

export interface IngestionOverview {
  sources: IngestionSourceOut[];
  events_per_minute: number;
  avg_latency_ms: number | null;
  worker_online: boolean;
  ticks_last_hour: number;
  generated_at: string;
}

export interface SocialOut {
  id: string;
  platform: string;
  title: string;
  text: string;
  url: string;
  author: string | null;
  community: string | null;
  posted_at: string;
  score: number;
  comments: number;
  symbols: string[];
  analysis: NewsAnalysis;
}

export const marketApi = {
  overview: (limit = 10) => apiClient.get<MarketOverview>(`/market/overview?limit=${limit}`),
  assets: (tab: "hot" | "gainers" | "losers" | "volume" | "new" | "market_cap" = "hot", limit = 50) =>
    apiClient.get<AssetRow[]>(`/market/assets?tab=${tab}&limit=${limit}`),
  candles: (symbol: string, interval = "1h", limit = 120) =>
    apiClient.get<CandleSeries>(
      `/market/assets/${encodeURIComponent(symbol)}/candles?interval=${interval}&limit=${limit}`
    ),
  indicators: (symbol: string, interval = "1h") =>
    apiClient.get<TechnicalIndicatorsOut>(
      `/market/assets/${encodeURIComponent(symbol)}/indicators?interval=${interval}`
    ),
  depth: (symbol: string, limit = 20) =>
    apiClient.get<MarketDepthOut>(`/market/assets/${encodeURIComponent(symbol)}/depth?limit=${limit}`),
  news: (params: { symbol?: string; limit?: number; offset?: number } = {}) => {
    const q = new URLSearchParams();
    if (params.symbol) q.set("symbol", params.symbol);
    q.set("limit", String(params.limit ?? 20));
    q.set("offset", String(params.offset ?? 0));
    return apiClient.get<Page<NewsOut>>(`/market/news?${q.toString()}`);
  },
  social: (params: { symbol?: string; limit?: number; offset?: number } = {}) => {
    const q = new URLSearchParams();
    if (params.symbol) q.set("symbol", params.symbol);
    q.set("limit", String(params.limit ?? 15));
    q.set("offset", String(params.offset ?? 0));
    return apiClient.get<Page<SocialOut>>(`/market/social?${q.toString()}`);
  },
  ingestion: () => apiClient.get<IngestionOverview>("/market/ingestion"),
  toggleSource: (name: string, enabled: boolean) =>
    apiClient.post<IngestionSourceOut>(`/market/ingestion/sources/${encodeURIComponent(name)}`, { enabled }),
};
