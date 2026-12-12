"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Shield,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { KycSettingsPanel } from "@/components/settings/KycSettingsPanel";
import { Badge, Card, ConfirmDialog, DataState } from "@/components/ui/Primitives";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { authApi, type ApiKeyPublic, type AuditLogPublic, type SessionPublic } from "@/modules/auth/api";
import { notificationsApi, type NotificationOut } from "@/modules/notifications/api";
import { ApiError } from "@/lib/api-client";
import { formatUtcDate } from "@/lib/format";

type SettingsTab = "profile" | "kyc" | "security" | "access" | "activity";

const COMMON_TIMEZONES = [
  "UTC",
  "Asia/Karachi",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
];

function formatUserAgent(ua: string | null | undefined): string {
  if (!ua) return "Browser session";
  const browser = ua.includes("Edg/")
    ? "Edge"
    : ua.includes("Chrome/")
    ? "Chrome"
    : ua.includes("Firefox/")
    ? "Firefox"
    : ua.includes("Safari/")
    ? "Safari"
    : ua.includes("curl")
    ? "cURL"
    : "Client";
  const os = ua.includes("Windows")
    ? "Windows"
    : ua.includes("Mac OS")
    ? "macOS"
    : ua.includes("Android")
    ? "Android"
    : ua.includes("iPhone") || ua.includes("iPad")
    ? "iOS"
    : ua.includes("Linux")
    ? "Linux"
    : "Unknown OS";
  return `${browser} on ${os}`;
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] px-4 py-3">
      <div>
        <label htmlFor={id} className="block cursor-pointer text-xs font-semibold text-[var(--text-primary)]">
          {label}
        </label>
        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
          checked
            ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]"
            : "border-[var(--border-strong)] bg-[var(--bg-elevated)]"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
            checked ? "translate-x-5" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const { user, loading: authLoading, refreshUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  useEffect(() => {
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (tab === "kyc" || tab === "security" || tab === "access" || tab === "activity" || tab === "profile") {
        setActiveTab(tab);
      }
    }
  }, []);
  const [alertFilter, setAlertFilter] = useState<"all" | "unread">("all");
  const [visibleAlertsCount, setVisibleAlertsCount] = useState(6);
  const [alerts, setAlerts] = useState<NotificationOut[]>([]);
  const [sessions, setSessions] = useState<SessionPublic[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyPublic[]>([]);
  const [myAudit, setMyAudit] = useState<AuditLogPublic[]>([]);

  const [fullName, setFullName] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [watchlist, setWatchlist] = useState<string[]>(["BTC", "ETH"]);
  const [newSymbol, setNewSymbol] = useState("");
  const [emailAlerts, setEmailAlerts] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [whaleAlerts, setWhaleAlerts] = useState(true);
  const [orderUpdates, setOrderUpdates] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [newKeyName, setNewKeyName] = useState("");
  const [createdKeySecret, setCreatedKeySecret] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [disableCode, setDisableCode] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [updatingPw, setUpdatingPw] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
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
  }, [user]);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name ?? "");
      if (user.preferences) {
        setTimezone(user.preferences.timezone || "UTC");
        setWatchlist(user.preferences.favorite_symbols || ["BTC", "ETH"]);
        setEmailAlerts(user.preferences.notifications?.email_alerts ?? false);
        setPushEnabled(user.preferences.notifications?.push_enabled ?? true);
        setWhaleAlerts(user.preferences.notifications?.whale_alerts ?? true);
        setOrderUpdates(user.preferences.notifications?.order_updates ?? true);
      }
    }
    void load();
  }, [user, load]);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      setFeedback({ tone: "error", text: "Clipboard access denied. Copy the value manually." });
    }
  };

  const savePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    setFeedback(null);
    try {
      await authApi.updateMe({
        full_name: fullName.trim() || null,
        preferences: {
          timezone,
          default_exchange: user?.preferences?.default_exchange || "binance",
          favorite_symbols: watchlist,
          notifications: {
            push_enabled: pushEnabled,
            whale_alerts: whaleAlerts,
            fraud_alerts: user?.preferences?.notifications?.fraud_alerts ?? true,
            trade_signals: user?.preferences?.notifications?.trade_signals ?? true,
            order_updates: orderUpdates,
            email_alerts: emailAlerts,
            min_whale_usd: user?.preferences?.notifications?.min_whale_usd ?? 10000000,
          },
        },
      });
      await refreshUser();
      setFeedback({ tone: "success", text: "Profile and preferences saved." });
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof ApiError ? err.message : "Failed to save preferences.",
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const addWatchSymbol = () => {
    const clean = newSymbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!clean || watchlist.includes(clean)) return;
    setWatchlist([...watchlist, clean]);
    setNewSymbol("");
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8 || newPassword.toLowerCase() === newPassword || !/\d/.test(newPassword)) {
      setFeedback({
        tone: "error",
        text: "New password must be at least 8 characters and include an uppercase letter and a digit.",
      });
      return;
    }
    setUpdatingPw(true);
    setFeedback(null);
    try {
      await authApi.changePassword(currentPassword || null, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setFeedback({ tone: "success", text: "Password updated. Other sessions have been revoked." });
      await load();
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof ApiError ? err.message : "Password change failed.",
      });
    } finally {
      setUpdatingPw(false);
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    setFeedback(null);
    try {
      const res = await authApi.createApiKey(newKeyName.trim());
      setCreatedKeySecret(res.key);
      setNewKeyName("");
      setFeedback({ tone: "success", text: "API key created. Copy the secret now; it is only shown once." });
      await load();
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof ApiError ? err.message : "Could not create API key.",
      });
    }
  };

  const handleSetupMfa = async () => {
    setFeedback(null);
    try {
      const res = await authApi.setupMfa();
      setMfaSecret(res.secret);
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof ApiError ? err.message : "MFA setup failed.",
      });
    }
  };

  const handleEnableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await authApi.enableMfa(mfaCode.trim());
      setMfaSecret(null);
      setMfaCode("");
      setFeedback({
        tone: "success",
        text: `MFA enabled. Save recovery codes: ${res.recovery_codes.join(", ")}`,
      });
      await refreshUser();
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof ApiError ? err.message : "Invalid TOTP code.",
      });
    }
  };

  const handleDisableMfa = async () => {
    setFeedback(null);
    try {
      await authApi.disableMfa({ code: disableCode.trim() });
      setDisableCode("");
      setFeedback({ tone: "success", text: "MFA disabled." });
      await refreshUser();
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof ApiError ? err.message : "Failed to disable MFA.",
      });
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await authApi.deleteAccount();
      await logout(true);
      setDeleteOpen(false);
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof ApiError ? err.message : "Deletion request failed.",
      });
      setDeleteOpen(false);
    }
  };

  const timezoneOptions = useMemo(() => {
    return COMMON_TIMEZONES.includes(timezone) ? COMMON_TIMEZONES : [timezone, ...COMMON_TIMEZONES];
  }, [timezone]);

  const unreadAlertsCount = alerts.filter((a) => !a.read_at).length;
  const filteredAlerts = useMemo(
    () => (alertFilter === "unread" ? alerts.filter((a) => !a.read_at) : alerts),
    [alerts, alertFilter]
  );
  const displayedAlerts = useMemo(
    () => filteredAlerts.slice(0, visibleAlertsCount),
    [filteredAlerts, visibleAlertsCount]
  );

  const initials = (user?.full_name || user?.email || "QC")
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <AppShell title="Account & Settings">
      <div className="space-y-6">
        {authLoading ? (
          <DataState state="loading" title="Loading account..." />
        ) : !user ? (
          <div className="mx-auto max-w-lg py-8">
            <Card title="Sign In Required" subtitle="Account, security, and API key settings">
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Sign in to manage your profile, two-factor authentication, active sessions, and API keys.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link href="/auth/login" className="sp-btn-primary inline-flex h-10 items-center px-5 text-xs">
                  Log In
                </Link>
                <Link href="/auth/register" className="sp-btn-secondary inline-flex h-10 items-center px-5 text-xs">
                  Create Account
                </Link>
              </div>
            </Card>
          </div>
        ) : (
          <>
            {feedback && (
              <div
                role={feedback.tone === "error" ? "alert" : "status"}
                className={`flex items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-xs ${
                  feedback.tone === "error"
                    ? "border-[var(--danger)]/40 bg-[var(--danger-soft)] text-[var(--danger)]"
                    : "border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                }`}
              >
                <span>{feedback.text}</span>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  aria-label="Dismiss message"
                  className="shrink-0 rounded p-1 hover:bg-black/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Account Profile Header Banner */}
            <section className="sp-card flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="flex items-center gap-4">
                <span
                  className="sp-mono flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-bold text-[var(--accent-on-primary)]"
                  style={{ background: "var(--gradient-action)", boxShadow: "var(--material-edge)" }}
                >
                  {initials || "QC"}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-xl font-bold text-[var(--text-primary)]">
                      {user.full_name || user.email.split("@")[0]}
                    </h1>
                    <Badge tone="info">{user.role === "admin" ? "Administrator" : "Researcher"}</Badge>
                    <Badge tone={user.mfa_enabled ? "success" : "neutral"}>
                      {user.mfa_enabled ? "MFA Enabled" : "MFA Off"}
                    </Badge>
                    <Badge tone={user.is_verified ? "success" : "warning"}>
                      {user.is_verified ? "Verified" : "Unverified"}
                    </Badge>
                  </div>
                  <p className="sp-mono mt-1 text-xs text-[var(--text-muted)]">{user.email}</p>
                  <p className="sp-mono mt-0.5 text-[11px] text-[var(--text-muted)]">
                    Member since {formatUtcDate(user.created_at)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void logout(true)}
                className="sp-btn-secondary inline-flex h-10 items-center gap-2 px-4 text-xs"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out All Devices
              </button>
            </section>

            {/* Sidebar-Tabbed Workspace */}
            <div className="grid items-start gap-6 lg:grid-cols-12">
              <aside className="sp-card p-3 lg:col-span-3">
                <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Settings sections">
                  {(
                    [
                      { id: "profile", label: "Profile & Preferences", Icon: User },
                      { id: "kyc", label: "Identity / KYC", Icon: ShieldCheck },
                      { id: "security", label: "Security & MFA", Icon: Shield },
                      { id: "access", label: "API Keys & Sessions", Icon: KeyRound },
                      {
                        id: "activity",
                        label: unreadAlertsCount > 0 ? `Alerts & Audit (${unreadAlertsCount})` : "Alerts & Audit",
                        Icon: Bell,
                      },
                    ] as const
                  ).map(({ id, label, Icon }) => {
                    const active = activeTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTab(id)}
                        className={`flex h-10 shrink-0 items-center gap-2.5 rounded-[12px] px-3.5 text-left text-xs font-semibold transition-colors ${
                          active
                            ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </nav>
              </aside>

              <div className="space-y-6 lg:col-span-9">
                {activeTab === "kyc" && <KycSettingsPanel onUpdated={refreshUser} />}
                {activeTab === "profile" && (
                  <Card title="Profile & Workspace Preferences" subtitle="Identity, theme, timezone, watchlist, and alerts">
                    <form onSubmit={savePreferences} className="space-y-5 text-xs">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="pref-fullname" className="block font-medium text-[var(--text-secondary)]">
                            Full Name
                          </label>
                          <input
                            id="pref-fullname"
                            name="fullName"
                            type="text"
                            maxLength={120}
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Your display name"
                            className="sp-input mt-1.5 h-10 w-full px-3.5 text-xs"
                          />
                        </div>

                        <div>
                          <label htmlFor="pref-tz" className="block font-medium text-[var(--text-secondary)]">
                            Display Timezone
                          </label>
                          <select
                            id="pref-tz"
                            name="timezone"
                            value={timezone}
                            onChange={(e) => setTimezone(e.target.value)}
                            className="sp-input mt-1.5 h-10 w-full px-3.5 text-xs"
                          >
                            {timezoneOptions.map((tz) => (
                              <option key={tz} value={tz}>
                                {tz}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <span className="block font-medium text-[var(--text-secondary)]">Theme</span>
                        <div className="mt-1.5 flex gap-2">
                          {(["dark", "light"] as const).map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setTheme(t)}
                              className={`h-10 px-4 text-xs capitalize ${
                                theme === t ? "sp-btn-primary" : "sp-btn-secondary"
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="new-watch-symbol" className="block font-medium text-[var(--text-secondary)]">
                          Watchlist Symbols
                        </label>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {watchlist.map((sym) => (
                            <Badge key={sym} tone="info">
                              <span>{sym}</span>
                              <button
                                type="button"
                                onClick={() => setWatchlist(watchlist.filter((s) => s !== sym))}
                                className="ml-1.5 text-[11px] hover:text-[var(--danger)]"
                                aria-label={`Remove ${sym}`}
                              >
                                ×
                              </button>
                            </Badge>
                          ))}
                        </div>
                        <div className="mt-2.5 flex gap-2">
                          <input
                            id="new-watch-symbol"
                            name="newSymbol"
                            type="text"
                            value={newSymbol}
                            onChange={(e) => setNewSymbol(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addWatchSymbol();
                              }
                            }}
                            placeholder="Add symbol (e.g. SOL)"
                            className="sp-input h-10 flex-1 px-3.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={addWatchSymbol}
                            className="sp-btn-secondary h-10 px-4 text-xs"
                          >
                            Add
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <span className="block font-medium text-[var(--text-secondary)]">Alert Delivery</span>
                        <ToggleRow
                          id="pref-email-alerts"
                          label="Email Alerts"
                          description="Receive high-priority whale, risk, and security notifications via email."
                          checked={emailAlerts}
                          onChange={setEmailAlerts}
                        />
                        <ToggleRow
                          id="pref-push-alerts"
                          label="In-App & Push Notifications"
                          description="Keep real-time alerts enabled across web and mobile sessions."
                          checked={pushEnabled}
                          onChange={setPushEnabled}
                        />
                        <ToggleRow
                          id="pref-whale-alerts"
                          label="Whale Flow Alerts"
                          description="Trigger alerts for large on-chain exchange inflows and outflows."
                          checked={whaleAlerts}
                          onChange={setWhaleAlerts}
                        />
                        <ToggleRow
                          id="pref-order-alerts"
                          label="Paper Order Updates"
                          description="Record execution notifications when simulated orders fill."
                          checked={orderUpdates}
                          onChange={setOrderUpdates}
                        />
                      </div>

                      <div className="pt-1">
                        <button
                          type="submit"
                          disabled={savingPrefs}
                          className="sp-btn-primary inline-flex h-10 items-center gap-2 px-5 text-xs disabled:opacity-60"
                        >
                          {savingPrefs && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Save Changes
                        </button>
                      </div>
                    </form>
                  </Card>
                )}

                {activeTab === "security" && (
                  <div className="space-y-6">
                    <Card title="Two-Factor Authentication (TOTP)" subtitle="Authenticator app verification for account protection">
                      <div className="space-y-4 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[var(--text-secondary)]">Authenticator MFA Status</span>
                          <Badge tone={user.mfa_enabled ? "success" : "warning"}>
                            {user.mfa_enabled ? "Enabled" : "Disabled"}
                          </Badge>
                        </div>

                        {!user.mfa_enabled && !mfaSecret && (
                          <button
                            type="button"
                            onClick={() => void handleSetupMfa()}
                            className="sp-btn-primary h-10 px-4 text-xs"
                          >
                            Setup Authenticator MFA
                          </button>
                        )}

                        {mfaSecret && (
                          <form onSubmit={handleEnableMfa} className="space-y-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="text-[var(--text-muted)]">Authenticator Secret: </span>
                                <code className="sp-mono font-semibold text-[var(--accent-text)]">{mfaSecret}</code>
                              </div>
                              <button
                                type="button"
                                onClick={() => void copyText("mfa", mfaSecret)}
                                className="sp-btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-[11px]"
                              >
                                {copiedId === "mfa" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                {copiedId === "mfa" ? "Copied" : "Copy"}
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <input
                                id="mfa-enable-code"
                                name="mfaCode"
                                type="text"
                                autoComplete="one-time-code"
                                required
                                value={mfaCode}
                                onChange={(e) => setMfaCode(e.target.value)}
                                placeholder="6-digit code"
                                className="sp-input sp-mono h-10 flex-1 px-3.5 text-xs"
                              />
                              <button type="submit" className="sp-btn-primary h-10 px-4 text-xs">
                                Enable MFA
                              </button>
                            </div>
                          </form>
                        )}

                        {user.mfa_enabled && (
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              id="mfa-manage-code"
                              name="disableCode"
                              type="text"
                              autoComplete="one-time-code"
                              value={disableCode}
                              onChange={(e) => setDisableCode(e.target.value)}
                              placeholder="Current 6-digit code"
                              className="sp-input sp-mono h-10 w-44 px-3.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                void authApi
                                  .regenerateRecoveryCodes(disableCode.trim())
                                  .then((r) =>
                                    setFeedback({
                                      tone: "success",
                                      text: `New recovery codes: ${r.recovery_codes.join(", ")}`,
                                    })
                                  )
                                  .catch(() =>
                                    setFeedback({
                                      tone: "error",
                                      text: "Enter current TOTP code to regenerate recovery codes.",
                                    })
                                  )
                              }
                              className="sp-btn-secondary h-10 px-4 text-xs"
                            >
                              Regenerate Recovery Codes
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDisableMfa()}
                              className="h-10 rounded-[12px] border border-[var(--danger)]/50 bg-[var(--danger-soft)] px-4 text-xs font-semibold text-[var(--danger)] hover:opacity-90"
                            >
                              Disable MFA
                            </button>
                          </div>
                        )}
                      </div>
                    </Card>

                    <Card title="Change Password" subtitle="Updating your password revokes all other active sessions">
                      <form onSubmit={handleChangePassword} className="max-w-md space-y-3 text-xs">
                        <div>
                          <label htmlFor="pw-current" className="block font-medium text-[var(--text-secondary)]">
                            Current Password
                          </label>
                          <div className="relative mt-1">
                            <input
                              id="pw-current"
                              name="currentPassword"
                              type={showCurrentPw ? "text" : "password"}
                              autoComplete="current-password"
                              value={currentPassword}
                              onChange={(e) => setCurrentPassword(e.target.value)}
                              placeholder="Enter current password"
                              className="sp-input h-10 w-full px-3.5 pr-10 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => setShowCurrentPw((v) => !v)}
                              aria-label={showCurrentPw ? "Hide current password" : "Show current password"}
                              className="absolute inset-y-0 right-2 flex items-center px-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            >
                              {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label htmlFor="pw-new" className="block font-medium text-[var(--text-secondary)]">
                            New Password
                          </label>
                          <div className="relative mt-1">
                            <input
                              id="pw-new"
                              name="newPassword"
                              type={showNewPw ? "text" : "password"}
                              autoComplete="new-password"
                              required
                              minLength={8}
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              placeholder="8+ chars, uppercase and digit"
                              className="sp-input h-10 w-full px-3.5 pr-10 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPw((v) => !v)}
                              aria-label={showNewPw ? "Hide new password" : "Show new password"}
                              className="absolute inset-y-0 right-2 flex items-center px-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            >
                              {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={updatingPw}
                          className="sp-btn-secondary inline-flex h-10 items-center gap-2 px-4 text-xs disabled:opacity-60"
                        >
                          {updatingPw && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Update Password
                        </button>
                      </form>
                    </Card>

                    <Card title="Danger Zone" subtitle="Permanent account removal">
                      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                        <p className="max-w-lg text-[var(--text-muted)]">
                          Requesting deletion removes eligible user-linked records while preserving required security audit logs.
                        </p>
                        <button
                          type="button"
                          onClick={() => setDeleteOpen(true)}
                          className="h-10 rounded-[12px] border border-[var(--danger)]/50 bg-[var(--danger-soft)] px-4 font-semibold text-[var(--danger)] hover:opacity-90"
                        >
                          Request Account Deletion
                        </button>
                      </div>
                    </Card>
                  </div>
                )}

                {activeTab === "access" && (
                  <div className="space-y-6">
                    <Card title="API Keys" subtitle="Programmatic read access (X-API-Key)">
                      <form onSubmit={handleCreateKey} className="mb-4 flex flex-wrap gap-2 text-xs">
                        <input
                          id="api-key-label"
                          name="newKeyName"
                          type="text"
                          value={newKeyName}
                          onChange={(e) => setNewKeyName(e.target.value)}
                          placeholder="Key label (e.g. research-script)"
                          className="sp-input h-10 flex-1 px-3.5 text-xs"
                        />
                        <button type="submit" className="sp-btn-primary h-10 px-4 text-xs">
                          Create Key
                        </button>
                      </form>

                      {createdKeySecret && (
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-3 text-xs text-[var(--warning)]">
                          <div className="sp-mono break-all">
                            Copy now (shown once): <strong>{createdKeySecret}</strong>
                          </div>
                          <button
                            type="button"
                            onClick={() => void copyText("apikey", createdKeySecret)}
                            className="sp-btn-secondary inline-flex h-8 shrink-0 items-center gap-1.5 px-3 text-[11px]"
                          >
                            {copiedId === "apikey" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiedId === "apikey" ? "Copied" : "Copy"}
                          </button>
                        </div>
                      )}

                      {loading ? (
                        <DataState state="loading" title="Loading API keys..." />
                      ) : apiKeys.length === 0 ? (
                        <DataState state="empty" title="No API keys created" />
                      ) : (
                        <div className="divide-y divide-[var(--border-subtle)] text-xs">
                          {apiKeys.map((k) => (
                            <div key={k.id} className="flex items-center justify-between py-3">
                              <div>
                                <div className="font-semibold text-[var(--text-primary)]">{k.name}</div>
                                <div className="sp-mono text-[11px] text-[var(--text-muted)]">{k.prefix}…</div>
                              </div>
                              <button
                                type="button"
                                onClick={() => void authApi.revokeApiKey(k.id).then(() => load())}
                                className="sp-btn-secondary h-8 px-3 text-[11px] text-[var(--danger)]"
                              >
                                Revoke
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>

                    <Card title="Active Sessions" subtitle="Revocable JWT refresh sessions">
                      {loading ? (
                        <DataState state="loading" title="Loading sessions..." />
                      ) : sessions.length === 0 ? (
                        <DataState state="empty" title="No active sessions" />
                      ) : (
                        <div className="max-h-[320px] divide-y divide-[var(--border-subtle)] overflow-y-auto pr-1 text-xs">
                          {sessions.map((s) => (
                            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                              <div>
                                <div className="font-semibold text-[var(--text-primary)]">
                                  {formatUserAgent(s.user_agent)}
                                </div>
                                <div className="sp-mono mt-0.5 text-[11px] text-[var(--text-muted)]">
                                  IP: {s.ip || "-"} · Expires {formatUtcDate(s.expires_at)}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => void authApi.revokeSession(s.id).then(() => load())}
                                className="sp-btn-secondary h-8 px-3 text-[11px] text-[var(--danger)]"
                              >
                                Revoke
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  </div>
                )}

                {activeTab === "activity" && (
                  <div className="space-y-6">
                    <section id="alerts">
                      <Card
                        title="In-App Alerts & Notifications"
                        subtitle="Retained even if external push delivery fails"
                        action={
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex gap-1 rounded-[10px] bg-[var(--bg-rail)] p-1 text-[11px]">
                              <button
                                type="button"
                                onClick={() => {
                                  setAlertFilter("all");
                                  setVisibleAlertsCount(6);
                                }}
                                className={`rounded-[7px] px-2.5 py-1 font-medium ${
                                  alertFilter === "all"
                                    ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                }`}
                              >
                                All ({alerts.length})
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAlertFilter("unread");
                                  setVisibleAlertsCount(6);
                                }}
                                className={`rounded-[7px] px-2.5 py-1 font-medium ${
                                  alertFilter === "unread"
                                    ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                }`}
                              >
                                Unread ({unreadAlertsCount})
                              </button>
                            </div>
                            {unreadAlertsCount > 0 && (
                              <button
                                type="button"
                                onClick={() => void notificationsApi.readAll().then(() => load())}
                                className="sp-btn-secondary h-8 px-3 text-[11px]"
                              >
                                Mark all read
                              </button>
                            )}
                          </div>
                        }
                      >
                        {loading ? (
                          <DataState state="loading" title="Loading notifications..." />
                        ) : filteredAlerts.length === 0 ? (
                          <DataState
                            state="empty"
                            title={alertFilter === "unread" ? "No unread notifications" : "No notifications"}
                          />
                        ) : (
                          <>
                            <div className="max-h-[360px] divide-y divide-[var(--border-subtle)] overflow-y-auto pr-1 text-xs">
                              {displayedAlerts.map((n) => {
                                const isRead = Boolean(n.read_at);
                                return (
                                  <div key={n.id} className="flex items-start justify-between gap-3 py-3">
                                    <div>
                                      <div className="font-semibold text-[var(--text-primary)]">{n.title}</div>
                                      <div className="mt-0.5 text-[var(--text-secondary)]">{n.body}</div>
                                      <div className="sp-mono mt-1 text-[11px] text-[var(--text-muted)]">
                                        {formatUtcDate(n.created_at)}
                                      </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                      <Badge tone={isRead ? "neutral" : "info"}>{isRead ? "Read" : "Unread"}</Badge>
                                      {!isRead && (
                                        <button
                                          type="button"
                                          onClick={() => void notificationsApi.markRead(n.id).then(() => load())}
                                          className="text-[11px] font-medium text-[var(--accent-text)] hover:underline"
                                        >
                                          Mark read
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            {filteredAlerts.length > 6 && (
                              <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
                                <span className="sp-mono text-[11px] text-[var(--text-muted)]">
                                  Showing {displayedAlerts.length} of {filteredAlerts.length}
                                </span>
                                {visibleAlertsCount < filteredAlerts.length ? (
                                  <button
                                    type="button"
                                    onClick={() => setVisibleAlertsCount((c) => c + 6)}
                                    className="sp-btn-secondary h-8 px-3 text-[11px]"
                                  >
                                    Show more ({filteredAlerts.length - visibleAlertsCount} remaining)
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setVisibleAlertsCount(6)}
                                    className="sp-btn-secondary h-8 px-3 text-[11px]"
                                  >
                                    Show less
                                  </button>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </Card>
                    </section>

                    <Card title="Personal Security Audit Trail" subtitle="Record of your security-relevant actions">
                      {loading ? (
                        <DataState state="loading" title="Loading audit trail..." />
                      ) : myAudit.length === 0 ? (
                        <DataState state="empty" title="No personal audit events recorded" />
                      ) : (
                        <div className="max-h-[340px] overflow-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="sp-mono border-b border-[var(--border-subtle)] text-[10px] uppercase text-[var(--text-muted)]">
                              <tr>
                                <th className="py-2 pr-3">Time</th>
                                <th className="py-2 pr-3">Action</th>
                                <th className="py-2 pr-3">Resource</th>
                                <th className="py-2">Outcome</th>
                              </tr>
                            </thead>
                            <tbody className="sp-mono divide-y divide-[var(--border-subtle)]">
                              {myAudit.map((a) => (
                                <tr key={a.id}>
                                  <td className="py-2.5 pr-3 text-[var(--text-muted)]">{formatUtcDate(a.created_at)}</td>
                                  <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">{a.action}</td>
                                  <td className="py-2.5 pr-3">{a.resource}</td>
                                  <td className="py-2.5">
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
                )}
              </div>
            </div>
          </>
        )}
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
