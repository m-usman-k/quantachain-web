import { config } from "./config";

export interface BackendErrorDetail {
  code: string;
  message: string;
  details?: unknown;
  request_id?: string;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  requestId?: string;
  isOffline: boolean;

  constructor(
    message: string,
    options: { status?: number; code?: string; details?: unknown; requestId?: string; isOffline?: boolean } = {}
  ) {
    super(message);
    this.name = "ApiError";
    this.status = options.status ?? 0;
    this.code = options.code ?? "UNKNOWN_ERROR";
    this.details = options.details;
    this.requestId = options.requestId;
    this.isOffline = options.isOffline ?? false;
  }
}

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  has_more?: boolean;
}

const ACCESS_KEY = "qc_access_token";
const REFRESH_KEY = "qc_refresh_token";

export function getStoredTokens(): { accessToken: string | null; refreshToken: string | null } {
  if (typeof window === "undefined") return { accessToken: null, refreshToken: null };
  return {
    accessToken: localStorage.getItem(ACCESS_KEY),
    refreshToken: localStorage.getItem(REFRESH_KEY),
  };
}

export function setStoredTokens(accessToken: string | null, refreshToken: string | null): void {
  if (typeof window === "undefined") return;
  if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken);
  else localStorage.removeItem(ACCESS_KEY);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  else localStorage.removeItem(REFRESH_KEY);
}

let refreshPromise: Promise<string | null> | null = null;

async function tryRefreshToken(): Promise<string | null> {
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) return null;
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${config.apiBaseUrl}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) {
        setStoredTokens(null, null);
        return null;
      }
      const data = (await res.json()) as { access_token: string; refresh_token: string };
      setStoredTokens(data.access_token, data.refresh_token);
      return data.access_token;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuth?: boolean;
  _retried?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, skipAuth = false, _retried = false, headers: customHeaders, ...rest } = options;
  const url = path.startsWith("http") ? path : `${config.apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;

  const headers = new Headers(customHeaders);
  if (body !== undefined && !(body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!skipAuth) {
    const { accessToken } = getStoredTokens();
    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    });
  } catch (err) {
    throw new ApiError(
      err instanceof Error ? `Backend unreachable: ${err.message}` : "Backend unreachable",
      { status: 0, code: "NETWORK_OFFLINE", isOffline: true }
    );
  }

  if (response.status === 401 && !skipAuth && !_retried) {
    const newToken = await tryRefreshToken();
    if (newToken) {
      return apiRequest<T>(path, { ...options, _retried: true });
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("qc:session-expired"));
    }
  }

  if (!response.ok) {
    let parsed: { error?: BackendErrorDetail; detail?: unknown } | null = null;
    try {
      parsed = await response.json();
    } catch {
      // ignore non-JSON error body
    }
    if (parsed?.error) {
      throw new ApiError(parsed.error.message || `Request failed (${response.status})`, {
        status: response.status,
        code: parsed.error.code || `HTTP_${response.status}`,
        details: parsed.error.details,
        requestId: parsed.error.request_id,
      });
    }
    throw new ApiError(
      typeof parsed?.detail === "string" ? parsed.detail : `Request failed with status ${response.status}`,
      { status: response.status, code: `HTTP_${response.status}`, details: parsed?.detail }
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return (await response.json()) as T;
  }
  return (await response.text()) as unknown as T;
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) => apiRequest<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: "POST", body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: "PUT", body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: "PATCH", body }),
  delete: <T>(path: string, options?: RequestOptions) => apiRequest<T>(path, { ...options, method: "DELETE" }),
};
