"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KeyRound, Loader2 } from "lucide-react";
import { authApi } from "@/modules/auth/api";
import { ApiError } from "@/lib/api-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setMessage(res.message || "If the account exists, a single-use recovery token has been issued.");
      setStep("reset");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Recovery request failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await authApi.resetPassword(token.trim(), newPassword);
      setMessage("Password updated and prior sessions revoked.");
      setStep("done");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Password reset failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-lg">
        <div className="mb-4 flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
          <h1 className="text-lg font-semibold">Account Recovery</h1>
        </div>
        <p className="mb-4 text-xs text-[var(--text-muted)]">
          FR1.4: Single-use expiring recovery token; successful recovery revokes prior sessions.
        </p>

        {error && (
          <div role="alert" className="mb-4 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
            {error}
          </div>
        )}
        {message && (
          <div role="status" className="mb-4 rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] p-3 text-xs text-[var(--accent-text)]">
            {message}
          </div>
        )}

        {step === "request" && (
          <form onSubmit={requestReset} className="space-y-4">
            <div>
              <label htmlFor="rec-email" className="block text-xs font-medium text-[var(--text-secondary)]">
                Account email
              </label>
              <input
                id="rec-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Request recovery token
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={confirmReset} className="space-y-4">
            <div>
              <label htmlFor="rec-token" className="block text-xs font-medium text-[var(--text-secondary)]">
                Recovery token
              </label>
              <input
                id="rec-token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="rec-new-pw" className="block text-xs font-medium text-[var(--text-secondary)]">
                New password
              </label>
              <input
                id="rec-new-pw"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Reset password
            </button>
          </form>
        )}

        <div className="mt-5 text-center text-xs">
          <Link href="/auth/login" className="text-[var(--accent-text)] hover:underline">
            Back to Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
