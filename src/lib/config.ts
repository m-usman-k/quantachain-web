export const config = {
  appName: process.env.NEXT_PUBLIC_APP_NAME || "QuantaChain",
  apiBaseUrl: (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api/v1").replace(/\/+$/, ""),
  wsBaseUrl: (process.env.NEXT_PUBLIC_WS_BASE_URL || "ws://127.0.0.1:8000/api/v1").replace(/\/+$/, ""),
  staleMarketSeconds: Number(process.env.NEXT_PUBLIC_STALE_MARKET_SECONDS || 10),
  staleQuoteSeconds: Number(process.env.NEXT_PUBLIC_STALE_QUOTE_SECONDS || 5),
} as const;
