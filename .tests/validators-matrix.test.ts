import { describe, expect, it } from "vitest";
import {
  INTERVAL_MS,
  detectCandleGaps,
  isForecastExpired,
  validatePaperOrder,
} from "../src/lib/validators";

describe("Validators matrix", () => {
  it.each([
    ["1m", 60_000],
    ["5m", 300_000],
    ["15m", 900_000],
    ["1h", 3_600_000],
    ["4h", 14_400_000],
    ["1d", 86_400_000],
  ])("maps interval %s to %i ms", (interval, expectedMs) => {
    expect(INTERVAL_MS[interval]).toBe(expectedMs);
  });

  it("detects zero gaps on contiguous 1h candles", () => {
    const base = Date.parse("2026-01-01T00:00:00Z");
    const candles = [0, 1, 2, 3].map((i) => ({ t: new Date(base + i * 3_600_000).toISOString() }));
    expect(detectCandleGaps(candles, "1h")).toBe(0);
  });

  it("detects multiple gaps on sparse 15m candles", () => {
    const base = Date.parse("2026-01-01T00:00:00Z");
    const candles = [
      { t: new Date(base).toISOString() },
      { t: new Date(base + 3_600_000).toISOString() },
      { t: new Date(base + 7_200_000).toISOString() },
    ];
    expect(detectCandleGaps(candles, "15m")).toBe(2);
  });

  it("returns zero gaps for <2 candles or unknown interval", () => {
    expect(detectCandleGaps([], "1h")).toBe(0);
    expect(detectCandleGaps([{ t: "2026-01-01T00:00:00Z" }], "1h")).toBe(0);
    expect(detectCandleGaps([{ t: "2026-01-01T00:00:00Z" }, { t: "2026-01-02T00:00:00Z" }], "2w")).toBe(0);
  });

  it("evaluates forecast expiry across null, invalid, past, and future timestamps", () => {
    const now = Date.parse("2026-06-01T12:00:00Z");
    expect(isForecastExpired(null, now)).toBe(false);
    expect(isForecastExpired(undefined, now)).toBe(false);
    expect(isForecastExpired("not-a-date", now)).toBe(false);
    expect(isForecastExpired("2026-06-01T11:59:59Z", now)).toBe(true);
    expect(isForecastExpired("2026-06-01T12:00:01Z", now)).toBe(false);
    expect(isForecastExpired("2026-06-01T12:00:00Z", now)).toBe(false);
  });

  it.each([0, -0.5, Number.NaN, Number.POSITIVE_INFINITY])("rejects invalid order quantity %s", (qty) => {
    const res = validatePaperOrder({
      side: "buy",
      type: "market",
      quantity: qty,
      availableCash: 10_000,
      availablePositionQty: 5,
      referencePrice: 50_000,
    });
    expect(res.valid).toBe(false);
  });

  it("rejects quantity with more than 8 decimal places", () => {
    const res = validatePaperOrder({
      side: "buy",
      type: "market",
      quantity: 0.123456789,
      availableCash: 100_000,
      availablePositionQty: 0,
      referencePrice: 100,
    });
    expect(res.valid).toBe(false);
  });

  it("accepts quantity with exact 8 decimal places", () => {
    const res = validatePaperOrder({
      side: "buy",
      type: "market",
      quantity: 0.12345678,
      availableCash: 100_000,
      availablePositionQty: 0,
      referencePrice: 100,
    });
    expect(res.valid).toBe(true);
  });

  it("requires positive limitPrice for limit orders", () => {
    expect(
      validatePaperOrder({
        side: "buy",
        type: "limit",
        quantity: 1,
        limitPrice: 0,
        availableCash: 100_000,
        availablePositionQty: 0,
      }).valid
    ).toBe(false);

    expect(
      validatePaperOrder({
        side: "buy",
        type: "limit",
        quantity: 1,
        limitPrice: 50_000,
        availableCash: 100_000,
        availablePositionQty: 0,
      }).valid
    ).toBe(true);
  });

  it("requires positive stopPrice for stop_loss orders", () => {
    expect(
      validatePaperOrder({
        side: "sell",
        type: "stop_loss",
        quantity: 1,
        stopPrice: -10,
        availableCash: 0,
        availablePositionQty: 2,
      }).valid
    ).toBe(false);

    expect(
      validatePaperOrder({
        side: "sell",
        type: "stop_loss",
        quantity: 1,
        stopPrice: 48_000,
        availableCash: 0,
        availablePositionQty: 2,
      }).valid
    ).toBe(true);
  });

  it("enforces position balance on sell orders", () => {
    expect(
      validatePaperOrder({
        side: "sell",
        type: "market",
        quantity: 2.5,
        availableCash: 0,
        availablePositionQty: 2.0,
      }).valid
    ).toBe(false);

    expect(
      validatePaperOrder({
        side: "sell",
        type: "market",
        quantity: 2.0,
        availableCash: 0,
        availablePositionQty: 2.0,
      }).valid
    ).toBe(true);
  });
});
