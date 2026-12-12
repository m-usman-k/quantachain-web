function resolveApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const { hostname, origin } = window.location;
    if (hostname !== "localhost" && hostname !== "127.0.0.1") {
      return `${origin}/api/v1`;
    }
  }
  return (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api/v1").replace(/\/+$/, "");
}

function resolveWsBaseUrl(): string {
  if (typeof window !== "undefined") {
    const { hostname, host, protocol } = window.location;
    if (hostname !== "localhost" && hostname !== "127.0.0.1") {
      const wsProto = protocol === "https:" ? "wss:" : "ws:";
      return `${wsProto}//${host}`;
    }
  }
  return (process.env.NEXT_PUBLIC_WS_BASE_URL || "ws://127.0.0.1:8000").replace(/\/+$/, "");
}

export const config = {
  appName: process.env.NEXT_PUBLIC_APP_NAME || "QuantaChain",
  get apiBaseUrl(): string {
    return resolveApiBaseUrl();
  },
  get wsBaseUrl(): string {
    return resolveWsBaseUrl();
  },
  staleMarketSeconds: Number(process.env.NEXT_PUBLIC_STALE_MARKET_SECONDS || 10),
  staleQuoteSeconds: Number(process.env.NEXT_PUBLIC_STALE_QUOTE_SECONDS || 5),
};
