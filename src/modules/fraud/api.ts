import { apiClient, Page } from "@/lib/api-client";

export interface Finding {
  id: string;
  swc: string | null;
  title: string;
  severity: string;
  category: string;
  description: string;
  recommendation: string;
  lines: number[];
  snippet: string | null;
  function: string | null;
  contract: string | null;
}

export interface ScanOut {
  id: string;
  user_id: string;
  chain: string;
  address: string | null;
  contract_name: string | null;
  verified: boolean;
  compiler_version: string | null;
  is_proxy: boolean;
  implementation: string | null;
  kind: string;
  findings: Finding[];
  risk_score: number;
  risk_label: string;
  stats: Record<string, unknown>;
  duration_ms: number;
  created_at: string;
}

export interface ScoreComponent {
  name: string;
  score: number;
  max?: number;
  weight?: number;
  detail?: string;
}

export interface ProjectScoreOut {
  id: string;
  chain: string;
  address: string;
  symbol: string | null;
  score: number;
  label: string;
  components: ScoreComponent[];
  inputs: Record<string, unknown>;
  computed_at: string;
}

export interface FraudAlertOut {
  id: string;
  type: string;
  severity: string;
  token_address: string | null;
  pair_address: string | null;
  chain: string;
  symbol: string | null;
  title: string;
  body: string;
  evidence: Record<string, unknown>;
  fingerprint: string;
  risk_score: number;
  acknowledged_at: string | null;
  acknowledged_by: string | null;
  created_at: string;
}

export interface WatchedPairOut {
  id: string;
  chain: string;
  pair_address: string;
  token_address: string | null;
  base_symbol: string | null;
  quote_symbol: string | null;
  dex: string | null;
  label: string | null;
  active: boolean;
  last_checked_at: string | null;
  last_liquidity_usd: number | null;
  last_price_usd: number | null;
  created_at: string;
}

export interface BlacklistOut {
  id: string;
  address: string;
  chain: string;
  risk_score: number;
  reason: string;
  status: string;
  source: string;
  notes: string | null;
  tags: string[];
  created_at: string;
}

export interface FraudStatsOut {
  total_scans: number;
  recent_scans_24h: number;
  alerts_by_severity: Record<string, number>;
  monitored_pairs: number;
  blacklisted_addresses: number;
  average_project_score: number | null;
}

export const fraudApi = {
  stats: () => apiClient.get<FraudStatsOut>("/fraud/stats"),
  scan: (chain: string, address: string) => apiClient.post<ScanOut>("/fraud/scan", { chain, address }),
  scanSource: (chain: string, source_code: string, contract_name?: string) =>
    apiClient.post<ScanOut>("/fraud/scan", { chain, source_code, contract_name }),
  projectScore: (chain: string, address: string) =>
    apiClient.get<ProjectScoreOut>(`/fraud/project-scores/${encodeURIComponent(chain)}/${encodeURIComponent(address)}`),
  alerts: (limit = 25, offset = 0) =>
    apiClient.get<Page<FraudAlertOut>>(`/fraud/alerts?limit=${limit}&offset=${offset}`),
  acknowledgeAlert: (id: string, note?: string) =>
    apiClient.post<FraudAlertOut>(`/fraud/alerts/${encodeURIComponent(id)}/acknowledge`, { note: note ?? null }),
  watchedPairs: () => apiClient.get<WatchedPairOut[]>("/fraud/watched-pairs"),
  addWatchedPair: (chain: string, pair_address: string, base_symbol?: string) =>
    apiClient.post<WatchedPairOut>("/fraud/watched-pairs", { chain, pair_address, base_symbol }),
  removeWatchedPair: (id: string) => apiClient.delete<void>(`/fraud/watched-pairs/${encodeURIComponent(id)}`),
  blacklist: () => apiClient.get<BlacklistOut[]>("/fraud/blacklist"),
  checkBlacklist: (address: string) =>
    apiClient.get<BlacklistOut | null>(`/fraud/blacklist/check/${encodeURIComponent(address)}`),
  addBlacklist: (address: string, chain: string, reason: string) =>
    apiClient.post<BlacklistOut>("/fraud/blacklist", { address, chain, reason }),
  removeBlacklist: (id: string) => apiClient.delete<void>(`/fraud/blacklist/${encodeURIComponent(id)}`),
};
