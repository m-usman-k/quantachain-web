"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  createChart,
  ColorType,
  CrosshairMode,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type LineData,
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

type SortedBar = [number, CandleOut];

function computeEma(bars: SortedBar[], period: number): LineData<UTCTimestamp>[] {
  if (bars.length < period) return [];
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i += 1) {
    sum += bars[i][1].c;
  }
  let ema = sum / period;
  const out: LineData<UTCTimestamp>[] = [{ time: bars[period - 1][0] as UTCTimestamp, value: ema }];
  for (let i = period; i < bars.length; i += 1) {
    ema = bars[i][1].c * k + ema * (1 - k);
    out.push({ time: bars[i][0] as UTCTimestamp, value: ema });
  }
  return out;
}

function computeSma(bars: SortedBar[], period: number): LineData<UTCTimestamp>[] {
  if (bars.length < period) return [];
  const out: LineData<UTCTimestamp>[] = [];
  let sum = 0;
  for (let i = 0; i < bars.length; i += 1) {
    sum += bars[i][1].c;
    if (i >= period) sum -= bars[i - period][1].c;
    if (i >= period - 1) {
      out.push({ time: bars[i][0] as UTCTimestamp, value: sum / period });
    }
  }
  return out;
}

function computeBollinger(
  bars: SortedBar[],
  period = 20,
  mult = 2
): { upper: LineData<UTCTimestamp>[]; lower: LineData<UTCTimestamp>[] } {
  if (bars.length < period) return { upper: [], lower: [] };
  const upper: LineData<UTCTimestamp>[] = [];
  const lower: LineData<UTCTimestamp>[] = [];
  for (let i = period - 1; i < bars.length; i += 1) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j += 1) sum += bars[j][1].c;
    const mean = sum / period;
    let sq = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      const diff = bars[j][1].c - mean;
      sq += diff * diff;
    }
    const std = Math.sqrt(sq / period);
    const time = bars[i][0] as UTCTimestamp;
    upper.push({ time, value: mean + mult * std });
    lower.push({ time, value: mean - mult * std });
  }
  return { upper, lower };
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
  const ema9Ref = useRef<ISeriesApi<"Line"> | null>(null);
  const ema21Ref = useRef<ISeriesApi<"Line"> | null>(null);
  const sma50Ref = useRef<ISeriesApi<"Line"> | null>(null);
  const bollUpRef = useRef<ISeriesApi<"Line"> | null>(null);
  const bollLowRef = useRef<ISeriesApi<"Line"> | null>(null);
  const barsRef = useRef<SortedBar[]>([]);
  const lastBarTimeRef = useRef<number>(0);

  const { theme } = useTheme();
  const [showEma9, setShowEma9] = useState(true);
  const [showEma21, setShowEma21] = useState(true);
  const [showSma50, setShowSma50] = useState(false);
  const [showBoll, setShowBoll] = useState(false);
  const [hover, setHover] = useState<HoverOhlcv | null>(null);
  const [latestBar, setLatestBar] = useState<HoverOhlcv | null>(() => {
    const last = candles[candles.length - 1];
    return last ? { o: last.o, h: last.h, l: last.l, c: last.c, v: last.v } : null;
  });

  const syncOverlays = (
    bars: SortedBar[],
    opts: { ema9: boolean; ema21: boolean; sma50: boolean; boll: boolean }
  ) => {
    ema9Ref.current?.setData(opts.ema9 ? computeEma(bars, 9) : []);
    ema21Ref.current?.setData(opts.ema21 ? computeEma(bars, 21) : []);
    sma50Ref.current?.setData(opts.sma50 ? computeSma(bars, 50) : []);
    if (opts.boll) {
      const { upper, lower } = computeBollinger(bars, 20, 2);
      bollUpRef.current?.setData(upper);
      bollLowRef.current?.setData(lower);
    } else {
      bollUpRef.current?.setData([]);
      bollLowRef.current?.setData([]);
    }
  };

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
      scaleMargins: { top: 0.82, bottom: 0 },
    });

    const ema9Series = chart.addLineSeries({
      color: "#6EE7B7",
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const ema21Series = chart.addLineSeries({
      color: "#F59E0B",
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const sma50Series = chart.addLineSeries({
      color: "#38BDF8",
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const bollUpSeries = chart.addLineSeries({
      color: isDark ? "rgba(110, 231, 183, 0.45)" : "rgba(5, 150, 105, 0.45)",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const bollLowSeries = chart.addLineSeries({
      color: isDark ? "rgba(110, 231, 183, 0.45)" : "rgba(5, 150, 105, 0.45)",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    ema9Ref.current = ema9Series;
    ema21Ref.current = ema21Series;
    sma50Ref.current = sma50Series;
    bollUpRef.current = bollUpSeries;
    bollLowRef.current = bollLowSeries;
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
      ema9Ref.current = null;
      ema21Ref.current = null;
      sma50Ref.current = null;
      bollUpRef.current = null;
      bollLowRef.current = null;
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

    barsRef.current = sorted;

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

    syncOverlays(sorted, { ema9: showEma9, ema21: showEma21, sma50: showSma50, boll: showBoll });

    const last = sorted[sorted.length - 1];
    lastBarTimeRef.current = last[0];
    setLatestBar({ o: last[1].o, h: last[1].h, l: last[1].l, c: last[1].c, v: last[1].v });
    chart.timeScale().fitContent();
  }, [candles, height, theme, showEma9, showEma21, showSma50, showBoll]);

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

    // Keep barsRef synced so indicator overlays tick live
    const bars = barsRef.current;
    if (bars.length > 0) {
      const last = bars[bars.length - 1];
      if (last[0] === sec) {
        bars[bars.length - 1] = [sec, liveCandle];
      } else if (sec > last[0]) {
        bars.push([sec, liveCandle]);
      }
      syncOverlays(bars, { ema9: showEma9, ema21: showEma21, sma50: showSma50, boll: showBoll });
    }

    lastBarTimeRef.current = sec;
    setLatestBar({
      o: liveCandle.o,
      h: liveCandle.h,
      l: liveCandle.l,
      c: liveCandle.c,
      v: liveCandle.v,
    });
  }, [liveCandle, showEma9, showEma21, showSma50, showBoll]);

  const active = hover ?? latestBar;
  const isUp = active ? active.c >= active.o : true;

  return (
    <div className="relative flex w-full flex-col">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        {active ? (
          <div className="sp-mono flex flex-wrap gap-x-4 gap-y-1 text-[11px] tabular-nums text-[var(--text-muted)]">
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
        ) : (
          <span />
        )}

        <div className="sp-mono flex flex-wrap items-center gap-1 text-[10px]">
          <button
            type="button"
            onClick={() => setShowEma9((v) => !v)}
            className={`rounded-[8px] border px-2 py-0.5 transition-colors ${
              showEma9
                ? "border-[#6EE7B7]/40 bg-[#6EE7B7]/15 text-[#6EE7B7]"
                : "border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            EMA 9
          </button>
          <button
            type="button"
            onClick={() => setShowEma21((v) => !v)}
            className={`rounded-[8px] border px-2 py-0.5 transition-colors ${
              showEma21
                ? "border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]"
                : "border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            EMA 21
          </button>
          <button
            type="button"
            onClick={() => setShowSma50((v) => !v)}
            className={`rounded-[8px] border px-2 py-0.5 transition-colors ${
              showSma50
                ? "border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#38BDF8]"
                : "border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            SMA 50
          </button>
          <button
            type="button"
            onClick={() => setShowBoll((v) => !v)}
            className={`rounded-[8px] border px-2 py-0.5 transition-colors ${
              showBoll
                ? "border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                : "border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            BOLL
          </button>
        </div>
      </div>

      <div ref={containerRef} className="w-full overflow-hidden rounded-[12px]" style={{ height }} />
    </div>
  );
}
