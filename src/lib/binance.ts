"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CandleOut, MarketDepthLevel, MarketDepthOut } from "@/modules/market/api";

export const BINANCE_REST_BASES = [
  "https://data-api.binance.vision/api/v3",
  "https://api.binance.com/api/v3",
] as const;

export const BINANCE_WS_BASES = [
  "wss://data-stream.binance.vision",
  "wss://stream.binance.com:9443",
] as const;

export const DEFAULT_BINANCE_SYMBOLS = [
  "BTC",
  "ETH",
  "BNB",
  "SOL",
  "XRP",
  "ADA",
  "DOGE",
  "AVAX",
  "LINK",
  "DOT",
  "LTC",
  "UNI",
] as const;

export const CANONICAL_SYMBOL_RANK: Record<string, number> = {
  BTC: 1,
  ETH: 2,
  BNB: 3,
  SOL: 4,
  XRP: 5,
  ADA: 6,
  DOGE: 7,
  AVAX: 8,
  LINK: 9,
  DOT: 10,
  LTC: 11,
  UNI: 12,
};

export const BINANCE_NAMES: Record<string, string> = {
  BTC: "Bitcoin",
  ETH: "Ethereum",
  BNB: "BNB",
  SOL: "Solana",
  XRP: "XRP",
  ADA: "Cardano",
  DOGE: "Dogecoin",
  AVAX: "Avalanche",
  LINK: "Chainlink",
  DOT: "Polkadot",
  LTC: "Litecoin",
  UNI: "Uniswap",
};

const STABLE_QUOTES = new Set(["USDT", "USDC", "BUSD", "FDUSD", "TUSD", "DAI"]);

export type BinanceWsStatus = "connecting" | "live" | "reconnecting" | "disconnected";

export interface BinanceLiveTicker {
  symbol: string;
  pair: string;
  price: number;
  change24hPct: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  updatedAt: string;
}

export interface BinanceTrade {
  id: number;
  price: number;
  qty: number;
  quoteQty: number;
  time: number;
  isSell: boolean;
}

export function baseSymbolFromPair(symbolOrPair: string): string {
  const upper = symbolOrPair.trim().toUpperCase();
  if (upper.endsWith("USDT") && upper.length > 4) {
    return upper.slice(0, -4);
  }
  if (upper.endsWith("USD") && upper.length > 3 && !STABLE_QUOTES.has(upper)) {
    return upper.slice(0, -3);
  }
  return upper;
}

export function toBinancePair(symbol: string): string {
  const base = baseSymbolFromPair(symbol);
  return `${base}USDT`;
}

function safeCloseSocket(ws: WebSocket | null) {
  if (!ws) return;
  if (ws.readyState === WebSocket.OPEN) {
    ws.close();
  }
}

async function fetchBinanceJson<T>(pathAndQuery: string): Promise<T> {
  let lastError: unknown = null;
  for (const base of BINANCE_REST_BASES) {
    try {
      const res = await fetch(`${base}${pathAndQuery}`, {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) {
        lastError = new Error(`Binance HTTP ${res.status}`);
        continue;
      }
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Failed to reach Binance API");
}

type RawKline = [
  number,
  string,
  string,
  string,
  string,
  string,
  number,
  string,
  number,
];

export async function fetchBinanceKlines(symbol: string, interval: string, limit = 200): Promise<CandleOut[]> {
  const pair = toBinancePair(symbol);
  const rows = await fetchBinanceJson<RawKline[]>(
    `/klines?symbol=${encodeURIComponent(pair)}&interval=${encodeURIComponent(interval)}&limit=${limit}`
  );
  const now = Date.now();
  return rows.map((r) => ({
    t: new Date(Number(r[0])).toISOString(),
    o: Number(r[1]),
    h: Number(r[2]),
    l: Number(r[3]),
    c: Number(r[4]),
    v: Number(r[5]),
    qv: Number(r[7]),
    n: Number(r[8]),
    closed: now >= Number(r[6]),
  }));
}

interface RawDepthResponse {
  lastUpdateId: number;
  bids: [string, string][];
  asks: [string, string][];
}

function buildDepth(
  symbol: string,
  rawBids: [string, string][],
  rawAsks: [string, string][],
  source: string
): MarketDepthOut {
  const bids: MarketDepthLevel[] = rawBids.map(([p, a]) => ({ price: Number(p), amount: Number(a) }));
  const asks: MarketDepthLevel[] = rawAsks.map(([p, a]) => ({ price: Number(p), amount: Number(a) }));
  const best_bid = bids[0]?.price ?? null;
  const best_ask = asks[0]?.price ?? null;
  const mid = best_bid !== null && best_ask !== null ? (best_bid + best_ask) / 2 : best_bid ?? best_ask;
  const spread = best_bid !== null && best_ask !== null ? best_ask - best_bid : null;
  const spread_pct = spread !== null && mid && mid > 0 ? (spread / mid) * 100 : null;
  return {
    symbol: baseSymbolFromPair(symbol),
    pair: toBinancePair(symbol),
    bids,
    asks,
    best_bid,
    best_ask,
    mid,
    spread,
    spread_pct,
    source,
    updated_at: new Date().toISOString(),
  };
}

export async function fetchBinanceDepth(symbol: string, limit = 20): Promise<MarketDepthOut> {
  const pair = toBinancePair(symbol);
  const raw = await fetchBinanceJson<RawDepthResponse>(
    `/depth?symbol=${encodeURIComponent(pair)}&limit=${limit}`
  );
  return buildDepth(symbol, raw.bids, raw.asks, "Live Order Book");
}

interface RawTradeRow {
  id: number;
  price: string;
  qty: string;
  quoteQty: string;
  time: number;
  isBuyerMaker: boolean;
}

export async function fetchBinanceRecentTrades(symbol: string, limit = 20): Promise<BinanceTrade[]> {
  const pair = toBinancePair(symbol);
  const rows = await fetchBinanceJson<RawTradeRow[]>(
    `/trades?symbol=${encodeURIComponent(pair)}&limit=${limit}`
  );
  return rows
    .map((r) => ({
      id: r.id,
      price: Number(r.price),
      qty: Number(r.qty),
      quoteQty: Number(r.quoteQty),
      time: r.time,
      isSell: Boolean(r.isBuyerMaker),
    }))
    .reverse();
}

interface RawTicker24h {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  highPrice: string;
  lowPrice: string;
  quoteVolume: string;
}

export async function fetchBinanceTickers24h(symbols: string[]): Promise<Record<string, BinanceLiveTicker>> {
  const pairs = Array.from(
    new Set(
      symbols
        .map((s) => baseSymbolFromPair(s))
        .filter((s) => s.length > 0 && !STABLE_QUOTES.has(s))
        .map((s) => `${s}USDT`)
    )
  );
  if (pairs.length === 0) return {};

  const items = await fetchBinanceJson<RawTicker24h[]>(
    `/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(pairs))}`
  );
  const nowIso = new Date().toISOString();
  const out: Record<string, BinanceLiveTicker> = {};
  for (const item of items) {
    const sym = baseSymbolFromPair(item.symbol);
    out[sym] = {
      symbol: sym,
      pair: item.symbol,
      price: Number(item.lastPrice),
      change24hPct: Number(item.priceChangePercent),
      high24h: Number(item.highPrice),
      low24h: Number(item.lowPrice),
      volume24h: Number(item.quoteVolume),
      updatedAt: nowIso,
    };
  }
  return out;
}

interface Ws24hTickerPayload {
  s: string;
  c: string;
  P: string;
  h: string;
  l: string;
  q: string;
  E: number;
}

export function useBinanceTickers(symbols: string[]) {
  const normalizedKey = useMemo(() => {
    const unique = Array.from(
      new Set(
        symbols
          .map((s) => baseSymbolFromPair(s))
          .filter((s) => s.length > 0 && !STABLE_QUOTES.has(s))
      )
    ).sort();
    return unique.join(",");
  }, [symbols]);

  const [tickers, setTickers] = useState<Record<string, BinanceLiveTicker>>({});
  const [status, setStatus] = useState<BinanceWsStatus>("disconnected");
  const [lastEventAt, setLastEventAt] = useState<string | null>(null);
  const bufferRef = useRef<Record<string, BinanceLiveTicker>>({});

  useEffect(() => {
    if (typeof window === "undefined" || !normalizedKey) {
      setStatus("disconnected");
      return;
    }

    const baseSymbols = normalizedKey.split(",");
    const streams = baseSymbols.map((s) => `${s.toLowerCase()}usdt@ticker`).join("/");

    let closedByUser = false;
    let attempt = 0;
    let baseIdx = 0;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const flushTimer = window.setInterval(() => {
      const pending = bufferRef.current;
      if (Object.keys(pending).length === 0) return;
      bufferRef.current = {};
      setTickers((prev) => ({ ...prev, ...pending }));
    }, 200);

    const scheduleReconnect = () => {
      if (closedByUser) return;
      setStatus("reconnecting");
      const delayMs = Math.min(1000 * Math.pow(2, attempt), 15000);
      attempt += 1;
      baseIdx = (baseIdx + 1) % BINANCE_WS_BASES.length;
      reconnectTimer = setTimeout(connect, delayMs);
    };

    const connect = () => {
      if (closedByUser) return;
      setStatus(attempt === 0 ? "connecting" : "reconnecting");
      const url = `${BINANCE_WS_BASES[baseIdx]}/stream?streams=${streams}`;
      try {
        ws = new WebSocket(url);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        if (closedByUser) {
          ws?.close();
          return;
        }
        attempt = 0;
        setStatus("live");
      };

      ws.onmessage = (ev) => {
        if (closedByUser) return;
        try {
          const parsed = JSON.parse(ev.data) as { data?: Ws24hTickerPayload } | Ws24hTickerPayload;
          const d = "data" in parsed && parsed.data ? parsed.data : (parsed as Ws24hTickerPayload);
          if (!d || !d.s) return;
          const sym = baseSymbolFromPair(d.s);
          const ts = d.E ? new Date(d.E).toISOString() : new Date().toISOString();
          bufferRef.current[sym] = {
            symbol: sym,
            pair: d.s,
            price: Number(d.c),
            change24hPct: Number(d.P),
            high24h: Number(d.h),
            low24h: Number(d.l),
            volume24h: Number(d.q),
            updatedAt: ts,
          };
          setLastEventAt(ts);
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        if (!closedByUser) setStatus("reconnecting");
      };

      ws.onclose = () => {
        if (!closedByUser) {
          scheduleReconnect();
        }
      };
    };

    connect();

    return () => {
      closedByUser = true;
      window.clearInterval(flushTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      safeCloseSocket(ws);
      setStatus("disconnected");
    };
  }, [normalizedKey]);

  return { tickers, status, lastEventAt };
}

interface WsKlinePayload {
  k?: {
    t: number;
    o: string;
    h: string;
    l: string;
    c: string;
    v: string;
    q: string;
    n: number;
    x: boolean;
  };
}

export function useBinanceKline(symbol: string, interval: string) {
  const pair = toBinancePair(symbol);
  const [liveCandle, setLiveCandle] = useState<CandleOut | null>(null);
  const [status, setStatus] = useState<BinanceWsStatus>("disconnected");
  const [lastEventAt, setLastEventAt] = useState<string | null>(null);

  useEffect(() => {
    setLiveCandle(null);
    if (typeof window === "undefined" || !pair || !interval) {
      setStatus("disconnected");
      return;
    }

    let closedByUser = false;
    let attempt = 0;
    let baseIdx = 0;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleReconnect = () => {
      if (closedByUser) return;
      setStatus("reconnecting");
      const delayMs = Math.min(1000 * Math.pow(2, attempt), 15000);
      attempt += 1;
      baseIdx = (baseIdx + 1) % BINANCE_WS_BASES.length;
      reconnectTimer = setTimeout(connect, delayMs);
    };

    const connect = () => {
      if (closedByUser) return;
      setStatus(attempt === 0 ? "connecting" : "reconnecting");
      const url = `${BINANCE_WS_BASES[baseIdx]}/ws/${pair.toLowerCase()}@kline_${interval}`;
      try {
        ws = new WebSocket(url);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        if (closedByUser) {
          ws?.close();
          return;
        }
        attempt = 0;
        setStatus("live");
      };

      ws.onmessage = (ev) => {
        if (closedByUser) return;
        try {
          const msg = JSON.parse(ev.data) as WsKlinePayload;
          const k = msg.k;
          if (!k) return;
          const nowIso = new Date().toISOString();
          setLiveCandle({
            t: new Date(k.t).toISOString(),
            o: Number(k.o),
            h: Number(k.h),
            l: Number(k.l),
            c: Number(k.c),
            v: Number(k.v),
            qv: Number(k.q),
            n: k.n,
            closed: Boolean(k.x),
          });
          setLastEventAt(nowIso);
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        if (!closedByUser) setStatus("reconnecting");
      };

      ws.onclose = () => {
        if (!closedByUser) {
          scheduleReconnect();
        }
      };
    };

    connect();

    return () => {
      closedByUser = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      safeCloseSocket(ws);
      setStatus("disconnected");
    };
  }, [pair, interval]);

  return { liveCandle, status, lastEventAt };
}

interface WsDepthPayload {
  bids?: [string, string][];
  asks?: [string, string][];
}

export function useBinanceDepth(symbol: string, levels: 5 | 10 | 20 = 20) {
  const baseSymbol = baseSymbolFromPair(symbol);
  const pair = toBinancePair(baseSymbol);
  const [depth, setDepth] = useState<MarketDepthOut | null>(null);
  const [status, setStatus] = useState<BinanceWsStatus>("disconnected");
  const latestRef = useRef<MarketDepthOut | null>(null);

  useEffect(() => {
    setDepth(null);
    latestRef.current = null;
    if (typeof window === "undefined" || !pair) {
      setStatus("disconnected");
      return;
    }

    let closedByUser = false;
    let attempt = 0;
    let baseIdx = 0;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const flushTimer = window.setInterval(() => {
      if (latestRef.current) {
        setDepth(latestRef.current);
        latestRef.current = null;
      }
    }, 150);

    const scheduleReconnect = () => {
      if (closedByUser) return;
      setStatus("reconnecting");
      const delayMs = Math.min(1000 * Math.pow(2, attempt), 15000);
      attempt += 1;
      baseIdx = (baseIdx + 1) % BINANCE_WS_BASES.length;
      reconnectTimer = setTimeout(connect, delayMs);
    };

    const connect = () => {
      if (closedByUser) return;
      setStatus(attempt === 0 ? "connecting" : "reconnecting");
      const url = `${BINANCE_WS_BASES[baseIdx]}/ws/${pair.toLowerCase()}@depth${levels}@100ms`;
      try {
        ws = new WebSocket(url);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        if (closedByUser) {
          ws?.close();
          return;
        }
        attempt = 0;
        setStatus("live");
      };

      ws.onmessage = (ev) => {
        if (closedByUser) return;
        try {
          const msg = JSON.parse(ev.data) as WsDepthPayload;
          if (!msg.bids || !msg.asks) return;
          latestRef.current = buildDepth(baseSymbol, msg.bids, msg.asks, "Live Stream");
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        if (!closedByUser) setStatus("reconnecting");
      };

      ws.onclose = () => {
        if (!closedByUser) {
          scheduleReconnect();
        }
      };
    };

    connect();

    return () => {
      closedByUser = true;
      window.clearInterval(flushTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      safeCloseSocket(ws);
      setStatus("disconnected");
    };
  }, [baseSymbol, pair, levels]);

  return { depth, status };
}

interface WsAggTradePayload {
  a: number;
  p: string;
  q: string;
  T: number;
  m: boolean;
}

export function useBinanceTrades(symbol: string, maxTrades = 20) {
  const pair = toBinancePair(symbol);
  const [trades, setTrades] = useState<BinanceTrade[]>([]);
  const [status, setStatus] = useState<BinanceWsStatus>("disconnected");
  const queueRef = useRef<BinanceTrade[]>([]);

  useEffect(() => {
    setTrades([]);
    queueRef.current = [];
    if (typeof window === "undefined" || !pair) {
      setStatus("disconnected");
      return;
    }

    let closedByUser = false;
    let attempt = 0;
    let baseIdx = 0;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    void fetchBinanceRecentTrades(symbol, maxTrades)
      .then((initial) => {
        if (!closedByUser) setTrades(initial.slice(0, maxTrades));
      })
      .catch(() => {});

    const flushTimer = window.setInterval(() => {
      if (queueRef.current.length === 0) return;
      const incoming = queueRef.current;
      queueRef.current = [];
      setTrades((prev) => [...incoming.reverse(), ...prev].slice(0, maxTrades));
    }, 120);

    const scheduleReconnect = () => {
      if (closedByUser) return;
      setStatus("reconnecting");
      const delayMs = Math.min(1000 * Math.pow(2, attempt), 15000);
      attempt += 1;
      baseIdx = (baseIdx + 1) % BINANCE_WS_BASES.length;
      reconnectTimer = setTimeout(connect, delayMs);
    };

    const connect = () => {
      if (closedByUser) return;
      setStatus(attempt === 0 ? "connecting" : "reconnecting");
      const url = `${BINANCE_WS_BASES[baseIdx]}/ws/${pair.toLowerCase()}@aggTrade`;
      try {
        ws = new WebSocket(url);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        if (closedByUser) {
          ws?.close();
          return;
        }
        attempt = 0;
        setStatus("live");
      };

      ws.onmessage = (ev) => {
        if (closedByUser) return;
        try {
          const msg = JSON.parse(ev.data) as WsAggTradePayload;
          if (!msg.p || !msg.q) return;
          const price = Number(msg.p);
          const qty = Number(msg.q);
          queueRef.current.push({
            id: msg.a,
            price,
            qty,
            quoteQty: price * qty,
            time: msg.T,
            isSell: Boolean(msg.m),
          });
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        if (!closedByUser) setStatus("reconnecting");
      };

      ws.onclose = () => {
        if (!closedByUser) {
          scheduleReconnect();
        }
      };
    };

    connect();

    return () => {
      closedByUser = true;
      window.clearInterval(flushTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      safeCloseSocket(ws);
      setStatus("disconnected");
    };
  }, [pair, symbol, maxTrades]);

  return { trades, status };
}
