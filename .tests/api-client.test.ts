import { describe, expect, it, vi, afterEach } from "vitest";
import { ApiError, apiClient, getStoredTokens, setStoredTokens } from "../src/lib/api-client";

describe("apiClient", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setStoredTokens(null, null);
  });

  it("parses backend uniform error envelope", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          error: {
            code: "FORBIDDEN",
            message: "Admin privileges required",
            details: null,
            request_id: "req-123",
          },
        }),
      })
    );

    await expect(apiClient.get("/admin/overview", { skipAuth: true })).rejects.toMatchObject({
      name: "ApiError",
      status: 403,
      code: "FORBIDDEN",
      message: "Admin privileges required",
      requestId: "req-123",
      isOffline: false,
    });
  });

  it("marks network failures as offline ApiError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    try {
      await apiClient.get("/health", { skipAuth: true });
      expect.unreachable("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).isOffline).toBe(true);
      expect((err as ApiError).code).toBe("NETWORK_OFFLINE");
    }
  });

  it("stores and clears access and refresh tokens in localStorage", () => {
    setStoredTokens("acc-1", "ref-1");
    expect(getStoredTokens()).toEqual({ accessToken: "acc-1", refreshToken: "ref-1" });
    setStoredTokens(null, null);
    expect(getStoredTokens()).toEqual({ accessToken: null, refreshToken: null });
  });

  it("injects Authorization bearer header when token is stored", async () => {
    setStoredTokens("jwt-abc", "ref-abc");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await apiClient.get<{ ok: boolean }>("/auth/me");
    expect(res.ok).toBe(true);
    const reqInit = fetchMock.mock.calls[0][1] as RequestInit;
    const headers = reqInit.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer jwt-abc");
  });

  it("omits Authorization header when skipAuth is true", async () => {
    setStoredTokens("jwt-abc", "ref-abc");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ status: "ok" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await apiClient.get("/health", { skipAuth: true });
    const reqInit = fetchMock.mock.calls[0][1] as RequestInit;
    const headers = reqInit.headers as Headers;
    expect(headers.get("Authorization")).toBeNull();
  });

  it("constructs ApiError with default properties", () => {
    const err = new ApiError("Something failed");
    expect(err.name).toBe("ApiError");
    expect(err.status).toBe(0);
    expect(err.code).toBe("UNKNOWN_ERROR");
    expect(err.isOffline).toBe(false);
  });
});
