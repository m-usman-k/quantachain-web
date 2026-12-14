import { config } from "./config";

export function formatCurrency(value: number | null | undefined, currency = "USD", decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: Math.abs(value) < 1 && value !== 0 ? 6 : decimals,
  }).format(value);
}

export function formatNumber(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatUsdCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return `$${formatCompact(value)}`;
}

export function cleanSourceName(name: string | null | undefined): string {
  if (!name) return "News";
  const short = name.split(/[:|\u2013\u2014-]/)[0]?.trim() || name.trim();
  return short.length > 24 ? `${short.slice(0, 22).trim()}…` : short;
}

export function formatPercent(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(decimals)}%`;
}

export function formatUtcDate(iso: string | Date | null | undefined, timeZone = "UTC"): string {
  if (!iso) return "-";
  const date = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return "-";
  try {
    return (
      new Intl.DateTimeFormat("en-GB", {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
        timeZone,
      }).format(date) + (timeZone === "UTC" ? " UTC" : "")
    );
  } catch {
    return date.toISOString();
  }
}

export function formatAgeSeconds(iso: string | Date | null | undefined, nowMs = Date.now()): number | null {
  if (!iso) return null;
  const date = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return null;
  return Math.max(0, (nowMs - date.getTime()) / 1000);
}

export function isMarketStale(iso: string | Date | null | undefined, nowMs = Date.now()): boolean {
  const age = formatAgeSeconds(iso, nowMs);
  if (age === null) return true;
  return age > config.staleMarketSeconds;
}

export function isQuoteStale(iso: string | Date | null | undefined, nowMs = Date.now()): boolean {
  const age = formatAgeSeconds(iso, nowMs);
  if (age === null) return true;
  return age > config.staleQuoteSeconds;
}

export function isValidEthAddress(value: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(value.trim());
}

export function isValidEthTxHash(value: string): boolean {
  return /^0x[a-fA-F0-9]{64}$/.test(value.trim());
}

export function shortenHash(value: string | null | undefined, head = 6, tail = 4): string {
  if (!value) return "-";
  if (value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}
