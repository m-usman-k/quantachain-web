export const INTERVAL_MS: Record<string, number> = {
  "1m": 60_000,
  "5m": 300_000,
  "15m": 900_000,
  "1h": 3_600_000,
  "4h": 14_400_000,
  "1d": 86_400_000,
};

export function detectCandleGaps(candles: Array<{ t: string }>, interval: string): number {
  const stepMs = INTERVAL_MS[interval];
  if (!stepMs || candles.length < 2) return 0;

  let gaps = 0;
  for (let i = 1; i < candles.length; i++) {
    const prev = Date.parse(candles[i - 1].t);
    const curr = Date.parse(candles[i].t);
    if (!Number.isNaN(prev) && !Number.isNaN(curr) && curr - prev > stepMs * 1.5) {
      gaps += 1;
    }
  }
  return gaps;
}

export function isForecastExpired(targetTimeIso: string | null | undefined, nowMs = Date.now()): boolean {
  if (!targetTimeIso) return false;
  const ts = Date.parse(targetTimeIso);
  if (Number.isNaN(ts)) return false;
  return ts < nowMs;
}

export interface PaperOrderValidationInput {
  side: "buy" | "sell";
  type: "market" | "limit" | "stop_loss";
  quantity: number;
  limitPrice?: number;
  stopPrice?: number;
  availableCash: number;
  availablePositionQty: number;
  referencePrice?: number | null;
}

export function validatePaperOrder(input: PaperOrderValidationInput): { valid: boolean; error: string | null } {
  const { side, type, quantity, limitPrice, stopPrice, availableCash, availablePositionQty, referencePrice } = input;

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { valid: false, error: "Quantity must be greater than zero." };
  }

  const decimals = quantity.toString().split(".")[1];
  if (decimals && decimals.length > 8) {
    return { valid: false, error: "Quantity precision cannot exceed 8 decimal places." };
  }

  if (type === "limit" && (!limitPrice || !Number.isFinite(limitPrice) || limitPrice <= 0)) {
    return { valid: false, error: "Limit price must be greater than zero for limit orders." };
  }

  if (type === "stop_loss" && (!stopPrice || !Number.isFinite(stopPrice) || stopPrice <= 0)) {
    return { valid: false, error: "Stop trigger price must be greater than zero for stop-loss orders." };
  }

  if (side === "sell" && quantity > availablePositionQty) {
    return {
      valid: false,
      error: `Insufficient virtual position: ${availablePositionQty} available to sell.`,
    };
  }

  if (side === "buy") {
    const estPrice = type === "limit" && limitPrice ? limitPrice : referencePrice;
    if (estPrice && estPrice > 0 && quantity * estPrice > availableCash) {
      return {
        valid: false,
        error: `Insufficient virtual cash balance (${availableCash.toFixed(2)} USD available).`,
      };
    }
  }

  return { valid: true, error: null };
}
