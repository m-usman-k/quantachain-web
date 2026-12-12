import { apiClient, Page } from "@/lib/api-client";

export interface WalletAsset {
  symbol: string;
  contract: string | null;
  decimals: number;
}

export interface WalletNetwork {
  key: string;
  name: string;
  kind: string;
  native_symbol: string;
  confirmations: number;
  explorer: string;
  assets: WalletAsset[];
}

export interface WalletOut {
  chain: string;
  chain_name: string;
  asset: string;
  available: number;
  locked: number;
  total: number;
  address: string | null;
}

export interface DepositAddressOut {
  chain: string;
  chain_name: string;
  kind: string;
  address: string;
  native_symbol: string;
  explorer: string;
  assets: WalletAsset[];
}

export interface WalletTransactionOut {
  id: string;
  chain: string;
  asset: string;
  type: string;
  direction: string;
  amount: number;
  balance_after: number;
  status: string;
  tx_hash: string | null;
  from_address: string | null;
  to_address: string | null;
  confirmations: number;
  block_number: number | null;
  reference: string | null;
  note: string | null;
  created_at: string;
}

export interface WithdrawalOut {
  id: string;
  user_id: string;
  chain: string;
  asset: string;
  amount: number;
  fee: number;
  net_amount: number;
  to_address: string;
  status: string;
  tx_hash: string | null;
  admin_note: string | null;
  error: string | null;
  created_at: string;
  decided_at: string | null;
  broadcast_at: string | null;
  confirmed_at: string | null;
}

export interface WalletSummary {
  enabled: boolean;
  total_assets: number;
  pending_withdrawals: number;
  networks: number;
  updated_at: string;
}

export interface WithdrawalCreateInput {
  chain: string;
  asset: string;
  amount: number;
  to_address: string;
  client_withdrawal_id?: string;
}

export const walletsApi = {
  list: () => apiClient.get<WalletOut[]>("/wallets"),
  summary: () => apiClient.get<WalletSummary>("/wallets/summary"),
  networks: () => apiClient.get<WalletNetwork[]>("/wallets/networks"),
  depositAddress: (chain: string) => apiClient.get<DepositAddressOut>(`/wallets/${encodeURIComponent(chain)}/address`),
  transactions: (limit = 25, offset = 0, chain?: string, asset?: string) => {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (chain) params.set("chain", chain);
    if (asset) params.set("asset", asset);
    return apiClient.get<Page<WalletTransactionOut>>(`/wallets/transactions?${params.toString()}`);
  },
  requestWithdrawal: (payload: WithdrawalCreateInput) =>
    apiClient.post<WithdrawalOut>("/wallets/withdrawals", payload),
  listWithdrawals: (limit = 25, offset = 0) =>
    apiClient.get<Page<WithdrawalOut>>(`/wallets/withdrawals?limit=${limit}&offset=${offset}`),
  cancelWithdrawal: (id: string) =>
    apiClient.delete<WithdrawalOut>(`/wallets/withdrawals/${encodeURIComponent(id)}`),
};
