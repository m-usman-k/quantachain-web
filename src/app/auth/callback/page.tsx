"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { QuantaChainMark } from "@/components/brand/QuantaChainLogo";
import { setStoredTokens } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { DataState } from "@/components/ui/Primitives";

export default function OAuthFragmentCallbackPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const rawHash = window.location.hash.replace(/^#/, "");
    const rawSearch = window.location.search.replace(/^\?/, "");
    const hashParams = new URLSearchParams(rawHash);
    const searchParams = new URLSearchParams(rawSearch);

    const errParam = hashParams.get("error") || searchParams.get("error");
    if (errParam) {
      setError(hashParams.get("error_description") || searchParams.get("error_description") || errParam);
      return;
    }

    const accessToken = hashParams.get("access_token");
    const refreshToken = hashParams.get("refresh_token");
    if (!accessToken || !refreshToken) {
      setError("Missing OAuth session tokens in callback URL.");
      return;
    }

    setStoredTokens(accessToken, refreshToken);
    window.history.replaceState(null, "", window.location.pathname);

    void refreshUser()
      .then(() => {
        if (active) router.replace("/");
      })
      .catch(() => {
        if (active) setError("Unable to verify your OAuth session. Please try signing in again.");
      });

    return () => {
      active = false;
    };
  }, [refreshUser, router]);

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="sp-card w-full max-w-md p-7">
        <div className="mb-5 flex items-center gap-3">
          <QuantaChainMark size={36} className="shrink-0" />
          <div>
            <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">Completing Sign-In</h1>
            <p className="sp-mono text-[11px] text-[var(--text-muted)]">Verifying OAuth session</p>
          </div>
        </div>

        {error ? (
          <div className="space-y-4">
            <DataState state="failed" title="OAuth sign-in failed" message={error} />
            <Link href="/auth/login" className="sp-btn-primary inline-flex h-10 w-full items-center justify-center text-xs">
              Back to Sign In
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 text-sm text-[var(--text-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-text)]" />
            <span>Redirecting to your workspace...</span>
          </div>
        )}
      </div>
    </div>
  );
}
