import { apiClient, Page } from "@/lib/api-client";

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
  auditLogs: (limit = 50, offset = 0) =>
    apiClient.get<Page<AuditLogAdminOut>>(`/admin/audit-logs?limit=${limit}&offset=${offset}`),
  verifyAudit: () => apiClient.get<{ valid: boolean; checked: number; message?: string }>("/admin/audit-logs/verify"),
  exportAudit: (format: "csv" | "json") => apiClient.get<string>(`/admin/audit-logs/export?format=${format}`),
  recentLogs: (limit = 50) => apiClient.get<LogRecordOut[]>(`/admin/logs/recent?limit=${limit}`),
  testAlert: () => apiClient.post<AlertTestOut>("/admin/alerts/test"),
};
