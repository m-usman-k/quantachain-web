import { apiClient, Page } from "@/lib/api-client";

export interface OrderCreateInput {
  symbol: string;
  side: "buy" | "sell";
  type: "market" | "limit" | "stop_loss";
  quantity: number;
  price?: number;
  stop_price?: number;
  mode: "live" | "paper";
  exchange?: string;
  client_order_id: string;
}

export interface OrderOut {
  id: string;
  mode: string;
  exchange: string;
  symbol: string;
  pair: string;
  side: "buy" | "sell";
  type: string;
  quantity: number;
  price: number | null;
  stop_price: number | null;
  status: string;
  filled_quantity: number;
  remaining_quantity: number;
  avg_fill_price: number | null;
  fee: number;
  fee_asset: string;
  client_order_id: string;
  reason: string | null;
  created_at: string;
  filled_at: string | null;
}

export interface FillOut {
  id: string;
  order_id: string;
  symbol: string;
  side: string;
  quantity: number;
  price: number;
  notional: number;
  fee: number;
  fee_asset: string;
  realized_pnl: number;
  created_at: string;
}

export interface PortfolioPosition {
  symbol: string;
  quantity: number;
  avg_entry_price: number;
  current_price: number | null;
  market_value: number;
  unrealized_pnl: number;
  unrealized_pnl_pct: number | null;
  realized_pnl: number;
  allocation_pct: number;
}

export interface AllocationSlice {
  symbol: string;
  pct: number;
  value: number;
}

export interface PortfolioOut {
  mode: string;
  quote_asset: string;
  cash: number;
  positions_value: number;
  equity: number;
  unrealized_pnl: number;
  unrealized_pnl_pct: number | null;
  realized_pnl: number;
  fees_paid: number;
  starting_balance: number | null;
  total_return_pct: number | null;
  day_change_pct: number | null;
  equity_high_water: number | null;
  drawdown_pct: number | null;
  positions: PortfolioPosition[];
  allocation: AllocationSlice[];
  note: string | null;
  updated_at: string;
}

export interface PortfolioHistoryPoint {
  ts: string;
  equity: number;
  cash: number;
  positions_value: number;
  unrealized_pnl: number;
  realized_pnl: number;
}

export interface PaperResetOut {
  canceled_orders: number;
  closed_positions: number;
  portfolio: PortfolioOut;
}

export interface TradingCapabilities {
  paper: boolean;
  live_enabled: boolean;
  supported_exchanges: string[];
  default_exchange: string;
  quote_asset: string;
  paper_starting_balance: number;
  paper_fee_rate: number;
  paper_slippage_bps: number;
  order_types: string[];
}

export interface ExchangeKeyOut {
  id: string;
  exchange: string;
  label: string;
  key_preview: string;
  testnet: boolean;
  permissions: string[];
  is_valid: boolean;
  last_verified_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface ExchangeKeyCreateInput {
  exchange: string;
  label?: string;
  api_key: string;
  secret: string;
  passphrase?: string;
  testnet?: boolean;
}

export interface UsdtDepositAddressOut {
  coin: "USDT";
  network: string;
  address: string;
  tag: string | null;
  exchange: string;
}

export const tradingApi = {
  mode: () => apiClient.get<TradingCapabilities>("/trading/mode"),
  portfolio: (mode: "live" | "paper" = "live") =>
    apiClient.get<PortfolioOut>(`/trading/portfolio?mode=${mode}`),
  portfolioHistory: (mode: "live" | "paper" = "live") =>
    apiClient.get<{ points: PortfolioHistoryPoint[] }>(`/trading/portfolio/history?mode=${mode}`),
  orders: (limit = 25, offset = 0, mode: "live" | "paper" = "live") =>
    apiClient.get<Page<OrderOut>>(`/trading/orders?mode=${mode}&limit=${limit}&offset=${offset}`),
  fills: (limit = 25, offset = 0, mode: "live" | "paper" = "live") =>
    apiClient.get<Page<FillOut>>(`/trading/fills?mode=${mode}&limit=${limit}&offset=${offset}`),
  createOrder: (payload: OrderCreateInput) => apiClient.post<OrderOut>("/trading/orders", payload),
  cancelOrder: (orderId: string) => apiClient.delete<OrderOut>(`/trading/orders/${encodeURIComponent(orderId)}`),
  resetPaper: () => apiClient.post<PaperResetOut>("/trading/paper/reset"),
  listExchangeKeys: () => apiClient.get<ExchangeKeyOut[]>("/trading/exchange-keys"),
  addExchangeKey: (payload: ExchangeKeyCreateInput) =>
    apiClient.post<ExchangeKeyOut>("/trading/exchange-keys", payload),
  verifyExchangeKey: (credentialId: string) =>
    apiClient.post<ExchangeKeyOut>(`/trading/exchange-keys/${encodeURIComponent(credentialId)}/verify`),
  deleteExchangeKey: (credentialId: string) =>
    apiClient.delete<void>(`/trading/exchange-keys/${encodeURIComponent(credentialId)}`),
  usdtDepositAddress: (credentialId: string, network = "TRC20") =>
    apiClient.get<UsdtDepositAddressOut>(
      `/trading/exchange-keys/${encodeURIComponent(credentialId)}/deposit-address?network=${encodeURIComponent(network)}`
    ),
};
