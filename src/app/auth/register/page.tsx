"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, MailCheck, UserPlus } from "lucide-react";
import { QuantaChainMark } from "@/components/brand/QuantaChainLogo";
import { authApi } from "@/modules/auth/api";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api-client";

export default function RegisterPage() {
  const router = useRouter();
  const { applyAuthResponse, refreshUser } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpStatus, setOtpStatus] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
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
      if (res.verification_required) {
        setOtpStep(true);
        setOtpStatus(`We sent a 6-digit verification code to ${email.trim()}.`);
      } else {
        router.push("/");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = otpCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setError("Enter the 6-digit numeric verification code.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await authApi.verifyEmailOtp(email.trim(), cleaned);
      await refreshUser();
      router.push("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Verification failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setError(null);
    setOtpStatus(null);
    setResending(true);
    try {
      const res = await authApi.resendEmailOtp(email.trim());
      setOtpStatus(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not resend verification code.");
    } finally {
      setResending(false);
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
            className="mb-4 rounded-[12px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        {otpStatus && (
          <div
            role="status"
            className="mb-4 rounded-[12px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent-text)]"
          >
            {otpStatus}
          </div>
        )}

        {otpStep ? (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label htmlFor="otp-code" className="block text-xs font-medium text-[var(--text-secondary)]">
                6-digit email verification code
              </label>
              <input
                id="otp-code"
                name="otp"
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="sp-input sp-mono mt-1 w-full px-3.5 py-2.5 text-center text-lg tracking-[0.4em]"
                placeholder="000000"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="sp-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailCheck className="h-4 w-4" />}
              Verify &amp; Continue
            </button>

            <button
              type="button"
              onClick={() => void handleResendOtp()}
              disabled={resending}
              className="sp-btn-secondary flex w-full items-center justify-center gap-2 px-4 py-2 text-xs disabled:opacity-60"
            >
              {resending ? "Sending…" : "Resend code"}
            </button>
          </form>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="full-name" className="block text-xs font-medium text-[var(--text-secondary)]">
              Full name
            </label>
            <input
              id="full-name"
              name="name"
              type="text"
              autoComplete="name"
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
              name="email"
              type="email"
              autoComplete="email"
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
            <div className="relative mt-1">
              <input
                id="reg-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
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
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            Create account
          </button>
        </form>
        )}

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
