import { apiClient, Page } from "@/lib/api-client";
import type { WithdrawalOut } from "@/modules/wallets/api";

export interface HotWalletOut {
  chain: string;
  chain_name: string;
  asset: string;
  address: string;
  balance: number;
  min_balance: number;
  low: boolean;
}

export interface AdminOverviewOut {
  sources_connected: number;
  sources_total: number;
  events_per_minute: number;
  uptime_pct_24h: number | null;
  registered_users: number;
  users_growth_30d_pct: number | null;
  active_users_24h: number;
  open_alerts_24h: number;
  generated_at: string;
}

export interface SystemMetricsOut {
  host: string;
  pid: number;
  cpu_percent: number;
  cpu_count: number;
  load_avg: number[] | null;
  memory: Record<string, unknown>;
  disk: Record<string, unknown>;
  process: Record<string, unknown>;
  event_loop_lag_ms: number | null;
  python: string;
  platform: string;
  sampled_at: string;
}

export interface ProviderOut {
  name: string;
  calls: number;
  errors: number;
  error_rate: number;
  avg_latency_ms: number | null;
  last_latency_ms: number | null;
  last_call_at: string | null;
  last_error: string | null;
  last_error_at: string | null;
  rate_limit_remaining: number | null;
  rate_limit_reset_at: string | null;
}

export interface JobOut {
  name: string;
  module: string | null;
  description: string | null;
  interval_seconds: number | null;
  enabled: boolean;
  paused: boolean;
  running: boolean;
  last_run_at: string | null;
  last_success_at: string | null;
  last_error: string | null;
  run_count: number;
  error_count: number;
}

export interface ModelControlOut {
  name: string;
  module: string;
  description: string;
  paused: boolean;
  paused_by: string | null;
  paused_at: string | null;
  pause_reason: string | null;
  override: Record<string, unknown> | null;
  override_active: boolean;
  override_by: string | null;
  override_expires_at: string | null;
  last_run_at: string | null;
  last_run_status: string | null;
  runs: number;
}

export interface UserAdminOut {
  id: string;
  email: string;
  full_name: string | null;
  role: "user" | "admin";
  is_active: boolean;
  is_verified: boolean;
  kyc_status?: "not_submitted" | "pending" | "approved" | "rejected";
  kyc_verified_at?: string | null;
  mfa_enabled: boolean;
  oauth_providers: string[];
  api_keys: number;
  login_count: number;
  last_login_at: string | null;
  created_at: string;
  locked_until: string | null;
}

export interface AuditLogAdminOut {
  id: string;
  seq: number;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  resource: string;
  resource_id: string | null;
  outcome: string;
  metadata: Record<string, unknown>;
  ip: string | null;
  created_at: string;
  prev_hash: string;
  hash: string;
}

export interface AlertTestOut {
  email_sent: boolean;
  admins_notified: number;
}

export interface MetricPoint {
  ts: string;
  cpu_percent: number | null;
  memory_percent: number | null;
  event_loop_lag_ms: number | null;
  latency_p95_ms: number | null;
}

export interface LogRecordOut {
  timestamp: string;
  level: string;
  logger: string;
  event: string;
  request_id?: string | null;
  source?: string | null;
  job?: string | null;
}

export interface KycSubmissionAdminOut {
  id: string;
  user_id: string;
  user_email: string;
  status: "not_submitted" | "pending" | "approved" | "rejected";
  legal_full_name: string;
  date_of_birth: string;
  nationality: string;
  country_of_residence: string;
  address_line: string;
  city: string;
  postal_code: string;
  id_type: string;
  id_number: string;
  id_front_data?: string | null;
  id_back_data?: string | null;
  selfie_data?: string | null;
  source_of_funds: string;
  submitted_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  reviewer_email: string | null;
  review_notes: string | null;
  rejection_reason: string | null;
}

export interface DatasetCollectionInfo {
  name: string;
  count: number;
  is_timeseries: boolean;
  sample_fields: string[];
}

export interface DatasetPageOut {
  collection: string;
  items: Record<string, unknown>[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
  fields: string[];
}

export interface LiveFeedItem {
  id: string;
  platform: string;
  source_name: string;
  title: string;
  summary: string | null;
  url: string | null;
  author: string | null;
  symbols: string[];
  sentiment_label: string | null;
  sentiment_score: number | null;
  published_at: string;
  community: string | null;
  score: number | null;
  comments: number | null;
}

export interface LiveFeedResponse {
  items: LiveFeedItem[];
  platform_counts_24h: Record<string, number>;
  sources: Record<string, unknown>[];
  generated_at: string;
}

export interface AdminSearchHit {
  id: string;
  category: string;
  collection: string | null;
  title: string;
  subtitle: string | null;
  badge: string | null;
  matched_field: string | null;
  snippet: string | null;
  href: string;
  timestamp: string | null;
  raw: Record<string, unknown>;
}

export interface AdminSearchGroup {
  key: string;
  label: string;
  count: number;
  href: string;
  items: AdminSearchHit[];
}

export interface AdminGlobalSearchOut {
  query: string;
  total_matches: number;
  took_ms: number;
  groups: AdminSearchGroup[];
}

export interface EnvVarOut {
  key: string;
  category: string;
  value: string;
  is_secret: boolean;
  is_set: boolean;
  source: "env" | "default";
}

export interface AdminEnvOut {
  environment: string;
  total: number;
  overridden_count: number;
  secrets_configured: number;
  secrets_total: number;
  categories: string[];
  items: EnvVarOut[];
}

export interface TestCaseOut {
  nodeid: string;
  module: string;
  name: string;
  tool?: string;
  status: "passed" | "failed" | "skipped" | "error";
  duration_ms: number;
  error: string | null;
  output?: string | null;
  screenshot_b64?: string | null;
  screenshot_mime?: string | null;
}

export interface TestSourceOut {
  nodeid: string;
  tool: string;
  file_path: string;
  language: string;
  start_line: number;
  end_line: number;
  code: string;
}

export interface TestRunSummary {
  id: string;
  scope: "full" | "module" | "test";
  target: string | null;
  status: "queued" | "running" | "passed" | "failed" | "error";
  triggered_by: string;
  triggered_at: string;
  started_at: string | null;
  finished_at: string | null;
  duration_ms: number | null;
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  errors: number;
}

export interface TestRunDetail extends TestRunSummary {
  cases: TestCaseOut[];
  raw_output: string;
  error_message: string | null;
}

export interface TestCatalogOut {
  total_tests: number;
  tools?: { tool: string; count: number }[];
  modules: { module: string; tool?: string; count: number; tests: string[] }[];
  feature_mapping: { feature: string; modules: string[]; covered: boolean; test_count: number }[];
}

export const adminApi = {
  overview: () => apiClient.get<AdminOverviewOut>("/admin/overview"),
  health: () => apiClient.get<Record<string, unknown>>("/admin/health"),
  systemMetrics: () => apiClient.get<SystemMetricsOut>("/admin/system/metrics"),
  metricsHistory: (range = "24h", interval = "5m") =>
    apiClient.get<MetricPoint[]>(`/admin/system/metrics/history?range=${range}&interval=${interval}`),
  providers: () => apiClient.get<ProviderOut[]>("/admin/providers"),
  jobs: () => apiClient.get<JobOut[]>("/admin/jobs"),
  pauseJob: (name: string) => apiClient.post<JobOut>(`/admin/jobs/${encodeURIComponent(name)}/pause`),
  resumeJob: (name: string) => apiClient.post<JobOut>(`/admin/jobs/${encodeURIComponent(name)}/resume`),
  runJob: (name: string) => apiClient.post<JobOut>(`/admin/jobs/${encodeURIComponent(name)}/run`),
  models: () => apiClient.get<ModelControlOut[]>("/admin/models"),
  pauseModel: (name: string, reason = "Admin pause") =>
    apiClient.post<ModelControlOut>(`/admin/models/${encodeURIComponent(name)}/pause`, { reason }),
  resumeModel: (name: string) => apiClient.post<ModelControlOut>(`/admin/models/${encodeURIComponent(name)}/resume`),
  overrideModel: (name: string, override: Record<string, unknown>, expiresInMinutes: number | null = null) =>
    apiClient.put<ModelControlOut>(`/admin/models/${encodeURIComponent(name)}/override`, {
      override,
      expires_in_minutes: expiresInMinutes,
    }),
  clearOverride: (name: string) =>
    apiClient.delete<ModelControlOut>(`/admin/models/${encodeURIComponent(name)}/override`),
  users: (limit = 25, offset = 0) =>
    apiClient.get<Page<UserAdminOut>>(`/admin/users?limit=${limit}&offset=${offset}`),
  updateUser: (userId: string, payload: { role?: "user" | "admin"; is_active?: boolean }) =>
    apiClient.patch<UserAdminOut>(`/admin/users/${encodeURIComponent(userId)}`, payload),
  revokeUserSessions: (userId: string) =>
    apiClient.post<Record<string, number>>(`/admin/users/${encodeURIComponent(userId)}/revoke-sessions`),
  resetUserMfa: (userId: string) =>
    apiClient.post<UserAdminOut>(`/admin/users/${encodeURIComponent(userId)}/reset-mfa`),
  deleteUser: (userId: string) =>
    apiClient.delete<void>(`/admin/users/${encodeURIComponent(userId)}`),
  auditLogs: (limit = 50, offset = 0) =>
    apiClient.get<Page<AuditLogAdminOut>>(`/admin/audit-logs?limit=${limit}&offset=${offset}`),
  verifyAudit: () => apiClient.get<{ valid: boolean; checked: number; message?: string }>("/admin/audit-logs/verify"),
  exportAudit: (format: "csv" | "json") => apiClient.get<string>(`/admin/audit-logs/export?format=${format}`),
  recentLogs: (limit = 50) => apiClient.get<LogRecordOut[]>(`/admin/logs/recent?limit=${limit}`),
  testAlert: () => apiClient.post<AlertTestOut>("/admin/alerts/test"),
  listKyc: (params: { status?: string; q?: string; limit?: number; offset?: number } = {}) => {
    const sp = new URLSearchParams();
    if (params.status && params.status !== "all") sp.set("status", params.status);
    if (params.q) sp.set("q", params.q);
    sp.set("limit", String(params.limit ?? 25));
    sp.set("offset", String(params.offset ?? 0));
    return apiClient.get<Page<KycSubmissionAdminOut>>(`/admin/kyc?${sp.toString()}`);
  },
  getKyc: (id: string) => apiClient.get<KycSubmissionAdminOut>(`/admin/kyc/${encodeURIComponent(id)}`),
  reviewKyc: (
    id: string,
    payload: { decision: "approved" | "rejected"; review_notes?: string; rejection_reason?: string }
  ) => apiClient.post<KycSubmissionAdminOut>(`/admin/kyc/${encodeURIComponent(id)}/review`, payload),
  datasetCollections: () => apiClient.get<DatasetCollectionInfo[]>("/admin/dataset/collections"),
  datasetRows: (
    collection: string,
    params: {
      page?: number;
      page_size?: number;
      q?: string;
      sort_by?: string;
      sort_dir?: "asc" | "desc";
      filter_field?: string;
      filter_value?: string;
    } = {}
  ) => {
    const sp = new URLSearchParams();
    if (params.page) sp.set("page", String(params.page));
    if (params.page_size) sp.set("page_size", String(params.page_size));
    if (params.q) sp.set("q", params.q);
    if (params.sort_by) sp.set("sort_by", params.sort_by);
    if (params.sort_dir) sp.set("sort_dir", params.sort_dir);
    if (params.filter_field && params.filter_value) {
      sp.set("filter_field", params.filter_field);
      sp.set("filter_value", params.filter_value);
    }
    return apiClient.get<DatasetPageOut>(`/admin/dataset/${encodeURIComponent(collection)}?${sp.toString()}`);
  },
  exportDataset: (collection: string, format: "json" | "csv" = "json") =>
    apiClient.get<string>(`/admin/dataset/${encodeURIComponent(collection)}/export?format=${format}&limit=1000`),
  liveFeeds: (params: { platform?: string; symbol?: string; q?: string; limit?: number } = {}) => {
    const sp = new URLSearchParams();
    if (params.platform && params.platform !== "all") sp.set("platform", params.platform);
    if (params.symbol) sp.set("symbol", params.symbol);
    if (params.q) sp.set("q", params.q);
    sp.set("limit", String(params.limit ?? 60));
    return apiClient.get<LiveFeedResponse>(`/admin/feeds/live?${sp.toString()}`);
  },
  walletWithdrawals: (status = "pending", limit = 50, offset = 0) =>
    apiClient.get<Page<WithdrawalOut>>(
      `/wallets/admin/withdrawals?status=${encodeURIComponent(status)}&limit=${limit}&offset=${offset}`
    ),
  decideWithdrawal: (id: string, approve: boolean, note?: string) =>
    apiClient.post<WithdrawalOut>(`/wallets/admin/withdrawals/${encodeURIComponent(id)}/decision`, { approve, note }),
  markWithdrawalSent: (id: string, txHash: string) =>
    apiClient.post<WithdrawalOut>(
      `/wallets/admin/withdrawals/${encodeURIComponent(id)}/mark-sent?tx_hash=${encodeURIComponent(txHash)}`
    ),
  hotWallets: () => apiClient.get<HotWalletOut[]>("/wallets/admin/hot-wallets"),
  scanDeposits: () => apiClient.post<Record<string, number | string>>("/wallets/admin/scan"),
  runSweep: () => apiClient.post<Record<string, number | string>>("/wallets/admin/sweep"),
  testsCatalog: (refresh = false) =>
    apiClient.get<TestCatalogOut>(`/admin/tests/catalog?refresh=${refresh ? "true" : "false"}`),
  testSource: (nodeid: string) =>
    apiClient.get<TestSourceOut>(`/admin/tests/source?nodeid=${encodeURIComponent(nodeid)}`),
  runTests: (payload: { scope: "full" | "module" | "test"; target?: string | null }) =>
    apiClient.post<TestRunDetail>("/admin/tests/run", payload),
  testRuns: (limit = 25) => apiClient.get<TestRunSummary[]>(`/admin/tests/runs?limit=${limit}`),
  getTestRun: (runId: string) => apiClient.get<TestRunDetail>(`/admin/tests/runs/${encodeURIComponent(runId)}`),
  globalSearch: (q: string, category?: string, limitPerGroup = 10) => {
    const sp = new URLSearchParams();
    sp.set("q", q);
    if (category && category !== "all") sp.set("category", category);
    sp.set("limit_per_group", String(limitPerGroup));
    return apiClient.get<AdminGlobalSearchOut>(`/admin/search?${sp.toString()}`);
  },
  envVars: (params: { revealSecrets?: boolean; q?: string; category?: string } = {}) => {
    const sp = new URLSearchParams();
    if (params.revealSecrets) sp.set("reveal_secrets", "true");
    if (params.q) sp.set("q", params.q);
    if (params.category && params.category !== "all") sp.set("category", params.category);
    const qs = sp.toString();
    return apiClient.get<AdminEnvOut>(qs ? `/admin/env?${qs}` : "/admin/env");
  },
};
