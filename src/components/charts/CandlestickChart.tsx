"use client";

import React, { useEffect, useRef, useState } from "react";
import { createChart, ColorType, CrosshairMode, type UTCTimestamp } from "lightweight-charts";
import { useTheme } from "@/lib/theme-context";
import type { CandleOut } from "@/modules/market/api";
import { formatCompact, formatCurrency } from "@/lib/format";

interface HoverOhlcv {
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export function CandlestickChart({
  candles,
  height = 380,
}: {
  candles: CandleOut[];
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { theme } = useTheme();
  const latest = candles[candles.length - 1];
  const [hover, setHover] = useState<HoverOhlcv | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || candles.length === 0) return;

    const isDark = theme === "dark";
    const chart = createChart(el, {
      width: el.clientWidth,
      height,
      layout: {
        background: { type: ColorType.Solid, color: isDark ? "#181A20" : "#FFFFFF" },
        textColor: isDark ? "#848E9C" : "#707A8A",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: isDark ? "#232830" : "#F0F1F2" },
        horzLines: { color: isDark ? "#232830" : "#F0F1F2" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
      },
      rightPriceScale: {
        borderColor: isDark ? "#2B3139" : "#EAECEF",
      },
      timeScale: {
        borderColor: isDark ? "#2B3139" : "#EAECEF",
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: "#0ECB81",
      downColor: "#F6465D",
      borderVisible: false,
      wickUpColor: "#0ECB81",
      wickDownColor: "#F6465D",
    });

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: "volume" },
      priceScaleId: "",
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    });

    // Deduplicate & sort strictly ascending by unix seconds (required by lightweight-charts)
    const byTime = new Map<number, CandleOut>();
    for (const c of candles) {
      const sec = Math.floor(Date.parse(c.t) / 1000);
      if (!Number.isNaN(sec)) byTime.set(sec, c);
    }
    const sorted = Array.from(byTime.entries()).sort((a, b) => a[0] - b[0]);

    candleSeries.setData(
      sorted.map(([sec, c]) => ({
        time: sec as UTCTimestamp,
        open: c.o,
        high: c.h,
        low: c.l,
        close: c.c,
      }))
    );

    volumeSeries.setData(
      sorted.map(([sec, c]) => ({
        time: sec as UTCTimestamp,
        value: c.v,
        color: c.c >= c.o ? "rgba(14, 203, 129, 0.28)" : "rgba(246, 70, 93, 0.28)",
      }))
    );

    chart.timeScale().fitContent();

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || !param.seriesData) {
        setHover(null);
        return;
      }
      const bar = param.seriesData.get(candleSeries) as
        | { open: number; high: number; low: number; close: number }
        | undefined;
      const vol = param.seriesData.get(volumeSeries) as { value: number } | undefined;
      if (bar) {
        setHover({
          o: bar.open,
          h: bar.high,
          l: bar.low,
          c: bar.close,
          v: vol?.value ?? 0,
        });
      }
    });

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          chart.applyOptions({ width: entry.contentRect.width });
        }
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.remove();
    };
  }, [candles, height, theme]);

  const active = hover ?? (latest ? { o: latest.o, h: latest.h, l: latest.l, c: latest.c, v: latest.v } : null);
  const isUp = active ? active.c >= active.o : true;

  return (
    <div className="relative w-full">
      {active && (
        <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] tabular-nums text-[var(--text-muted)]">
          <span>
            O <strong className={isUp ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}>{formatCurrency(active.o)}</strong>
          </span>
          <span>
            H <strong className={isUp ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}>{formatCurrency(active.h)}</strong>
          </span>
          <span>
            L <strong className={isUp ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}>{formatCurrency(active.l)}</strong>
          </span>
          <span>
            C <strong className={isUp ? "text-[var(--accent-text)]" : "text-[var(--danger)]"}>{formatCurrency(active.c)}</strong>
          </span>
          <span>
            Vol <strong className="text-[var(--text-primary)]">{formatCompact(active.v)}</strong>
          </span>
        </div>
      )}
      <div ref={containerRef} className="w-full" style={{ height }} />
    </div>
  );
}
