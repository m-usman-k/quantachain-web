import { describe, expect, it, vi, afterEach } from "vitest";
import { config } from "../src/lib/config";
import { validatePaperOrder, detectCandleGaps, isForecastExpired } from "../src/lib/validators";
import { marketApi } from "../src/modules/market/api";
import { tradingApi } from "../src/modules/trading/api";
import { walletsApi } from "../src/modules/wallets/api";
import { adminApi } from "../src/modules/admin/api";

function mockJsonOk(payload: unknown) {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => payload,
  });
}

describe("Frontend modules API, config, and validator boundaries", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exposes valid config staleness thresholds and URLs", () => {
    expect(config.staleMarketSeconds).toBeGreaterThan(0);
    expect(config.staleQuoteSeconds).toBeGreaterThan(0);
    expect(config.apiBaseUrl).toContain("/api/v1");
  });

  it.each(["1m", "5m", "15m", "1h", "4h", "1d"] as const)(
    "detects zero gaps on contiguous %s candles",
    (interval) => {
      const step: Record<string, number> = {
        "1m": 60_000,
        "5m": 300_000,
        "15m": 900_000,
        "1h": 3_600_000,
        "4h": 14_400_000,
        "1d": 86_400_000,
      };
      const base = Date.parse("2026-01-01T00:00:00Z");
      const candles = [0, 1, 2].map((i) => ({ t: new Date(base + i * step[interval]).toISOString() }));
      expect(detectCandleGaps(candles, interval)).toBe(0);
    }
  );

  it("validates exact buy boundary equal to available cash", () => {
    expect(
      validatePaperOrder({
        side: "buy",
        type: "market",
        quantity: 2,
        availableCash: 1000,
        availablePositionQty: 0,
        referencePrice: 500,
      }).valid
    ).toBe(true);
  });

  it("rejects buy slightly exceeding available cash", () => {
    expect(
      validatePaperOrder({
        side: "buy",
        type: "market",
        quantity: 2.01,
        availableCash: 1000,
        availablePositionQty: 0,
        referencePrice: 500,
      }).valid
    ).toBe(false);
  });

  it("treats exact timestamp equality as non-expired forecast", () => {
    const now = Date.parse("2026-08-01T00:00:00Z");
    expect(isForecastExpired("2026-08-01T00:00:00Z", now)).toBe(false);
  });

  it("marketApi.overview calls /market/overview", async () => {
    const fetchMock = mockJsonOk({ assets: [] });
    vi.stubGlobal("fetch", fetchMock);
    await marketApi.overview();
    expect(String(fetchMock.mock.calls[0][0])).toContain("/market/overview");
  });

  it("marketApi.assets passes tab parameter", async () => {
    const fetchMock = mockJsonOk({ items: [], total: 0 });
    vi.stubGlobal("fetch", fetchMock);
    await marketApi.assets("gainers");
    expect(String(fetchMock.mock.calls[0][0])).toContain("tab=gainers");
  });

  it("tradingApi.portfolio calls /trading/portfolio", async () => {
    const fetchMock = mockJsonOk({ cash_balance: 100000 });
    vi.stubGlobal("fetch", fetchMock);
    await tradingApi.portfolio("paper");
    expect(String(fetchMock.mock.calls[0][0])).toContain("/trading/portfolio");
  });

  it("tradingApi.createOrder sends POST to /trading/orders", async () => {
    const fetchMock = mockJsonOk({ id: "ord-1", status: "filled" });
    vi.stubGlobal("fetch", fetchMock);
    await tradingApi.createOrder({
      symbol: "BTCUSDT",
      side: "buy",
      type: "market",
      quantity: 0.1,
      mode: "paper",
      client_order_id: "cid-1",
    });
    expect(String(fetchMock.mock.calls[0][0])).toContain("/trading/orders");
    expect((fetchMock.mock.calls[0][1] as RequestInit).method).toBe("POST");
  });

  it("tradingApi.mode calls /trading/mode", async () => {
    const fetchMock = mockJsonOk({ paper: true });
    vi.stubGlobal("fetch", fetchMock);
    await tradingApi.mode();
    expect(String(fetchMock.mock.calls[0][0])).toContain("/trading/mode");
  });

  it("tradingApi.orders calls /trading/orders", async () => {
    const fetchMock = mockJsonOk({ items: [] });
    vi.stubGlobal("fetch", fetchMock);
    await tradingApi.orders(10, 0, "paper");
    expect(String(fetchMock.mock.calls[0][0])).toContain("/trading/orders?mode=paper");
  });

  it("tradingApi.fills calls /trading/fills", async () => {
    const fetchMock = mockJsonOk({ items: [] });
    vi.stubGlobal("fetch", fetchMock);
    await tradingApi.fills(10, 0, "paper");
    expect(String(fetchMock.mock.calls[0][0])).toContain("/trading/fills?mode=paper");
  });

  it("tradingApi.resetPaper sends POST to /trading/paper/reset", async () => {
    const fetchMock = mockJsonOk({ canceled_orders: 0 });
    vi.stubGlobal("fetch", fetchMock);
    await tradingApi.resetPaper();
    expect(String(fetchMock.mock.calls[0][0])).toContain("/trading/paper/reset");
    expect((fetchMock.mock.calls[0][1] as RequestInit).method).toBe("POST");
  });

  it("tradingApi.cancelOrder sends DELETE to /trading/orders/:id", async () => {
    const fetchMock = mockJsonOk({ id: "ord-1", status: "cancelled" });
    vi.stubGlobal("fetch", fetchMock);
    await tradingApi.cancelOrder("ord-1");
    expect(String(fetchMock.mock.calls[0][0])).toContain("/trading/orders/ord-1");
    expect((fetchMock.mock.calls[0][1] as RequestInit).method).toBe("DELETE");
  });

  it("walletsApi.networks calls /wallets/networks", async () => {
    const fetchMock = mockJsonOk([]);
    vi.stubGlobal("fetch", fetchMock);
    await walletsApi.networks();
    expect(String(fetchMock.mock.calls[0][0])).toContain("/wallets/networks");
  });

  it("walletsApi.summary calls /wallets/summary", async () => {
    const fetchMock = mockJsonOk({ accounts: [] });
    vi.stubGlobal("fetch", fetchMock);
    await walletsApi.summary();
    expect(String(fetchMock.mock.calls[0][0])).toContain("/wallets/summary");
  });

  it("adminApi.testsCatalog calls /admin/tests/catalog", async () => {
    const fetchMock = mockJsonOk({ total_tests: 370, modules: [], feature_mapping: [] });
    vi.stubGlobal("fetch", fetchMock);
    await adminApi.testsCatalog();
    expect(String(fetchMock.mock.calls[0][0])).toContain("/admin/tests/catalog");
  });

  it("adminApi.testRuns calls /admin/tests/runs", async () => {
    const fetchMock = mockJsonOk([]);
    vi.stubGlobal("fetch", fetchMock);
    await adminApi.testRuns(10);
    expect(String(fetchMock.mock.calls[0][0])).toContain("/admin/tests/runs");
  });
});
