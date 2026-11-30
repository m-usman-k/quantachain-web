"use client";

import { useEffect, useRef, useState } from "react";
import { config } from "./config";
import { getStoredTokens } from "./api-client";

export type WsStatus = "disconnected" | "connecting" | "live" | "degraded";

export interface UseWebSocketOptions<T = unknown> {
  path: string;
  enabled?: boolean;
  withAuth?: boolean;
  onMessage?: (data: T) => void;
}

export function useWebSocket<T = unknown>({
  path,
  enabled = true,
  withAuth = false,
  onMessage,
}: UseWebSocketOptions<T>) {
  const [status, setStatus] = useState<WsStatus>("disconnected");
  const [lastEventAt, setLastEventAt] = useState<string | null>(null);
  const [lastPayload, setLastPayload] = useState<T | null>(null);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      setStatus("disconnected");
      return;
    }

    let closedByUser = false;
    let attempt = 0;
    let ws: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (closedByUser) return;
      setStatus(attempt > 0 ? "degraded" : "connecting");

      const base = config.wsBaseUrl;
      const cleanPath = path.startsWith("/") ? path : `/${path}`;
      const sep = cleanPath.includes("?") ? "&" : "?";
      const token = withAuth ? getStoredTokens().accessToken : null;
      const url = token ? `${base}${cleanPath}${sep}token=${encodeURIComponent(token)}` : `${base}${cleanPath}`;

      try {
        ws = new WebSocket(url);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        attempt = 0;
        setStatus("live");
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as T;
          setLastEventAt(new Date().toISOString());
          setLastPayload(data);
          onMessageRef.current?.(data);
        } catch {
          // ignore non-JSON heartbeat frames
        }
      };

      ws.onerror = () => {
        setStatus("degraded");
      };

      ws.onclose = () => {
        if (!closedByUser) {
          scheduleReconnect();
        }
      };
    };

    const scheduleReconnect = () => {
      if (closedByUser) return;
      setStatus("degraded");
      const delayMs = Math.min(1000 * Math.pow(2, attempt), 15000);
      attempt += 1;
      timer = setTimeout(connect, delayMs);
    };

    connect();

    return () => {
      closedByUser = true;
      if (timer) clearTimeout(timer);
      if (ws) ws.close();
      setStatus("disconnected");
    };
  }, [path, enabled, withAuth]);

  return { status, lastEventAt, lastPayload };
}
