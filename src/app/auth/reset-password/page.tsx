"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { QuantaChainMark } from "@/components/brand/QuantaChainLogo";
import { authApi } from "@/modules/auth/api";
import { ApiError } from "@/lib/api-client";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const t = new URLSearchParams(window.location.search).get("token");
      if (t) setToken(t);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token.trim()) {
      setError("Missing password reset token.");
      return;
    }
    if (newPassword.length < 8 || newPassword.toLowerCase() === newPassword || !/\d/.test(newPassword)) {
      setError("Password must be at least 8 characters and include an uppercase letter and a digit.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await authApi.resetPassword(token.trim(), newPassword);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Password reset failed or token expired.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="sp-card w-full max-w-md p-7">
        <div className="mb-5 flex items-center gap-3">
          <QuantaChainMark size={36} className="shrink-0" />
          <div>
            <h1 className="font-display text-xl font-bold text-[var(--text-primary)]">Reset Password</h1>
            <p className="sp-mono text-[11px] text-[var(--text-muted)]">Single-use recovery link</p>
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

        {done ? (
          <div className="space-y-4">
            <div
              role="status"
              className="rounded-[12px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] p-3 text-xs text-[var(--accent-text)]"
            >
              Your password has been updated and all prior sessions were revoked.
            </div>
            <Link href="/auth/login" className="sp-btn-primary inline-flex h-10 w-full items-center justify-center text-xs">
              Sign In with New Password
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label htmlFor="reset-token" className="block font-medium text-[var(--text-secondary)]">
                Recovery Token
              </label>
              <input
                id="reset-token"
                name="token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste reset token"
                className="sp-input sp-mono mt-1 h-10 w-full px-3.5 text-xs"
              />
            </div>

            <div>
              <label htmlFor="reset-new-pw" className="block font-medium text-[var(--text-secondary)]">
                New Password
              </label>
              <div className="relative mt-1">
                <input
                  id="reset-new-pw"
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

            <div>
              <label htmlFor="reset-confirm-pw" className="block font-medium text-[var(--text-secondary)]">
                Confirm New Password
              </label>
              <div className="relative mt-1">
                <input
                  id="reset-confirm-pw"
                  name="confirmPassword"
                  type={showConfirmPw ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="sp-input h-10 w-full px-3.5 pr-10 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((v) => !v)}
                  aria-label={showConfirmPw ? "Hide confirm password" : "Show confirm password"}
                  className="absolute inset-y-0 right-2 flex items-center px-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="sp-btn-primary inline-flex h-10 w-full items-center justify-center gap-2 text-xs disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              Update Password
            </button>
          </form>
        )}

        <div className="mt-5 text-center text-xs">
          <Link href="/auth/login" className="text-[var(--accent-text)] hover:underline">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
