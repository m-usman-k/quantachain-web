"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, LogIn } from "lucide-react";
import { QuantaChainMark } from "@/components/brand/QuantaChainLogo";
import { authApi } from "@/modules/auth/api";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const { applyAuthResponse } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
            className="mb-4 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]"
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
                type="email"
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
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="sp-input mt-1 w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="sp-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              Sign in
            </button>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => void handleOAuth("google")}
                className="sp-btn-secondary px-3 py-2 text-xs"
              >
                Continue with Google
              </button>
              <button
                type="button"
                onClick={() => void handleOAuth("github")}
                className="sp-btn-secondary px-3 py-2 text-xs"
              >
                Continue with GitHub
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleMfa} className="space-y-4">
            <div className="rounded-lg border border-[var(--info)]/40 bg-[var(--info-soft)] p-3 text-xs text-[var(--text-secondary)]">
              Multi-factor authentication is enabled on this account. Enter your 6-digit TOTP code or a recovery code.
            </div>
            <div>
              <label htmlFor="mfa-code" className="block text-xs font-medium text-[var(--text-secondary)]">
                Verification code
              </label>
              <input
                id="mfa-code"
                type="text"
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
