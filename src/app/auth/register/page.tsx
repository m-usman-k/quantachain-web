"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";
import { QuantaChainMark } from "@/components/brand/QuantaChainLogo";
import { authApi } from "@/modules/auth/api";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api-client";

export default function RegisterPage() {
  const router = useRouter();
  const { applyAuthResponse } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validatePassword = (pw: string): string | null => {
    if (pw.length < 8) return "Password must be at least 8 characters.";
    if (pw.toLowerCase() === pw || !/\d/.test(pw)) {
      return "Password must include at least one uppercase letter and one digit.";
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pwErr = validatePassword(password);
    if (pwErr) {
      setError(pwErr);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await authApi.register({
        email: email.trim(),
        password,
        full_name: fullName.trim() || undefined,
      });
      applyAuthResponse(res);
      router.push("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="sp-card w-full max-w-md p-7">
        <div className="mb-6 flex items-center gap-3">
          <QuantaChainMark size={40} className="shrink-0" />
          <div>
            <h1 className="font-display text-xl font-bold text-[var(--text-primary)]">Create QuantaChain Account</h1>
            <p className="sp-mono text-[11px] text-[var(--text-muted)]">Create your researcher account</p>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="full-name" className="block text-xs font-medium text-[var(--text-secondary)]">
              Full name
            </label>
            <input
              id="full-name"
              type="text"
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="sp-input mt-1 w-full px-3.5 py-2.5 text-sm"
              placeholder="Muhammad Usman"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-medium text-[var(--text-secondary)]">
              Email address
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="sp-input mt-1 w-full px-3.5 py-2.5 text-sm"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-medium text-[var(--text-secondary)]">
              Password (8+ chars, uppercase &amp; digit)
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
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
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            Create account
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[var(--text-muted)]">
          Already registered?{" "}
          <Link href="/auth/login" className="font-medium text-[var(--accent-text)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
