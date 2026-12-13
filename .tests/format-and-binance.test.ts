import { describe, expect, it } from "vitest";
import {
  cleanSourceName,
  formatAgeSeconds,
  formatCompact,
  formatCurrency,
  formatNumber,
  formatPercent,
  formatUsdCompact,
  formatUtcDate,
  isMarketStale,
  isQuoteStale,
  isValidEthAddress,
  isValidEthTxHash,
  shortenHash,
} from "../src/lib/format";
import {
  BINANCE_NAMES,
  CANONICAL_SYMBOL_RANK,
  DEFAULT_BINANCE_SYMBOLS,
  baseSymbolFromPair,
  toBinancePair,
} from "../src/lib/binance";

describe("Formatting and Binance helpers", () => {
  it("formats currency across null, NaN, standard, and sub-dollar values", () => {
    expect(formatCurrency(null)).toBe("-");
    expect(formatCurrency(Number.NaN)).toBe("-");
    expect(formatCurrency(1234.5)).toBe("$1,234.50");
    expect(formatCurrency(0.004521)).toBe("$0.004521");
    expect(formatCurrency(0)).toBe("$0.00");
  });

  it("formats numbers and compact USD amounts", () => {
    expect(formatNumber(null)).toBe("-");
    expect(formatNumber(12345.678, 2)).toBe("12,345.68");
    expect(formatCompact(null)).toBe("-");
    expect(formatCompact(2_500_000)).toBe("2.5M");
    expect(formatUsdCompact(null)).toBe("-");
    expect(formatUsdCompact(1_200_000)).toBe("$1.2M");
  });

  it("cleans and truncates source names", () => {
    expect(cleanSourceName(null)).toBe("News");
    expect(cleanSourceName("CoinDesk: Breaking News")).toBe("CoinDesk");
    expect(cleanSourceName("VeryLongPublicationSourceNameHere")).toHaveLength(23);
  });

  it("formats percentages with sign", () => {
    expect(formatPercent(null)).toBe("-");
    expect(formatPercent(3.456)).toBe("+3.46%");
    expect(formatPercent(-2.1)).toBe("-2.10%");
    expect(formatPercent(0)).toBe("0.00%");
  });

  it("formats UTC dates and handles invalid inputs", () => {
    expect(formatUtcDate(null)).toBe("-");
    expect(formatUtcDate("invalid-date")).toBe("-");
    expect(formatUtcDate("2026-05-01T12:30:00Z")).toContain("UTC");
  });

  it("computes age seconds and staleness thresholds", () => {
    const now = Date.parse("2026-06-01T12:00:30Z");
    expect(formatAgeSeconds(null, now)).toBeNull();
    expect(formatAgeSeconds("2026-06-01T12:00:20Z", now)).toBe(10);
    expect(isMarketStale(null, now)).toBe(true);
    expect(isQuoteStale(null, now)).toBe(true);
    expect(isQuoteStale("2026-06-01T12:00:29Z", now)).toBe(false);
    expect(isQuoteStale("2026-06-01T11:00:00Z", now)).toBe(true);
  });

  it.each([
    ["0x742d35Cc6634C0532925a3b844Bc454e4438f44e", true],
    ["0x742d35cc6634c0532925a3b844bc454e4438f44e", true],
    ["0x1234", false],
    ["742d35Cc6634C0532925a3b844Bc454e4438f44e", false],
  ])("validates Ethereum address %s as %s", (addr, expected) => {
    expect(isValidEthAddress(addr)).toBe(expected);
  });

  it.each([
    [`0x${"a".repeat(64)}`, true],
    [`0x${"a".repeat(63)}`, false],
    ["not-a-tx", false],
  ])("validates Ethereum tx hash %s as %s", (hash, expected) => {
    expect(isValidEthTxHash(hash)).toBe(expected);
  });

  it("shortens long hashes and preserves short values", () => {
    expect(shortenHash(null)).toBe("-");
    expect(shortenHash("0x1234")).toBe("0x1234");
    expect(shortenHash(`0x${"a".repeat(64)}`)).toBe("0xaaaa…aaaa");
  });

  it.each([
    ["BTCUSDT", "BTC"],
    ["ethusdt", "ETH"],
    ["SOLUSD", "SOL"],
    ["USDT", "USDT"],
    ["AVAX", "AVAX"],
  ])("extracts base symbol from %s -> %s", (pair, expected) => {
    expect(baseSymbolFromPair(pair)).toBe(expected);
  });

  it.each([
    ["BTC", "BTCUSDT"],
    ["ethusdt", "ETHUSDT"],
    ["sol", "SOLUSDT"],
  ])("converts %s to Binance pair %s", (sym, expectedPair) => {
    expect(toBinancePair(sym)).toBe(expectedPair);
  });

  it("maintains consistent default symbol metadata", () => {
    expect(DEFAULT_BINANCE_SYMBOLS.length).toBeGreaterThanOrEqual(12);
    for (const sym of DEFAULT_BINANCE_SYMBOLS) {
      expect(CANONICAL_SYMBOL_RANK[sym]).toBeGreaterThan(0);
      expect(BINANCE_NAMES[sym]).toBeTruthy();
    }
  });
});
