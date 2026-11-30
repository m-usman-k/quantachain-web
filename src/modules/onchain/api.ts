import { apiClient, Page } from "@/lib/api-client";

export interface WhaleTransferOut {
  id: string;
  tx_hash: string;
  log_index: number;
  chain: string;
  block_number: number;
  block_time: string;
  symbol: string;
  token_address: string | null;
  amount: number;
  amount_usd: number | null;
  price_source: string | null;
  price_timestamp: string | null;
  from_address: string;
  to_address: string;
  from_label: string | null;
  to_label: string | null;
  flow: string;
  risk_level: string;
  confirmation_status: string;
  gas_fee_eth: number | null;
  created_at: string;
}

export interface WalletGraphNode {
  id: string;
  label: string | null;
  entity_type?: string;
  smart_money_score?: number;
  volume_usd?: number;
}

export interface WalletGraphEdge {
  source: string;
  target: string;
  tx_hash?: string;
  amount_usd?: number | null;
  symbol?: string;
}

export interface ClusterGraphOut {
  nodes: WalletGraphNode[];
  edges: WalletGraphEdge[];
  center_address: string | null;
  total_volume_usd: number;
}

export interface NetflowOut {
  symbol: string;
  window_hours: number;
  inflow_usd: number;
  outflow_usd: number;
  netflow_usd: number;
  trend: string;
  updated_at: string;
}

export interface WalletProfileOut {
  id: string;
  address: string;
  chain: string;
  label: string | null;
  entity_type: string;
  balance_usd: number | null;
  smart_money_score: number;
  win_rate: number | null;
  total_profit_usd: number | null;
  total_volume_usd: number | null;
  transaction_count: number;
  tags: string[];
  is_tracked: boolean;
  is_exchange: boolean;
}

export const onchainApi = {
  transfers: (params: { symbol?: string; min_usd?: number; limit?: number; offset?: number } = {}) => {
    const q = new URLSearchParams();
    if (params.symbol) q.set("symbol", params.symbol);
    if (params.min_usd !== undefined) q.set("min_usd", String(params.min_usd));
    q.set("limit", String(params.limit ?? 25));
    q.set("offset", String(params.offset ?? 0));
    return apiClient.get<Page<WhaleTransferOut>>(`/onchain/transfers?${q.toString()}`);
  },
  transferByHash: (txHash: string) =>
    apiClient.get<WhaleTransferOut[]>(`/onchain/transfers/${encodeURIComponent(txHash)}`),
  walletProfile: (address: string) =>
    apiClient.get<WalletProfileOut>(`/onchain/wallets/${encodeURIComponent(address)}`),
  walletGraph: (address: string) =>
    apiClient.get<ClusterGraphOut>(`/onchain/wallets/${encodeURIComponent(address)}/graph`),
  clusters: (limit = 20) => apiClient.get<WalletProfileOut[]>(`/onchain/clusters?limit=${limit}`),
  netflow: (symbol: string) => apiClient.get<NetflowOut>(`/onchain/netflow/${encodeURIComponent(symbol)}`),
};
