"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, Loader2, LogIn } from "lucide-react";
import { QuantaChainMark } from "@/components/brand/QuantaChainLogo";
import { authApi } from "@/modules/auth/api";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const { user, isAuthenticated, applyAuthResponse, logout } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await authApi.login({ email: email.trim(), password });
      if (res.mfa_required && res.mfa_token) {
        setMfaToken(res.mfa_token);
      } else {
        applyAuthResponse(res);
        router.push("/");
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 429 || err.status === 423)) {
        setError(
          "Sign-in is temporarily restricted after repeated failed attempts. Please wait 15 minutes or use account recovery."
        );
      } else {
        setError(err instanceof ApiError ? err.message : "Unable to sign in.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaToken) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await authApi.mfaVerify(mfaToken, mfaCode.trim());
      applyAuthResponse(res);
      router.push("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Invalid MFA code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOAuth = async (provider: "google" | "github") => {
    setError(null);
    try {
      const res = await authApi.oauthStart(provider);
      window.location.href = res.authorization_url;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `${provider} OAuth is not configured.`);
    }
  };

  if (isAuthenticated && user) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="sp-card w-full max-w-md p-7">
          <div className="mb-5 flex items-center gap-3">
            <QuantaChainMark size={40} className="shrink-0" />
            <div>
              <h1 className="font-display text-xl font-bold text-[var(--text-primary)]">Active Session</h1>
              <p className="sp-mono text-[11px] text-[var(--text-muted)]">Signed in as {user.email}</p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            You are already authenticated ({user.role === "admin" ? "Administrator" : "Researcher"} role).
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/" className="sp-btn-primary flex-1 px-4 py-2.5 text-center text-xs">
              Go to Dashboard
            </Link>
            <button
              type="button"
              onClick={() => void logout(false)}
              className="sp-btn-secondary px-4 py-2.5 text-xs"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="sp-card w-full max-w-md p-7">
        <div className="mb-6 flex items-center gap-3">
          <QuantaChainMark size={40} className="shrink-0" />
          <div>
            <h1 className="font-display text-xl font-bold text-[var(--text-primary)]">Sign in to QuantaChain</h1>
            <p className="sp-mono text-[11px] text-[var(--text-muted)]">Access your account</p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-[12px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        {!mfaToken ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-[var(--text-secondary)]">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="sp-input mt-1 w-full px-3.5 py-2.5 text-sm"
                placeholder="researcher@quantachain.local"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="block text-xs font-medium text-[var(--text-secondary)]">
                  Password
                </label>
                <Link href="/auth/forgot-password" className="text-xs text-[var(--accent-text)] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative mt-1">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="sp-input w-full px-3.5 py-2.5 pr-10 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-2 flex items-center px-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="sp-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              Sign in
            </button>

            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <span className="w-full border-t border-[var(--border-subtle)]" />
              </div>
              <div className="relative flex justify-center">
                <span className="sp-mono bg-[var(--bg-surface)] px-2.5 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  or continue with
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleOAuth("google")}
                className="sp-btn-secondary px-3 py-2 text-xs"
              >
                Google
              </button>
              <button
                type="button"
                onClick={() => void handleOAuth("github")}
                className="sp-btn-secondary px-3 py-2 text-xs"
              >
                GitHub
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleMfa} className="space-y-4">
            <div className="rounded-[12px] border border-[var(--info)]/40 bg-[var(--info-soft)] p-3 text-xs text-[var(--text-secondary)]">
              Multi-factor authentication is enabled on this account. Enter your 6-digit TOTP code or a recovery code.
            </div>
            <div>
              <label htmlFor="mfa-code" className="block text-xs font-medium text-[var(--text-secondary)]">
                Verification code
              </label>
              <input
                id="mfa-code"
                name="one-time-code"
                type="text"
                autoComplete="one-time-code"
                required
                minLength={6}
                maxLength={16}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                className="sp-input mt-1 w-full px-3.5 py-2.5 font-mono text-sm"
                placeholder="123456"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="sp-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              Verify MFA
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-[var(--text-muted)]">
          Need an account?{" "}
          <Link href="/auth/register" className="font-medium text-[var(--accent-text)] hover:underline">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
