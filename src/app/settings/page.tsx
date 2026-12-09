"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Card, ConfirmDialog, DataState } from "@/components/ui/Primitives";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { authApi, type ApiKeyPublic, type AuditLogPublic, type SessionPublic } from "@/modules/auth/api";
import { notificationsApi, type NotificationOut } from "@/modules/notifications/api";
import { ApiError } from "@/lib/api-client";
import { formatUtcDate } from "@/lib/format";

export default function SettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [alerts, setAlerts] = useState<NotificationOut[]>([]);
  const [sessions, setSessions] = useState<SessionPublic[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyPublic[]>([]);
  const [myAudit, setMyAudit] = useState<AuditLogPublic[]>([]);
  const [timezone, setTimezone] = useState("UTC");
  const [watchlist, setWatchlist] = useState<string[]>(["BTC", "ETH"]);
  const [newSymbol, setNewSymbol] = useState("");
  const [emailAlerts, setEmailAlerts] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [newKeyName, setNewKeyName] = useState("");
  const [createdKeySecret, setCreatedKeySecret] = useState<string | null>(null);
  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [notifPage, sess, keys, auditPage] = await Promise.all([
        notificationsApi.list(20, 0).catch(() => ({ items: [], total: 0, limit: 20, offset: 0 })),
        authApi.listSessions().catch(() => []),
        authApi.listApiKeys().catch(() => []),
        authApi.myAudit(15, 0).catch(() => ({ items: [], total: 0, limit: 15, offset: 0 })),
      ]);
      setAlerts(notifPage.items);
      setSessions(Array.isArray(sess) ? sess : []);
      setApiKeys(Array.isArray(keys) ? keys : []);
      setMyAudit(auditPage.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.preferences) {
      setTimezone(user.preferences.timezone || "UTC");
      setWatchlist(user.preferences.favorite_symbols || ["BTC", "ETH"]);
      setEmailAlerts(user.preferences.notifications?.email_alerts ?? false);
      setPushEnabled(user.preferences.notifications?.push_enabled ?? true);
    }
    void load();
  }, [user, load]);

  const savePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await authApi.updateMe({
        preferences: {
          timezone,
          default_exchange: user?.preferences?.default_exchange || "binance",
          favorite_symbols: watchlist,
          notifications: {
            push_enabled: pushEnabled,
            whale_alerts: user?.preferences?.notifications?.whale_alerts ?? true,
            fraud_alerts: user?.preferences?.notifications?.fraud_alerts ?? true,
            trade_signals: user?.preferences?.notifications?.trade_signals ?? true,
            order_updates: user?.preferences?.notifications?.order_updates ?? true,
            email_alerts: emailAlerts,
            min_whale_usd: user?.preferences?.notifications?.min_whale_usd ?? 10000000,
          },
        },
      });
      await refreshUser();
      setStatusMsg("Preferences and watchlist saved.");
    } catch (err) {
      setStatusMsg(err instanceof ApiError ? err.message : "Failed to save preferences.");
    }
  };

  const addWatchSymbol = () => {
    const clean = newSymbol.trim().toUpperCase();
    if (!clean || watchlist.includes(clean)) return;
    setWatchlist([...watchlist, clean]);
    setNewSymbol("");
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await authApi.changePassword(currentPassword || null, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setStatusMsg("Password updated. Other sessions have been revoked.");
    } catch (err) {
      setStatusMsg(err instanceof ApiError ? err.message : "Password change failed.");
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    try {
      const res = await authApi.createApiKey(newKeyName.trim());
      setCreatedKeySecret(res.key);
      setNewKeyName("");
      await load();
    } catch (err) {
      setStatusMsg(err instanceof ApiError ? err.message : "Could not create API key.");
    }
  };

  const handleSetupMfa = async () => {
    try {
      const res = await authApi.setupMfa();
      setMfaSecret(res.secret);
    } catch (err) {
      setStatusMsg(err instanceof ApiError ? err.message : "MFA setup failed.");
    }
  };

  const handleEnableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authApi.enableMfa(mfaCode.trim());
      setMfaSecret(null);
      setMfaCode("");
      setStatusMsg(`MFA enabled. Save recovery codes: ${res.recovery_codes.join(", ")}`);
      await refreshUser();
    } catch (err) {
      setStatusMsg(err instanceof ApiError ? err.message : "Invalid TOTP code.");
    }
  };

  const handleDisableMfa = async () => {
    try {
      await authApi.disableMfa({ code: disableCode.trim() });
      setDisableCode("");
      setStatusMsg("MFA disabled.");
      await refreshUser();
    } catch (err) {
      setStatusMsg(err instanceof ApiError ? err.message : "Failed to disable MFA.");
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await authApi.deleteAccount();
      await logout(true);
      setDeleteOpen(false);
    } catch (err) {
      setStatusMsg(err instanceof ApiError ? err.message : "Deletion request failed.");
      setDeleteOpen(false);
    }
  };

  return (
    <AppShell title="Settings & Alerts">
      <div className="space-y-6">
        {statusMsg && (
          <div role="status" className="rounded-[12px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-4 py-2.5 text-xs text-[var(--accent-text)]">
            {statusMsg}
          </div>
        )}

        {user && (
          <section className="sp-card flex flex-wrap items-center justify-between gap-4 p-6">
            <div className="flex items-center gap-4">
              <span
                className="sp-mono flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-bold text-[var(--accent-on-primary)]"
                style={{ background: "var(--gradient-action)", boxShadow: "var(--material-edge)" }}
              >
                {(user.full_name || user.email || "U")
                  .split(/[\s@._-]+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? "")
                  .join("") || "QC"}
              </span>
              <div>
                <h1 className="font-display text-xl font-bold text-[var(--text-primary)]">
                  {user.full_name || user.email.split("@")[0]}
                </h1>
                <p className="sp-mono text-xs text-[var(--text-muted)]">{user.email}</p>
                <p className="sp-mono mt-1 text-[11px] text-[var(--text-muted)]">
                  Member since {formatUtcDate(user.created_at)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="info">{user.role === "admin" ? "Administrator" : "Researcher"}</Badge>
              <Badge tone={user.mfa_enabled ? "success" : "neutral"}>
                {user.mfa_enabled ? "MFA Enabled" : "MFA Disabled"}
              </Badge>
              <Badge tone={user.is_verified ? "success" : "warning"}>
                {user.is_verified ? "Verified" : "Unverified"}
              </Badge>
            </div>
          </section>
        )}

        <section id="alerts">
          <Card
            title="In-App Alerts & Notifications"
            subtitle="Retained even if external push delivery fails"
            action={
              alerts.some((a) => !a.read_at) ? (
                <button
                  type="button"
                  onClick={() => void notificationsApi.readAll().then(() => load())}
                  className="text-xs text-[var(--accent-text)] hover:underline"
                >
                  Mark all read
                </button>
              ) : null
            }
          >
            {loading ? (
              <DataState state="loading" title="Loading notifications…" />
            ) : alerts.length === 0 ? (
              <DataState state="empty" title="No notifications" />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {alerts.map((n) => {
                  const isRead = Boolean(n.read_at);
                  return (
                    <div key={n.id} className="flex items-start justify-between gap-2 py-2.5">
                      <div>
                        <div className="font-semibold">{n.title}</div>
                        <div className="text-[var(--text-secondary)]">{n.body}</div>
                        <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{formatUtcDate(n.created_at)}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={isRead ? "neutral" : "info"}>{isRead ? "Read" : "Unread"}</Badge>
                        {!isRead && (
                          <button
                            type="button"
                            onClick={() => void notificationsApi.markRead(n.id).then(() => load())}
                            className="text-[var(--accent-text)] hover:underline"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Watchlist, Appearance & Preferences" subtitle="Theme, symbols, and notifications">
            <form onSubmit={savePreferences} className="space-y-4 text-xs">
              <div>
                <span className="block font-medium text-[var(--text-secondary)]">Theme</span>
                <div className="mt-1.5 flex gap-2">
                  {(["dark", "light"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTheme(t)}
                      className={`h-9 px-3.5 text-xs capitalize ${
                        theme === t ? "sp-btn-primary" : "sp-btn-secondary"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block font-medium text-[var(--text-secondary)]">Watchlist Symbols</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {watchlist.map((sym) => (
                    <Badge key={sym} tone="info">
                      <span>{sym}</span>
                      <button
                        type="button"
                        onClick={() => setWatchlist(watchlist.filter((s) => s !== sym))}
                        className="ml-1 text-[10px] hover:text-[var(--danger)]"
                        aria-label={`Remove ${sym}`}
                      >
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={newSymbol}
                    onChange={(e) => setNewSymbol(e.target.value)}
                    placeholder="Add symbol (e.g. SOL)"
                    className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={addWatchSymbol}
                    className="rounded-lg border border-[var(--border-strong)] px-3 py-1.5 hover:bg-[var(--bg-hover)]"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="pref-tz" className="block font-medium text-[var(--text-secondary)]">
                  Display Timezone
                </label>
                <input
                  id="pref-tz"
                  type="text"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2"
                />
              </div>

              <label className="flex items-center gap-2">
                <input type="checkbox" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} />
                <span>Receive email alerts</span>
              </label>

              <label className="flex items-center gap-2">
                <input type="checkbox" checked={pushEnabled} onChange={(e) => setPushEnabled(e.target.checked)} />
                <span>Receive mobile push alerts</span>
              </label>

              <button
                type="submit"
                className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 font-semibold text-white hover:bg-[var(--accent-hover)]"
              >
                Save Preferences
              </button>
            </form>
          </Card>

          <Card title="Security, Password & MFA" subtitle="Two-factor authentication and credentials">
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <span>TOTP Multi-Factor Authentication</span>
                <Badge tone={user?.mfa_enabled ? "success" : "warning"}>
                  {user?.mfa_enabled ? "Enabled" : "Disabled"}
                </Badge>
              </div>
              {!user?.mfa_enabled && !mfaSecret && (
                <button
                  type="button"
                  onClick={() => void handleSetupMfa()}
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 font-medium hover:bg-[var(--bg-hover)]"
                >
                  Setup Authenticator MFA
                </button>
              )}
              {mfaSecret && (
                <form onSubmit={handleEnableMfa} className="space-y-2 rounded-lg bg-[var(--bg-elevated)] p-3">
                  <div>
                    Secret: <code className="font-mono text-[var(--accent-text)]">{mfaSecret}</code>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      placeholder="6-digit code"
                      className="flex-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono"
                    />
                    <button type="submit" className="rounded bg-[var(--accent-primary)] px-3 py-1.5 font-semibold text-white">
                      Enable
                    </button>
                  </div>
                </form>
              )}
              {user?.mfa_enabled && (
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={disableCode}
                    onChange={(e) => setDisableCode(e.target.value)}
                    placeholder="TOTP code"
                    className="w-32 rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => void handleDisableMfa()}
                    className="rounded border border-[var(--danger)]/50 px-3 py-1.5 text-[var(--danger)]"
                  >
                    Disable MFA
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void authApi
                        .regenerateRecoveryCodes(disableCode.trim())
                        .then((r) => setStatusMsg(`New recovery codes: ${r.recovery_codes.join(", ")}`))
                        .catch(() => setStatusMsg("Enter current TOTP code to regenerate recovery codes."))
                    }
                    className="rounded border border-[var(--border-strong)] px-3 py-1.5"
                  >
                    Regenerate Recovery Codes
                  </button>
                </div>
              )}

              <form onSubmit={handleChangePassword} className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
                <div className="font-medium text-[var(--text-secondary)]">Change Password</div>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (8+ chars, uppercase & digit)"
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 font-medium hover:bg-[var(--bg-hover)]"
                >
                  Update Password
                </button>
              </form>

              <div className="border-t border-[var(--border-subtle)] pt-4">
                <button
                  type="button"
                  onClick={() => setDeleteOpen(true)}
                  className="rounded-lg border border-[var(--danger)]/50 bg-[var(--danger-soft)] px-3 py-2 font-medium text-[var(--danger)]"
                >
                  Request Account Deletion
                </button>
              </div>
            </div>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="API Keys" subtitle="Programmatic read access (X-API-Key)">
            <form onSubmit={handleCreateKey} className="mb-3 flex gap-2 text-xs">
              <input
                type="text"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                placeholder="Key label (e.g. research-script)"
                className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2"
              />
              <button type="submit" className="rounded-lg bg-[var(--accent-primary)] px-3 py-2 font-semibold text-white">
                Create Key
              </button>
            </form>
            {createdKeySecret && (
              <div className="mb-3 rounded bg-[var(--warning-soft)] p-2.5 font-mono text-xs text-[var(--warning)]">
                Copy now (shown once): {createdKeySecret}
              </div>
            )}
            {apiKeys.length === 0 ? (
              <DataState state="empty" title="No API keys created" />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {apiKeys.map((k) => (
                  <div key={k.id} className="flex items-center justify-between py-2">
                    <div>
                      <div className="font-medium">{k.name}</div>
                      <div className="font-mono text-[var(--text-muted)]">{k.prefix}…</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void authApi.revokeApiKey(k.id).then(() => load())}
                      className="text-[var(--danger)] hover:underline"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="Active Sessions" subtitle="Revocable JWT refresh sessions">
            {sessions.length === 0 ? (
              <DataState state="empty" title="No active sessions" />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {sessions.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-2">
                    <div>
                      <div className="font-medium">{s.user_agent || "Browser session"}</div>
                      <div className="text-[var(--text-muted)]">
                        {s.ip || "-"} · Expires {formatUtcDate(s.expires_at)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void authApi.revokeSession(s.id).then(() => load())}
                      className="text-[var(--danger)] hover:underline"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <Card title="Personal Security Audit Trail" subtitle="Record of your security-relevant actions">
          {myAudit.length === 0 ? (
            <DataState state="empty" title="No personal audit events recorded" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Resource</th>
                    <th className="py-2">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {myAudit.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 pr-3 text-[var(--text-muted)]">{formatUtcDate(a.created_at)}</td>
                      <td className="py-2 pr-3 font-medium">{a.action}</td>
                      <td className="py-2 pr-3">{a.resource}</td>
                      <td className="py-2">
                        <Badge tone={a.outcome === "success" ? "success" : "danger"}>{a.outcome}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Request Account Deletion?"
        description="Eligible user-linked records will be removed under our retention policy while preserving audit obligations."
        confirmLabel="Confirm Deletion"
        danger
        onConfirm={() => void handleDeleteAccount()}
        onCancel={() => setDeleteOpen(false)}
      />
    </AppShell>
  );
}
