"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  createChart,
  ColorType,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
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
  liveCandle,
  height = 380,
}: {
  candles: CandleOut[];
  liveCandle?: CandleOut | null;
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const lastBarTimeRef = useRef<number>(0);

  const { theme } = useTheme();
  const [hover, setHover] = useState<HoverOhlcv | null>(null);
  const [latestBar, setLatestBar] = useState<HoverOhlcv | null>(() => {
    const last = candles[candles.length - 1];
    return last ? { o: last.o, h: last.h, l: last.l, c: last.c, v: last.v } : null;
  });

  // 1. Initialize chart instance once per (height, theme)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const isDark = theme === "dark";
    const chart = createChart(el, {
      width: el.clientWidth,
      height,
      layout: {
        background: { type: ColorType.Solid, color: isDark ? "#14211C" : "#FAFFFD" },
        textColor: isDark ? "#8AA599" : "#567166",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: isDark ? "#1E312A" : "#E5F2EC" },
        horzLines: { color: isDark ? "#1E312A" : "#E5F2EC" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
      },
      rightPriceScale: {
        borderColor: isDark ? "#253B32" : "#CFE4D9",
      },
      timeScale: {
        borderColor: isDark ? "#253B32" : "#CFE4D9",
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const upColor = isDark ? "#34D399" : "#059669";
    const downColor = isDark ? "#F26D7D" : "#D9384E";

    const candleSeries = chart.addCandlestickSeries({
      upColor,
      downColor,
      borderVisible: false,
      wickUpColor: upColor,
      wickDownColor: downColor,
    });

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: "volume" },
      priceScaleId: "",
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    lastBarTimeRef.current = 0;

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
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
      lastBarTimeRef.current = 0;
    };
  }, [height, theme]);

  // 2. Load historical series when candles (or chart instance) changes
  useEffect(() => {
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    if (!chart || !candleSeries || !volumeSeries || candles.length === 0) return;

    const byTime = new Map<number, CandleOut>();
    for (const c of candles) {
      const sec = Math.floor(Date.parse(c.t) / 1000);
      if (!Number.isNaN(sec)) byTime.set(sec, c);
    }
    const sorted = Array.from(byTime.entries()).sort((a, b) => a[0] - b[0]);
    if (sorted.length === 0) return;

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
        color: c.c >= c.o ? "rgba(52, 211, 153, 0.28)" : "rgba(242, 109, 125, 0.28)",
      }))
    );

    const last = sorted[sorted.length - 1];
    lastBarTimeRef.current = last[0];
    setLatestBar({ o: last[1].o, h: last[1].h, l: last[1].l, c: last[1].c, v: last[1].v });
    chart.timeScale().fitContent();
  }, [candles, height, theme]);

  // 3. Apply incremental live tick updates without recreating chart
  useEffect(() => {
    if (!liveCandle) return;
    const candleSeries = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    if (!candleSeries || !volumeSeries) return;

    const sec = Math.floor(Date.parse(liveCandle.t) / 1000);
    if (Number.isNaN(sec) || sec < lastBarTimeRef.current) return;

    candleSeries.update({
      time: sec as UTCTimestamp,
      open: liveCandle.o,
      high: liveCandle.h,
      low: liveCandle.l,
      close: liveCandle.c,
    });
    volumeSeries.update({
      time: sec as UTCTimestamp,
      value: liveCandle.v,
      color: liveCandle.c >= liveCandle.o ? "rgba(52, 211, 153, 0.28)" : "rgba(242, 109, 125, 0.28)",
    });

    lastBarTimeRef.current = sec;
    setLatestBar({
      o: liveCandle.o,
      h: liveCandle.h,
      l: liveCandle.l,
      c: liveCandle.c,
      v: liveCandle.v,
    });
  }, [liveCandle]);

  const active = hover ?? latestBar;
  const isUp = active ? active.c >= active.o : true;

  return (
    <div className="relative w-full">
      {active && (
        <div className="sp-mono mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] tabular-nums text-[var(--text-muted)]">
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
      <div ref={containerRef} className="w-full overflow-hidden rounded-[12px]" style={{ height }} />
    </div>
  );
}
